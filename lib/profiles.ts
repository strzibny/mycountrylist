import { all, get, isUniqueViolation, run } from '@/lib/db'
import { SLUG_MAX, slugify } from '@/lib/usernames'

// Profiles and list slugs in the database. Validation and paths: lib/usernames.ts.

/** `base`, or `base-2`, `base-3`… : the first slug none of the user's other lists uses. */
export function uniqueSlug(userId: string, base: string, exceptListId: string | null = null) {
  const taken = new Set(
    all<{ slug: string }>(
      `SELECT slug FROM country_lists WHERE user_id = ? AND slug IS NOT NULL AND id IS NOT ?`,
      userId, exceptListId,
    ).map((row) => row.slug),
  )
  if (!taken.has(base)) return base
  for (let n = 2; ; n++) {
    const suffix = `-${n}`
    const candidate = `${base.slice(0, SLUG_MAX - suffix.length).replace(/-+$/, '')}${suffix}`
    if (!taken.has(candidate)) return candidate
  }
}

/** Give each of the user's lists that has no slug one from its name, oldest list first. */
export function assignMissingSlugs(userId: string) {
  const lists = all<{ id: string; name: string }>(
    'SELECT id, name FROM country_lists WHERE user_id = ? AND slug IS NULL ORDER BY created_at',
    userId,
  )
  for (const list of lists) {
    run('UPDATE country_lists SET slug = ? WHERE id = ?', uniqueSlug(userId, slugify(list.name), list.id), list.id)
  }
}

/**
 * Set (or with null, clear) the user's username. Returns an error message when it's taken.
 * Picking one gives every list without a slug its slug, so all public lists get their address.
 */
export function setUsername(userId: string, username: string | null): { error?: string } {
  try {
    run('UPDATE profiles SET username = ? WHERE id = ?', username, userId)
  } catch (error) {
    if (isUniqueViolation(error)) return { error: 'That username is taken' }
    throw error
  }
  if (username) assignMissingSlugs(userId)
  return {}
}

export interface PublicProfile {
  id: string
  username: string
  full_name: string
  avatar_url: string | null
  created_at: string
}

/** A profile as anyone may see it (never the email). Null when no such user, or suspended. */
export function getPublicProfile(username: string): PublicProfile | null {
  return get<PublicProfile>(
    `SELECT id, username, coalesce(nullif(full_name, ''), username) AS full_name, avatar_url, created_at
       FROM profiles WHERE username = ? AND suspended_at IS NULL`,
    username.toLowerCase(),
  )
}

/** A list as a profile shows it. */
export interface ProfileList {
  id: string
  slug: string | null
  name: string
  description: string | null
  updated_at: string
  country_count: number
  is_discoverable: boolean
}

/**
 * The user's public lists for their profile, most recently updated first: discoverable ones
 * only, unless `includeUnlisted` (the owner looking at their own profile).
 */
export function profileLists(userId: string, includeUnlisted = false): ProfileList[] {
  return all<Omit<ProfileList, 'is_discoverable'> & { is_discoverable: number }>(
    `SELECT l.id, l.slug, l.name, l.description, l.updated_at, l.is_discoverable,
            (SELECT count(DISTINCT c.country_code) FROM list_countries c WHERE c.list_id = l.id AND c.region_code IS NULL) AS country_count
       FROM country_lists l
      WHERE l.user_id = ? AND l.is_public = 1 AND (? OR l.is_discoverable = 1)
      ORDER BY l.updated_at DESC`,
    userId, includeUnlisted ? 1 : 0,
  ).map((row) => ({ ...row, is_discoverable: row.is_discoverable === 1 }))
}
