// The list editor's logic: what a globe click does, the "Add country" search, group
// membership, and how an edit is saved (app/page.tsx uses these from lib/selections.ts).
import { describe, expect, test } from 'vitest'
import { DEFAULT_COLOR, type UnsavedCountrySelection } from '@/types/database'
import { rowKeyOf } from '@/lib/regions'
import {
  addCountryToGroup, globeClickAction, groupsOfCountry, hasUnsavedListChanges, planListSave, searchCountries, setSelectionGroup, unusedFocusRow,
} from '@/lib/selections'

const a = { id: 'a', name: 'A', color: '#22c55e' }
const b = { id: 'b', name: 'B', color: '#3b82f6' }
const row = (country_code: string, group_id: string | null, color: string, region_code: string | null = null):
  UnsavedCountrySelection => ({ country_code, region_code, country_name: country_code, notes: '', color, group_id })
const fr = { countryCode: 'FR', countryName: 'France' }

test('row keys include the group, for every country', () => {
  expect(rowKeyOf('FR', null, 'a')).toBe('FR@a')
  expect(rowKeyOf('FR', null, null)).toBe('FR@')
  expect(rowKeyOf('US', 'US-TX', 'a')).toBe('US-TX@a')
})

describe('globeClickAction', () => {
  test('with a group picked on the left, a click toggles the country in that group', () => {
    expect(globeClickAction('ES', 'a', 2)).toEqual({ kind: 'toggle', groupId: 'a' })
  })
  test('on “All”, a click asks which groups the country is in', () => {
    expect(globeClickAction('ES', null, 2)).toEqual({ kind: 'choose-groups' })
  })
  test('without groups, a click toggles the country as ungrouped', () => {
    expect(globeClickAction('ES', null, 0)).toEqual({ kind: 'toggle', groupId: null })
  })
  test('the US zooms in to pick states, for the picked group or one the user chooses', () => {
    expect(globeClickAction('US', 'a', 2)).toEqual({ kind: 'focus', groupId: 'a' })
    expect(globeClickAction('US', null, 2)).toEqual({ kind: 'choose-focus-group' })
    expect(globeClickAction('US', null, 0)).toEqual({ kind: 'focus', groupId: null })
  })
  test.each(['FR', 'CA', 'BR', 'CN'])('so does %s, to pick its regions', (code) => {
    expect(globeClickAction(code, 'a', 2)).toEqual({ kind: 'focus', groupId: 'a' })
    expect(globeClickAction(code, null, 2)).toEqual({ kind: 'choose-focus-group' })
    expect(globeClickAction(code, null, 0)).toEqual({ kind: 'focus', groupId: null })
  })
})

describe('unusedFocusRow: zooming into China to reach Hong Kong', () => {
  const china = row('CN', 'a', a.color)
  const zoomed = { country: 'CN', group: 'a', autoAdded: true }
  test('China, added by the zoom, goes when Hong Kong is clicked next', () => {
    expect(unusedFocusRow([china], zoomed, 'HK')).toBe('CN@a')
  })
  test('China stays when it was in the list before the zoom', () => {
    expect(unusedFocusRow([china], { ...zoomed, autoAdded: false }, 'HK')).toBeNull()
  })
  test('China stays once one of its regions is picked in that group', () => {
    expect(unusedFocusRow([china, row('CN', 'a', a.color, 'CN-GD')], zoomed, 'HK')).toBeNull()
    expect(unusedFocusRow([china, row('CN', 'b', b.color), row('CN', 'b', b.color, 'CN-GD')], zoomed, 'HK')).toBe('CN@a')
  })
  test('clicking China itself, or with nothing zoomed into, keeps everything', () => {
    expect(unusedFocusRow([china], zoomed, 'CN')).toBeNull()
    expect(unusedFocusRow([china], null, 'HK')).toBeNull()
  })
})

describe('searchCountries (“Add country”)', () => {
  const countries = [
    { code: 'FR', name: 'France' }, { code: 'FI', name: 'Finland' }, { code: 'DE', name: 'Germany' },
    { code: 'US', name: 'United States' },
  ]
  const list = [row('FR', 'a', a.color), row('DE', null, DEFAULT_COLOR), row('US', 'b', b.color, 'US-TX'), row('US', 'b', b.color)]
  const codes = (groupId: string | null, query: string) => searchCountries(list, groupId, query, countries).map((c) => c.code)

  test('with a group picked, offers countries not in that group, even if in another', () => {
    expect(codes('b', 'f')).toEqual(['FR', 'FI'])
    expect(codes('a', 'f')).toEqual(['FI'])
    expect(codes('a', 'united')).toEqual(['US'])
    expect(codes('b', 'united')).toEqual([])
  })
  test('on “All”, offers only countries not in the list at all', () => {
    expect(codes(null, 'f')).toEqual(['FI'])
    expect(codes(null, 'germany')).toEqual([])
  })
  test('matches names and codes, ignoring case; an empty query offers nothing', () => {
    expect(codes('b', 'DE')).toEqual(['DE'])
    expect(codes('b', 'gERm')).toEqual(['DE'])
    expect(codes('b', '  ')).toEqual([])
  })
  test('is limited, 20 by default', () => {
    expect(searchCountries([], null, 'a').length).toBeLessThanOrEqual(20)
    expect(searchCountries([], null, 'a', countries, 1)).toHaveLength(1)
  })
})

describe('addCountryToGroup (“Add country”)', () => {
  test('adds to the picked group, in its color, next to other groups', () => {
    const list = addCountryToGroup([row('FR', 'a', a.color)], fr, b)
    expect(list.map((s) => [s.group_id, s.color])).toEqual([['a', a.color], ['b', b.color]])
  })
  test('adds ungrouped with no group picked', () => {
    expect(addCountryToGroup([], fr, null)).toMatchObject([{ group_id: null, color: DEFAULT_COLOR }])
  })
  test('adding to a group replaces the ungrouped row', () => {
    expect(addCountryToGroup([row('FR', null, DEFAULT_COLOR)], fr, a)).toMatchObject([{ group_id: 'a' }])
  })
  test('does nothing when the country is already there', () => {
    const list = [row('FR', 'a', a.color)]
    expect(addCountryToGroup(list, fr, a)).toBe(list)
  })
})

test('groupsOfCountry lists the groups a country is in, ignoring states', () => {
  const list = [row('US', 'a', a.color), row('US', 'b', b.color, 'US-TX'), row('US', null, DEFAULT_COLOR), row('FR', 'b', b.color)]
  expect(groupsOfCountry(list, 'US')).toEqual(['a', null])
  expect(groupsOfCountry(list, 'DE')).toEqual([])
})

test('moving a country to a group it is already in leaves one row there', () => {
  const list = [{ ...row('FR', 'a', a.color), notes: 'moved' }, { ...row('FR', 'b', b.color), notes: 'kept' }]
  expect(setSelectionGroup(list, 'FR@a', b)).toEqual([{ ...row('FR', 'b', b.color), notes: 'kept' }])
})

test('moving Canada to another group takes its provinces along, and saving removes and re-adds them', () => {
  let n = 0
  const saved = (r: UnsavedCountrySelection) => ({ ...r, id: `ca-${++n}`, region_code: r.region_code ?? null, notes: r.notes || null })
  const list = [row('CA', 'a', a.color), row('CA', 'a', a.color, 'CA-QC'), row('BR', 'a', a.color)]
  const moved = setSelectionGroup(list, 'CA@a', b)
  expect(moved.filter((s) => s.country_code === 'CA').map((s) => [s.region_code, s.group_id, s.color]))
    .toEqual([[null, 'b', b.color], ['CA-QC', 'b', b.color]])
  const before = list.map(saved)
  const plan = planListSave(before, moved, [a, b], [a, b])
  expect(plan.toRemove.map((c) => c.region_code)).toEqual([null, 'CA-QC'])
  expect(plan.addCountries.map((c) => [c.country_code, c.group_id])).toEqual([['CA', 'b']])
  expect(plan.addRegions.map((c) => [c.region_code, c.group_id])).toEqual([['CA-QC', 'b']])
  expect(plan.updates).toEqual([])
})

describe('planListSave', () => {
  let n = 0
  const saved = (r: UnsavedCountrySelection) => ({ ...r, id: `id-${++n}`, region_code: r.region_code ?? null, notes: r.notes || null })

  test('nothing to do for an unchanged list', () => {
    const rows = [row('FR', 'a', a.color)]
    expect(planListSave(rows.map(saved), rows, [a], [a])).toEqual({
      toRemove: [], groupsDuring: [a], addCountries: [], addRegions: [], updates: [], groupsAfter: null,
    })
  })
  test('moving a country between groups removes its row and adds one', () => {
    const before = saved(row('FR', 'a', a.color))
    const plan = planListSave([before], [row('FR', 'b', b.color)], [a, b], [a, b])
    expect(plan.toRemove).toEqual([before])
    expect(plan.addCountries).toEqual([row('FR', 'b', b.color)])
    expect(plan.updates).toEqual([])
  })
  test('a country added to a second group is an add, its first row stays', () => {
    const before = saved(row('FR', 'a', a.color))
    const plan = planListSave([before], [row('FR', 'a', a.color), row('FR', 'b', b.color)], [a, b], [a, b])
    expect(plan).toMatchObject({ toRemove: [], addCountries: [row('FR', 'b', b.color)] })
  })
  test('changed notes, or a recolored group, are updates', () => {
    const before = saved(row('FR', 'a', a.color))
    const plan = planListSave([before], [{ ...row('FR', 'a', '#14b8a6'), notes: 'Paris' }], [a], [{ ...a, color: '#14b8a6' }])
    expect(plan.updates).toEqual([{ id: before.id, body: { notes: 'Paris', color: '#14b8a6', group_id: 'a' } }])
  })
  test('removed groups stay until the end, after their countries are gone', () => {
    const plan = planListSave([saved(row('FR', 'a', a.color))], [row('FR', 'b', b.color)], [a, b], [b])
    expect(plan.groupsDuring).toEqual([b, a])
    expect(plan.groupsAfter).toEqual([b])
  })
  test('countries are added before their states', () => {
    const plan = planListSave([], [row('US', 'a', a.color, 'US-TX'), row('US', 'a', a.color)], [a], [a])
    expect(plan.addCountries).toEqual([row('US', 'a', a.color)])
    expect(plan.addRegions).toEqual([row('US', 'a', a.color, 'US-TX')])
  })
})

describe('hasUnsavedListChanges ("Save changes" is enabled)', () => {
  let n = 0
  const saved = (r: UnsavedCountrySelection) => ({ ...r, id: `s-${++n}`, region_code: r.region_code ?? null, notes: r.notes || null })
  const rows = [row('FR', 'a', a.color), row('US', 'a', a.color), row('US', 'a', a.color, 'US-TX')]
  const check = (edited: UnsavedCountrySelection[], groups = [a]) => hasUnsavedListChanges(rows.map(saved), edited, [a], groups)

  test('not for the list as loaded', () => {
    expect(check(rows)).toBe(false)
    expect(check([...rows].reverse())).toBe(false)
  })
  test('nor after a change is undone by hand', () => {
    expect(check([...rows, row('DE', 'a', a.color)].filter((r) => r.country_code !== 'DE'))).toBe(false)
  })
  test('for countries or regions added, removed or moved, and for notes', () => {
    expect(check([...rows, row('DE', 'a', a.color)])).toBe(true)
    expect(check(rows.slice(1))).toBe(true)
    expect(check(rows.slice(0, 2))).toBe(true)
    expect(check([row('FR', 'b', b.color), ...rows.slice(1)], [a, b])).toBe(true)
    expect(check([{ ...rows[0], notes: 'Paris' }, ...rows.slice(1)])).toBe(true)
  })
  test('for groups added, removed, renamed, recolored or reordered', () => {
    expect(check(rows, [a, b])).toBe(true)
    expect(check(rows, [{ ...a, name: 'Visited' }])).toBe(true)
    expect(hasUnsavedListChanges([], [], [a, b], [b, a])).toBe(true)
    expect(hasUnsavedListChanges([], [], [a, b], [a])).toBe(true)
  })
})
