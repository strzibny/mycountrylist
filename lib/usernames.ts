// No database access here: the browser uses these too (validation, links).
// Usernames (mycountrylist.com/@username) and list slugs (…/@username/<slug>).
// db/migrations/009_usernames.sql stores both lower case and keeps them unique.

export const USERNAME_MIN = 3
export const USERNAME_MAX = 30
export const SLUG_MAX = 60

// Letters, digits, - and _; starts and ends with a letter or digit
const USERNAME = /^[a-z0-9](?:[a-z0-9_-]*[a-z0-9])?$/
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

// Names that would look official, or that people may expect to be pages of the site
const RESERVED = new Set([
  'about', 'account', 'admin', 'administrator', 'api', 'app', 'auth', 'blog', 'contact', 'dashboard',
  'directory', 'docs', 'help', 'home', 'login', 'logout', 'me', 'moderator', 'mycountrylist', 'new',
  'null', 'official', 'privacy', 'profile', 'public', 'register', 'root', 'settings', 'signin', 'signup',
  'staff', 'support', 'system', 'team', 'terms', 'undefined', 'user', 'users', 'www',
])

/** Check a username from a request. Returns it normalized (trimmed, lower case, no leading @), or an error. */
export function parseUsername(input: unknown): { username: string; error?: undefined } | { username?: undefined; error: string } {
  if (typeof input !== 'string') return { error: 'Username must be text' }
  const username = input.trim().replace(/^@/, '').toLowerCase()
  if (username.length < USERNAME_MIN || username.length > USERNAME_MAX) {
    return { error: `Username must be ${USERNAME_MIN}–${USERNAME_MAX} characters` }
  }
  if (!USERNAME.test(username)) {
    return { error: 'Username can use letters, numbers, - and _, and must start and end with a letter or number' }
  }
  if (RESERVED.has(username)) return { error: 'That username is reserved' }
  return { username }
}

/** Check a list slug from a request. Returns it normalized, or an error. */
export function parseSlug(input: unknown): { slug: string; error?: undefined } | { slug?: undefined; error: string } {
  if (typeof input !== 'string') return { error: 'Slug must be text' }
  const slug = input.trim().toLowerCase()
  if (!slug || slug.length > SLUG_MAX || !SLUG.test(slug)) {
    return { error: `Slug can use letters, numbers and single hyphens between them (up to ${SLUG_MAX} characters)` }
  }
  return { slug }
}

/** A slug from a list's name: "Été en Côte d'Azur!" -> "ete-en-cote-d-azur". */
export function slugify(name: string) {
  const slug = name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, SLUG_MAX)
    .replace(/^-+|-+$/g, '')
  return slug || 'list'
}

/** Where a public list lives: /@username/slug when it has both, else /directory/<id>. */
export function listPath(list: { id: string; slug?: string | null; owner_username?: string | null }) {
  return list.owner_username && list.slug ? `/@${list.owner_username}/${list.slug}` : `/directory/${list.id}`
}

export const profilePath = (username: string) => `/@${username}`
