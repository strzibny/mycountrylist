import { beforeEach, describe, expect, test } from 'vitest'
import { DEFAULT_COLOR } from '@/types/database'
import { client, createList, createUser, type Client } from '../helpers/api'

const GREEN = '#22c55e'
const BLUE = '#3b82f6'
const groupA = { id: 'a', name: 'A', color: GREEN }
const groupB = { id: 'b', name: 'B', color: BLUE }

let api: Client
beforeEach(async () => {
  api = client((await createUser()).key)
})

const colorsOf = (list: { countries: { country_code: string; region_code: string | null; color: string }[] }) =>
  Object.fromEntries(list.countries.map((c) => [c.region_code ?? c.country_code, c.color]))

describe('POST /api/lists', () => {
  test.each([
    [{}, 'Name is required'],
    [{ name: '  ' }, 'Name is required'],
    [{ name: 42 }, 'Name is required'],
  ])('rejects a missing name: %j', async (body, error) => {
    expect(await api.createList(body)).toMatchObject({ status: 400, json: { error } })
  })

  test.each([
    [{ groups: 'a' }, 'groups must be an array'],
    [{ groups: [{ id: 'a', color: GREEN }] }, 'Each group needs an id and a name'],
    [{ groups: [{ name: 'A', color: GREEN }] }, 'Each group needs an id and a name'],
    [{ groups: [{ id: 'a', name: 'A' }] }, 'Group "a" needs a hex color like #22c55e'],
    [{ groups: [{ id: 'a', name: 'A', color: 'green' }] }, 'Group "a" needs a hex color like #22c55e'],
    [{ groups: [{ id: 'a', name: 'A', color: '#0f0' }] }, 'Group "a" needs a hex color like #22c55e'],
    [{ groups: [groupA, { ...groupB, id: 'a' }] }, 'Duplicate group id "a"'],
  ])('rejects invalid groups: %j', async (body, error) => {
    expect(await api.createList({ name: 'x', ...body })).toMatchObject({ status: 400, json: { error } })
  })

  test('stores group colors in lowercase', async () => {
    const list = await createList(api, { groups: [{ ...groupA, color: '#22C55E' }] })
    expect(list.groups).toEqual([groupA])
  })

  test('countries take their group’s color, or the default', async () => {
    const list = await createList(api, {
      groups: [groupA],
      countries: [
        { country_code: 'FR', country_name: 'France', group_id: 'a' },
        { country_code: 'IT', country_name: 'Italy', group_id: 'a', color: '#22C55E' }, // the app sends it
        { country_code: 'DE', country_name: 'Germany' },
        { country_code: 'ES', country_name: 'Spain', color: DEFAULT_COLOR },
      ],
    })
    expect(colorsOf(list)).toEqual({ FR: GREEN, IT: GREEN, DE: DEFAULT_COLOR, ES: DEFAULT_COLOR })
  })

  test('a country can be in several groups, and repeats in one group are dropped', async () => {
    const list = await createList(api, {
      groups: [groupA, groupB],
      countries: [
        { country_code: 'FR', country_name: 'France', group_id: 'a' },
        { country_code: 'FR', country_name: 'France', group_id: 'b' },
        { country_code: 'FR', country_name: 'France', group_id: 'b' },
      ],
    })
    expect(list.countries.map((c: { group_id: string; color: string }) => [c.group_id, c.color]))
      .toEqual([['a', GREEN], ['b', BLUE]])
  })

  test.each([
    [{ country_code: 'FR', country_name: 'France', color: '#123456' }, /^FR: Countries can't have their own color/],
    [{ country_code: 'FR', country_name: 'France', color: 'red' }, /^FR: Countries can't have their own color/],
    [{ country_code: 'FR', country_name: 'France', group_id: 'a', color: BLUE }, /^FR: Countries can't have their own color/],
    [{ country_code: 'FR', country_name: 'France', group_id: 'nope' }, /^FR: Unknown group "nope"/],
  ])('rejects the whole list for a country with its own color or an unknown group: %j', async (country, error) => {
    const before = (await api.getLists()).json.lists.length
    const res = await api.createList({ name: 'x', groups: [groupA], countries: [country] })
    expect(res.status).toBe(400)
    expect(res.json.error).toMatch(error)
    expect((await api.getLists()).json.lists.length).toBe(before)
  })
})

describe('PATCH /api/lists/:id', () => {
  test('rejects a blank name and invalid groups', async () => {
    const list = await createList(api, { groups: [groupA] })
    expect((await api.updateList(list.id, { name: '' })).status).toBe(400)
    expect((await api.updateList(list.id, { groups: [groupA, groupA] })).json.error).toBe('Duplicate group id "a"')
    expect((await api.updateList(list.id, { groups: [{ ...groupA, color: 'teal' }] })).status).toBe(400)
    expect((await api.getList(list.id)).json.list.groups).toEqual([groupA])
  })

  test('recoloring a group recolors its countries and states, and nothing else', async () => {
    const list = await createList(api, {
      groups: [groupA, groupB],
      countries: [
        { country_code: 'FR', country_name: 'France', group_id: 'a' },
        { country_code: 'US', country_name: 'United States', group_id: 'a' },
        { country_code: 'US', region_code: 'US-TX', country_name: 'Texas', group_id: 'a' },
        { country_code: 'DE', country_name: 'Germany', group_id: 'b' },
        { country_code: 'IT', country_name: 'Italy' },
      ],
    })
    const res = await api.updateList(list.id, { groups: [{ ...groupA, color: '#14B8A6' }, groupB] })
    expect(res.status).toBe(200)
    expect(res.json.list.groups[0].color).toBe('#14b8a6')
    expect(colorsOf((await api.getList(list.id)).json.list)).toEqual({
      FR: '#14b8a6', US: '#14b8a6', 'US-TX': '#14b8a6', DE: BLUE, IT: DEFAULT_COLOR,
    })
  })

  test('removing a group that still has countries is 409 and changes nothing', async () => {
    const list = await createList(api, {
      groups: [groupA, groupB],
      countries: [
        { country_code: 'FR', country_name: 'France', group_id: 'a' },
        { country_code: 'IT', country_name: 'Italy', group_id: 'a' },
      ],
    })
    const res = await api.updateList(list.id, { name: 'Renamed', groups: [groupB] })
    expect(res).toMatchObject({
      status: 409,
      json: { error: 'Remove or move the countries in group "a" (2) before removing the group' },
    })
    expect((await api.getList(list.id)).json.list).toMatchObject({ name: 'Test list', groups: [groupA, groupB] })
  })

  test('removing an empty group works', async () => {
    const list = await createList(api, {
      groups: [groupA, groupB],
      countries: [{ country_code: 'FR', country_name: 'France', group_id: 'a' }],
    })
    expect((await api.updateList(list.id, { groups: [groupA] })).json.list.groups).toEqual([groupA])
  })

  test('deleting a list deletes its countries', async () => {
    const list = await createList(api, { countries: [{ country_code: 'FR', country_name: 'France' }] })
    expect((await api.deleteList(list.id)).status).toBe(200)
    expect((await api.getList(list.id)).status).toBe(404)
  })
})

// The order app/page.tsx (handleSaveListChanges) saves an edit in, for an edit that
// moves a country out of a group, deletes another, and then deletes the group
test('the editor’s save sequence: removals, groups, moves, then dropping removed groups', async () => {
  const list = await createList(api, {
    groups: [groupA, groupB],
    countries: [
      { country_code: 'ES', country_name: 'Spain', group_id: 'a' },
      { country_code: 'IT', country_name: 'Italy', group_id: 'a' },
    ],
  })
  const id = (code: string) => list.countries.find((c: { country_code: string }) => c.country_code === code).id
  const recolored = { ...groupB, color: '#a855f7' }

  expect((await api.deleteCountry(list.id, id('IT'))).status).toBe(200)
  // The new groups plus the removed one, which still has Spain
  expect((await api.updateList(list.id, { groups: [recolored, groupA] })).status).toBe(200)
  // The app sends the color it shows, which is the new group's
  const moved = await api.updateCountry(list.id, id('ES'), { notes: '', color: recolored.color, group_id: 'b' })
  expect(moved).toMatchObject({ status: 200, json: { country: { group_id: 'b', color: recolored.color } } })
  expect((await api.updateList(list.id, { groups: [recolored] })).status).toBe(200)

  const saved = (await api.getList(list.id)).json.list
  expect(saved.groups).toEqual([recolored])
  expect(saved.countries).toMatchObject([{ country_code: 'ES', group_id: 'b', color: recolored.color }])
})
