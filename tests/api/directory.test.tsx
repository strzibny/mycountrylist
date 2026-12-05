import { randomUUID } from 'node:crypto'
import { isValidElement, type ReactElement, type ReactNode } from 'react'
import { describe, expect, test, vi } from 'vitest'
import DirectoryPage from '@/app/directory/page'
import ListPage from '@/app/directory/[id]/page'
import { PublicListView } from '@/app/directory/[id]/public-list-view'
import { PublicListBrowser } from '@/components/directory/public-list-browser'
import { run } from '@/lib/db'
import { searchPublicLists } from '@/lib/lists'
import { client, createList, createUser } from '../helpers/api'

// Outside a real request there is no request scope; record that the page waits for one
const connection = vi.hoisted(() => vi.fn(async () => {}))
vi.mock('next/server', async (importOriginal) => ({ ...(await importOriginal<object>()), connection }))

/** A list made through the API, then shared as asked. Names carry `tag` to find them. */
async function sharedList(tag: string, sharing: { is_public?: boolean; is_discoverable?: boolean }, name = `${tag} list`) {
  const user = await createUser()
  const api = client(user.key)
  const list = await createList(api, {
    name,
    countries: [
      { country_code: 'US', country_name: 'United States of America' },
      { country_code: 'US', country_name: 'Texas', region_code: 'US-TX' },
      { country_code: 'FR', country_name: 'France' },
    ],
  })
  if (Object.keys(sharing).length) await api.updateList(list.id, sharing)
  return { userId: user.id, id: list.id as string }
}
const idsFor = (query: string) => searchPublicLists(query).map((l) => l.id)

/** Depth-first search of a rendered element tree for an element of `type`. */
function findElement(node: ReactNode, type: unknown): ReactElement<Record<string, unknown>> | null {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findElement(child, type)
      if (found) return found
    }
    return null
  }
  if (!isValidElement<{ children?: ReactNode }>(node)) return null
  if (node.type === type) return node as ReactElement<Record<string, unknown>>
  return findElement(node.props.children, type)
}

/** What notFound() throws: Next.js turns it into the not-found page with a 404. */
const notFoundError = expect.objectContaining({ digest: expect.stringContaining('404') })

describe('searchPublicLists', () => {
  test('lists only public and discoverable lists', async () => {
    const tag = randomUUID()
    const listed = await sharedList(tag, { is_public: true, is_discoverable: true })
    const linkOnly = await sharedList(tag, { is_public: true })
    const privateList = await sharedList(tag, {})
    const ids = idsFor(tag)
    expect(ids).toContain(listed.id)
    expect(ids).not.toContain(linkOnly.id)
    expect(ids).not.toContain(privateList.id)
  })

  test('hides the lists of suspended users', async () => {
    const tag = randomUUID()
    const list = await sharedList(tag, { is_public: true, is_discoverable: true })
    run('UPDATE profiles SET suspended_at = ? WHERE id = ?', new Date().toISOString(), list.userId)
    expect(idsFor(tag)).toEqual([])
  })

  test('searches names, ignoring case and surrounding spaces', async () => {
    const tag = randomUUID()
    const list = await sharedList(tag, { is_public: true, is_discoverable: true }, `Roadtrip ${tag}`)
    expect(idsFor(`  ROADTRIP ${tag.toUpperCase()} `)).toEqual([list.id])
    expect(idsFor(`nothing like this ${tag}`)).toEqual([])
  })

  test('% and _ in a search are plain characters, not wildcards', async () => {
    const tag = randomUUID().slice(0, 8)
    const percent = await sharedList(tag, { is_public: true, is_discoverable: true }, `100% ${tag}`)
    await sharedList(tag, { is_public: true, is_discoverable: true }, `1000 ${tag}`)
    expect(idsFor(`100% ${tag}`)).toEqual([percent.id])
    expect(idsFor(`10_ ${tag}`)).toEqual([])
  })

  test('counts countries, not their regions, and shows the owner’s name', async () => {
    const tag = randomUUID()
    await sharedList(tag, { is_public: true, is_discoverable: true })
    expect(searchPublicLists(tag)).toEqual([
      expect.objectContaining({ country_count: 2, owner_name: 'Test user' }),
    ])
  })
})

describe('/directory page', () => {
  test('waits for the request before reading the lists, so it is never a build-time snapshot', async () => {
    connection.mockClear()
    await DirectoryPage()
    expect(connection).toHaveBeenCalledOnce()
  })

  test('arrives with the directory already in it', async () => {
    const tag = randomUUID()
    const list = await sharedList(tag, { is_public: true, is_discoverable: true })
    const browser = findElement(await DirectoryPage(), PublicListBrowser)
    const initial = browser?.props.initialLists as { id: string }[]
    expect(initial.map((l) => l.id)).toContain(list.id)
  })
})

describe('/directory/[id] page', () => {
  const render = (id: string) => ListPage({ params: Promise.resolve({ id }) })

  test('a public list arrives loaded, for the globe to show', async () => {
    const list = await sharedList(randomUUID(), { is_public: true })
    const view = await render(list.id)
    expect(view.type).toBe(PublicListView)
    expect(view.props.list).toMatchObject({ id: list.id, owner_name: 'Test user' })
    expect(view.props.list.countries).toHaveLength(3)
  })

  test.each([
    ['a private list', async () => (await sharedList(randomUUID(), {})).id],
    ['a list that does not exist', async () => randomUUID()],
    ['an id that is not a uuid', async () => 'not-a-uuid'],
  ])('%s is a 404', async (_, id) => {
    await expect(render(await id())).rejects.toEqual(notFoundError)
  })
})
