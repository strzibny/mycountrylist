import { randomUUID } from 'node:crypto'
import { isValidElement, type ReactElement, type ReactNode } from 'react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import * as profileRoute from '@/app/api/auth/profile/route'
import DirectoryListPage from '@/app/directory/[id]/page'
import { PublicListView } from '@/app/directory/[id]/public-list-view'
import ProfilePage, { generateMetadata as profileMetadata } from '@/app/u/[username]/page'
import ProfileListPage, { generateMetadata as listMetadata } from '@/app/u/[username]/[slug]/page'
import { ListTile } from '@/components/directory/list-tile'
import * as profileCardRoute from '@/app/og/profile/[username]/route'
import { get, run } from '@/lib/db'
import { avatarDataUri } from '@/lib/og/card'
import { profileCover } from '@/lib/og/profile-cover'
import { getPublicProfile } from '@/lib/profiles'
import { parseSlug, parseUsername, slugify } from '@/lib/usernames'
import { call, client, createList, createUser } from '../helpers/api'
import { requestHeaders } from '../helpers/request'
import { signIn, signOut } from '../helpers/session'

const unique = () => `u${randomUUID().replace(/-/g, '').slice(0, 12)}`

/** A user with an API key and a session cookie, optionally with a username. */
async function user(username?: string) {
  const created = await createUser()
  await signIn(created.id)
  const cookie = requestHeaders.current.get('cookie')!
  signOut()
  const u = { ...created, api: client(created.key), cookie }
  if (username) expect((await setProfile(u.cookie, { username })).status).toBe(200)
  return u
}

const setProfile = (cookie: string, body: unknown) =>
  call(profileRoute.PATCH as never, { method: 'PATCH', body, headers: { cookie } })

const slugOf = (listId: string) => get<{ slug: string | null }>('SELECT slug FROM country_lists WHERE id = ?', listId)!.slug

/** What redirect() throws, pointing at `path`. */
const redirectTo = (path: string) => expect.objectContaining({ digest: expect.stringContaining(`;${path};`) })
const notFoundError = expect.objectContaining({ digest: expect.stringContaining('404') })

function findAll(node: ReactNode, type: unknown, found: ReactElement<Record<string, unknown>>[] = []) {
  if (Array.isArray(node)) node.forEach((child) => findAll(child, type, found))
  else if (isValidElement<{ children?: ReactNode }>(node)) {
    if (node.type === type) found.push(node as ReactElement<Record<string, unknown>>)
    else findAll(node.props.children, type, found)
  }
  return found
}

describe('usernames and slugs', () => {
  test('usernames are normalized: trimmed, lower case, without a leading @', () => {
    expect(parseUsername(' @Josef_S ')).toEqual({ username: 'josef_s' })
    expect(parseUsername('ab-c9')).toEqual({ username: 'ab-c9' })
  })

  test.each([
    ['ab', /3–30/], ['a'.repeat(31), /3–30/], ['jo sef', /letters, numbers/], ['-josef', /start and end/],
    ['josef_', /start and end/], ['žluťák', /letters, numbers/], ['admin', /reserved/], ['Directory', /reserved/],
  ])('%s is refused', (input, error) => {
    expect(parseUsername(input).error).toMatch(error)
  })

  test('slugs are lower-case words joined by single hyphens', () => {
    expect(parseSlug('Europe-2026')).toEqual({ slug: 'europe-2026' })
    for (const bad of ['', 'a--b', '-a', 'a-', 'a b', 'ä', 'x'.repeat(61)]) expect(parseSlug(bad).error).toBeDefined()
  })

  test('slugify makes a slug from any name', () => {
    expect(slugify("Été en Côte d'Azur!")).toBe('ete-en-cote-d-azur')
    expect(slugify('  Visited   Countries  ')).toBe('visited-countries')
    expect(slugify('🌍🌏')).toBe('list')
    expect(slugify('a '.repeat(50)).length).toBeLessThanOrEqual(60)
    expect(slugify('a '.repeat(50))).not.toMatch(/-$/)
  })
})

describe('PATCH /api/auth/profile username', () => {
  test('sets the username, normalized, and returns it', async () => {
    const u = await user()
    const name = unique()
    const res = await setProfile(u.cookie, { username: `@${name.toUpperCase()}` })
    expect(res.status).toBe(200)
    expect(res.json.profile.username).toBe(name)
  })

  test('a username someone else has is a 409, whatever its case', async () => {
    const name = unique()
    await user(name)
    const other = await user()
    const res = await setProfile(other.cookie, { username: name.toUpperCase() })
    expect(res.status).toBe(409)
    expect(res.json.error).toBe('That username is taken')
  })

  test('an invalid or reserved username is a 400 and changes nothing', async () => {
    const u = await user()
    for (const username of ['x', 'settings', 'bad name']) {
      const res = await setProfile(u.cookie, { username, full_name: 'Changed' })
      expect(res.status).toBe(400)
    }
    expect(get('SELECT username, full_name FROM profiles WHERE id = ?', u.id)).toEqual({ username: null, full_name: 'Test user' })
  })

  test('null or "" removes it; leaving it out keeps it', async () => {
    const name = unique()
    const u = await user(name)
    expect((await setProfile(u.cookie, { full_name: 'Pat' })).json.profile.username).toBe(name)
    expect((await setProfile(u.cookie, { username: '' })).json.profile.username).toBeNull()
  })

  test('picking a username gives older lists without a slug one from their name', async () => {
    const u = await user()
    const a = await createList(u.api, { name: 'Road trip' })
    const b = await createList(u.api, { name: 'Road trip' })
    run('UPDATE country_lists SET slug = NULL WHERE user_id = ?', u.id) // as before the migration
    await setProfile(u.cookie, { username: unique() })
    expect([slugOf(a.id), slugOf(b.id)].sort()).toEqual(['road-trip', 'road-trip-2'])
  })
})

describe('list slugs in the lists API', () => {
  test('a new list gets a slug from its name, unique among the user\'s lists', async () => {
    const u = await user()
    const other = await user()
    expect((await createList(u.api, { name: 'Visited Countries' })).slug).toBe('visited-countries')
    expect((await createList(u.api, { name: 'Visited countries!' })).slug).toBe('visited-countries-2')
    expect((await createList(other.api, { name: 'Visited Countries' })).slug).toBe('visited-countries')
  })

  test('a slug can be chosen when creating; one already used is a 409', async () => {
    const u = await user()
    expect((await createList(u.api, { name: 'A', slug: 'Europe-2026' })).slug).toBe('europe-2026')
    expect((await u.api.createList({ name: 'B', slug: 'europe-2026' })).status).toBe(409)
    expect((await u.api.createList({ name: 'B', slug: 'no spaces' })).status).toBe(400)
  })

  test('PATCH changes the slug; one used by another of your lists is a 409', async () => {
    const u = await user()
    const a = await createList(u.api, { name: 'A' })
    await createList(u.api, { name: 'B' })
    expect((await u.api.updateList(a.id, { slug: 'balkans' })).json.list.slug).toBe('balkans')
    expect((await u.api.updateList(a.id, { slug: 'b' })).status).toBe(409)
    expect((await u.api.updateList(a.id, { slug: 'Not valid' })).status).toBe(400)
    expect(slugOf(a.id)).toBe('balkans')
  })

  test('renaming a list that isn\'t public renames its slug; a public one keeps its link', async () => {
    const u = await user()
    const list = await createList(u.api, { name: 'Untitled' })
    expect((await u.api.updateList(list.id, { name: 'Japan 2027' })).json.list.slug).toBe('japan-2027')
    await u.api.updateList(list.id, { is_public: true })
    expect((await u.api.updateList(list.id, { name: 'Japan & Korea' })).json.list.slug).toBe('japan-2027')
  })
})

describe('profile and list pages', () => {
  async function owner() {
    const name = unique()
    const u = await user(name)
    const listed = await createList(u.api, { name: 'Europe', countries: [{ country_code: 'FR', country_name: 'France' }] })
    await u.api.updateList(listed.id, { is_public: true, is_discoverable: true })
    const linkOnly = await createList(u.api, { name: 'Secret trip' })
    await u.api.updateList(linkOnly.id, { is_public: true })
    const privateList = await createList(u.api, { name: 'Private' })
    return { ...u, username: name, listed, linkOnly, privateList }
  }
  const profile = (username: string) => ProfilePage({ params: Promise.resolve({ username }) })
  const listPage = (username: string, slug: string) => ProfileListPage({ params: Promise.resolve({ username, slug }) })
  const tiles = async (username: string) => findAll(await profile(username), ListTile).map((t) => t.props.href)

  test('a visitor sees only the discoverable lists, at their /@username/slug addresses', async () => {
    const o = await owner()
    signOut()
    expect(await tiles(o.username)).toEqual([`/@${o.username}/europe`])
  })

  test('the owner also sees their link-only lists, never private ones', async () => {
    const o = await owner()
    requestHeaders.current = new Headers({ cookie: o.cookie })
    expect((await tiles(o.username)).sort()).toEqual([`/@${o.username}/europe`, `/@${o.username}/secret-trip`])
    signOut()
  })

  test('unknown and suspended users are a 404; other spellings lead to the lower-case address', async () => {
    const o = await owner()
    await expect(profile(o.username.toUpperCase())).rejects.toEqual(redirectTo(`/@${o.username}`))
    await expect(profile(unique())).rejects.toEqual(notFoundError)
    run('UPDATE profiles SET suspended_at = ? WHERE id = ?', new Date().toISOString(), o.id)
    await expect(profile(o.username)).rejects.toEqual(notFoundError)
    await expect(listPage(o.username, 'europe')).rejects.toEqual(notFoundError)
  })

  test('/@username/slug shows any public list, link-only too; private ones are a 404', async () => {
    const o = await owner()
    const view = await listPage(o.username, 'secret-trip')
    expect(view.type).toBe(PublicListView)
    expect(view.props.list).toMatchObject({ id: o.linkOnly.id, owner_username: o.username })
    await expect(listPage(o.username, 'private')).rejects.toEqual(notFoundError)
    await expect(listPage(unique(), 'europe')).rejects.toEqual(notFoundError)
    await expect(listPage(o.username.toUpperCase(), 'EUROPE')).rejects.toEqual(redirectTo(`/@${o.username}/europe`))
  })

  test('/directory/<id> leads to the list\'s /@username/slug address, once the owner has a username', async () => {
    const o = await owner()
    const render = (id: string) => DirectoryListPage({ params: Promise.resolve({ id }) })
    await expect(render(o.listed.id)).rejects.toEqual(redirectTo(`/@${o.username}/europe`))
    const noUsername = await user()
    const list = await createList(noUsername.api, { name: 'Mine' })
    await noUsername.api.updateList(list.id, { is_public: true })
    expect((await render(list.id)).type).toBe(PublicListView)
  })

  test('pages name the /@ address as canonical; link-only lists and empty profiles stay out of search', async () => {
    const o = await owner()
    const meta = await listMetadata({ params: Promise.resolve({ username: o.username, slug: 'europe' }) })
    expect(meta.alternates?.canonical).toBe(`/@${o.username}/europe`)
    expect(meta.robots).toBeUndefined()
    const linkOnly = await listMetadata({ params: Promise.resolve({ username: o.username, slug: 'secret-trip' }) })
    expect(linkOnly.robots).toMatchObject({ index: false })

    const page = await profileMetadata({ params: Promise.resolve({ username: o.username }) })
    expect(page.alternates?.canonical).toBe(`/@${o.username}`)
    expect(page.description).toMatch(/^1 country list by Test user/)
    const empty = await user(unique())
    const emptyMeta = await profileMetadata({ params: Promise.resolve({ username: get<{ username: string }>('SELECT username FROM profiles WHERE id = ?', empty.id)!.username }) })
    expect(emptyMeta.robots).toMatchObject({ index: false })
  })

  test('a profile has its own card, outside /u/ (which robots.txt blocks), whose URL changes with what it shows', async () => {
    const o = await owner()
    const meta = await profileMetadata({ params: Promise.resolve({ username: o.username }) })
    const image = () => (meta.openGraph?.images as { url: string }[])[0].url
    expect(image()).toMatch(new RegExp(`^/og/profile/${o.username}\\?v=[\\w-]{10}$`))
    expect((meta.twitter?.images as { url: string }[])[0].url).toBe(image())

    const before = image()
    const asia = await createList(o.api, { name: 'Asia', countries: [{ country_code: 'JP', country_name: 'Japan' }] })
    await o.api.updateList(asia.id, { is_public: true, is_discoverable: true })
    const after = await profileMetadata({ params: Promise.resolve({ username: o.username }) })
    expect((after.openGraph?.images as { url: string }[])[0].url).not.toBe(before)
  })

  test('the card shows the name, counts and the discoverable lists\' countries only', async () => {
    const o = await owner()
    await o.api.updateList(o.linkOnly.id, { countries: [{ country_code: 'JP', country_name: 'Japan' }] })
    const cover = profileCover(getPublicProfile(o.username)!)
    expect(cover).toMatchObject({ title: 'Test user', subtitle: `@${o.username} · 1 list · 1 country` })
    expect(Object.keys(cover.colors)).toEqual(['FR'])
  })

  test('the card route draws a PNG, for unknown usernames too', async () => {
    const o = await owner()
    const draw = (username: string) => profileCardRoute.GET(new Request('http://localhost/og'), { params: Promise.resolve({ username }) })
    const response = await draw(o.username)
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe('image/png')
    expect((await draw(unique())).status).toBe(200)
  })
})

describe('avatarDataUri', () => {
  afterEach(() => vi.unstubAllGlobals())
  const stub = (response: Response | Error) =>
    vi.stubGlobal('fetch', vi.fn(async () => { if (response instanceof Error) throw response; return response }))

  test('turns a picture into a data URI', async () => {
    stub(new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/jpeg' } }))
    expect(await avatarDataUri('https://example.test/a.jpg')).toBe('data:image/jpeg;base64,AQID')
  })

  test('gives null (initials) for no URL, plain http, errors, failures and non-images', async () => {
    expect(await avatarDataUri(null)).toBeNull()
    expect(await avatarDataUri('http://example.test/a.jpg')).toBeNull()
    stub(new Error('timeout'))
    expect(await avatarDataUri('https://example.test/a.jpg')).toBeNull()
    stub(new Response('', { status: 404, headers: { 'content-type': 'image/png' } }))
    expect(await avatarDataUri('https://example.test/a.jpg')).toBeNull()
    stub(new Response('<svg/>', { headers: { 'content-type': 'image/svg+xml' } }))
    expect(await avatarDataUri('https://example.test/a.svg')).toBeNull()
  })
})
