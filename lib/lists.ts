import { all, get, isUuid } from '@/lib/db'
import { DEFAULT_COLOR, type CountryGroup } from '@/types/database'
import { findRegion, regionParent } from '@/lib/regions'

/**
 * Ownership check: every list
 * route must call this (or filter by user_id) before touching a list.
 */
export function userOwnsList(listId: string, userId: string) {
  if (!isUuid(listId)) return false
  return get('SELECT 1 FROM country_lists WHERE id = ? AND user_id = ?', listId, userId) !== null
}

export interface ListRow {
  groups: string
  is_public: number
  is_discoverable?: number
  [key: string]: unknown
}

/** SQLite stores booleans as 0/1 and JSON as text; give the API real booleans and arrays. */
export function toList(row: ListRow): Record<string, unknown> {
  const list: Record<string, unknown> = {
    ...row,
    groups: JSON.parse(row.groups) as CountryGroup[],
    is_public: row.is_public === 1,
  }
  if (row.is_discoverable !== undefined) list.is_discoverable = row.is_discoverable === 1
  return list
}

/**
 * Validate a region sent by a client. Returns the canonical region name, or an error.
 * A missing region_code means the row is the country itself.
 */
export function checkRegion(countryCode: string, regionCode: unknown):
  { regionCode: string | null; regionName: string | null; error?: string } {
  if (regionCode === undefined || regionCode === null || regionCode === '') {
    return { regionCode: null, regionName: null }
  }
  const region = typeof regionCode === 'string' ? findRegion(regionCode) : null
  if (!region || regionParent(region.code) !== countryCode) {
    return { regionCode: null, regionName: null, error: 'Unknown region' }
  }
  return { regionCode: region.code, regionName: region.name }
}

/** The list's groups, parsed from the JSON column (empty for an unknown list). */
export function listGroups(listId: string): CountryGroup[] {
  const row = get<{ groups: string }>('SELECT groups FROM country_lists WHERE id = ?', listId)
  return row ? (JSON.parse(row.groups) as CountryGroup[]) : []
}

const HEX_COLOR = /^#[0-9a-f]{6}$/i

/** Colors are stored as 6-digit hex, the format the app's palette and globe use. */
export function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && HEX_COLOR.test(value)
}

/**
 * Validate a list's groups from a request: each needs a unique id, a name and a hex
 * color. db/migrations/007_country_colors.sql enforces what depends on them.
 */
export function parseGroups(input: unknown): { groups: CountryGroup[]; error?: string } {
  if (input === undefined || input === null) return { groups: [] }
  if (!Array.isArray(input)) return { groups: [], error: 'groups must be an array' }
  const groups: CountryGroup[] = []
  const ids = new Set<string>()
  for (const g of input) {
    if (!g || typeof g.id !== 'string' || !g.id.trim() || typeof g.name !== 'string' || !g.name.trim()) {
      return { groups: [], error: 'Each group needs an id and a name' }
    }
    if (!isHexColor(g.color)) {
      return { groups: [], error: `Group "${g.id}" needs a hex color like #22c55e` }
    }
    if (ids.has(g.id)) return { groups: [], error: `Duplicate group id "${g.id}"` }
    ids.add(g.id)
    groups.push({ id: g.id, name: g.name.trim(), color: g.color.toLowerCase() })
  }
  return { groups }
}

/** Groups that `groups` would drop although countries of the list are still in them. */
export function groupsStillInUse(listId: string, groups: CountryGroup[]) {
  const kept = new Set(groups.map((g) => g.id))
  return all<{ group_id: string; count: number }>(
    'SELECT group_id, count(*) AS count FROM list_countries WHERE list_id = ? AND group_id IS NOT NULL GROUP BY group_id',
    listId,
  ).filter((row) => !kept.has(row.group_id))
}

/**
 * Countries have no color of their own: a country in a group is drawn in the group's
 * color, any other in DEFAULT_COLOR (as in the app; triggers in migration 007 enforce
 * it in the database). A `color` sent by a client is accepted only when it is that
 * color, so the app can keep sending it; anything else is an error.
 */
export function resolveGroup(groups: CountryGroup[], groupId: unknown, color: unknown):
  { groupId: string | null; color: string; error?: string } {
  let resolved: { groupId: string | null; color: string }
  if (groupId === undefined || groupId === null || groupId === '') {
    resolved = { groupId: null, color: DEFAULT_COLOR }
  } else {
    const group = groups.find((g) => g.id === groupId)
    if (!group) return { groupId: null, color: DEFAULT_COLOR, error: `Unknown group "${String(groupId)}"` }
    resolved = { groupId: group.id, color: group.color.toLowerCase() }
  }
  if (color !== undefined && color !== null && color !== '' &&
      (typeof color !== 'string' || color.toLowerCase() !== resolved.color)) {
    return {
      ...resolved,
      error: resolved.groupId
        ? `Countries can't have their own color: this one uses its group's color ${resolved.color}; recolor the group instead`
        : `Countries can't have their own color: outside a group it's ${DEFAULT_COLOR}; put it in a group to color it`,
    }
  }
  return resolved
}

export interface PublicListCountry {
  id: string
  country_code: string
  region_code: string | null
  country_name: string
  notes: string | null
  color: string | null
  group_id: string | null
}

export interface PublicList {
  id: string
  slug: string | null
  name: string
  description: string | null
  is_public: boolean
  is_discoverable: boolean
  groups: CountryGroup[]
  created_at: string
  updated_at: string
  owner_name: string
  owner_username: string | null
  countries: PublicListCountry[]
}

/**
 * A list as anyone may see it: only lists that are explicitly public, of owners who aren't
 * suspended, with the owner's name only (never email). Null when there's no such list.
 */
export function getPublicList(id: string): PublicList | null {
  if (!isUuid(id)) return null
  return loadPublicList('l.id = ?', id)
}

/** The public list at /@username/slug (both matched case-insensitively), or null. */
export function getPublicListBySlug(username: string, slug: string): PublicList | null {
  return loadPublicList('p.username = ? AND l.slug = ?', username.toLowerCase(), slug.toLowerCase())
}

function loadPublicList(where: string, ...params: string[]): PublicList | null {
  const row = get<ListRow & { id: string }>(
    `SELECT l.id, l.slug, l.name, l.description, l.is_public, l.is_discoverable, l.groups, l.created_at, l.updated_at,
            coalesce(nullif(p.full_name, ''), p.username, 'Anonymous') AS owner_name,
            p.username AS owner_username
       FROM country_lists l
       JOIN profiles p ON p.id = l.user_id
      WHERE ${where} AND l.is_public = 1 AND p.suspended_at IS NULL`,
    ...params,
  )
  if (!row) return null
  const countries = all<PublicListCountry>(
    `SELECT id, country_code, region_code, country_name, notes, color, group_id
       FROM list_countries WHERE list_id = ? ORDER BY created_at`,
    row.id,
  )
  return { ...(toList(row) as unknown as Omit<PublicList, 'countries'>), countries }
}

/** A list as the public directory shows it (/directory). */
export interface DirectoryList {
  id: string
  slug: string | null
  name: string
  description: string | null
  updated_at: string
  country_count: number
  owner_name: string
  owner_username: string | null
}

/**
 * Lists in the public directory: public and discoverable, of owners who aren't
 * suspended, newest first, at most 50. `query` matches the name (case-insensitive for
 * ASCII; LIKE wildcards in it are matched literally).
 */
export function searchPublicLists(query = ''): DirectoryList[] {
  const q = query.trim()
  const pattern = q ? `%${q.replace(/[\\%_]/g, '\\$&')}%` : null
  return all<DirectoryList>(
    `SELECT l.id, l.slug, l.name, l.description, l.updated_at,
            (SELECT count(DISTINCT c.country_code) FROM list_countries c WHERE c.list_id = l.id AND c.region_code IS NULL) AS country_count,
            coalesce(nullif(p.full_name, ''), p.username, 'Anonymous') AS owner_name,
            p.username AS owner_username
       FROM country_lists l
       LEFT JOIN profiles p ON p.id = l.user_id
      WHERE l.is_public = 1 AND l.is_discoverable = 1 AND p.suspended_at IS NULL
        AND (? IS NULL OR l.name LIKE ? ESCAPE '\\')
      ORDER BY l.updated_at DESC
      LIMIT 50`,
    pattern, pattern,
  )
}
