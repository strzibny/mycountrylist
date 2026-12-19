import { describe, expect, it } from 'vitest'
import { coverVersion, listCover } from '@/lib/og/list-cover'
import type { PublicList, PublicListCountry } from '@/lib/lists'

const row = (country_code: string, extra: Partial<PublicListCountry> = {}): PublicListCountry => ({
  id: `${country_code}-${extra.region_code ?? ''}-${extra.group_id ?? ''}`,
  country_code,
  region_code: null,
  country_name: country_code,
  notes: null,
  color: null,
  group_id: null,
  ...extra,
})

const list = (overrides: Partial<PublicList> = {}): PublicList => ({
  id: 'b7e2f9a4-0000-4000-8000-000000000001',
  slug: 'balkans',
  name: 'Balkans',
  description: null,
  is_public: true,
  is_discoverable: true,
  groups: [
    { id: 'g1', name: 'Visited', color: '#22c55e' },
    { id: 'g2', name: 'Unused', color: '#a855f7' },
  ],
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
  owner_name: 'Ana',
  owner_username: null,
  countries: [row('HR', { group_id: 'g1', color: '#22c55e' }), row('SI')],
  ...overrides,
})

describe('listCover', () => {
  it('shows the count, the owner and only the groups in use', () => {
    const cover = listCover(list())
    expect(cover.title).toBe('Balkans')
    expect(cover.subtitle).toBe('2 countries · by Ana')
    expect(cover.legend).toEqual([{ name: 'Visited', color: '#22c55e' }])
  })

  it('colors each country once: its group color, or the default outside a group', () => {
    expect(listCover(list()).colors).toEqual({ HR: '#22c55e', SI: '#ef4444' })
  })

  it('colors a country that only has regions picked in its regions\' color', () => {
    const cover = listCover(list({ countries: [row('US', { region_code: 'US-TX', color: '#3b82f6' })] }))
    expect(cover.colors).toEqual({ US: '#3b82f6' })
    expect(cover.subtitle).toBe('0 countries · by Ana')
  })

  it('says "1 country"', () => {
    expect(listCover(list({ countries: [row('SI')] })).subtitle).toBe('1 country · by Ana')
  })
})

describe('coverVersion', () => {
  it('is stable for the same list', () => {
    expect(coverVersion(list())).toBe(coverVersion(list()))
    expect(coverVersion(list())).toMatch(/^[\w-]{10}$/)
  })

  it('changes with anything the card shows', () => {
    const base = coverVersion(list())
    expect(coverVersion(list({ name: 'Balkans 2026' }))).not.toBe(base)
    expect(coverVersion(list({ owner_name: 'Ana K.' }))).not.toBe(base)
    expect(coverVersion(list({ countries: [...list().countries, row('BA')] }))).not.toBe(base)
    expect(coverVersion(list({ countries: [row('HR', { group_id: 'g1', color: '#22c55e' })] }))).not.toBe(base)
  })

  it('ignores what the card does not show', () => {
    const base = coverVersion(list())
    expect(coverVersion(list({ description: 'Summer trip', updated_at: '2026-06-01T00:00:00.000Z' }))).toBe(base)
    expect(coverVersion(list({ countries: list().countries.map((c) => ({ ...c, notes: 'lovely' })) }))).toBe(base)
  })
})
