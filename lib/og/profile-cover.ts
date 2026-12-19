import { createHash } from 'node:crypto'
import { getPublicList } from '@/lib/lists'
import { listCover } from '@/lib/og/list-cover'
import { type PublicProfile, profileLists } from '@/lib/profiles'
import { CARD_VERSION } from '@/lib/seo'

/** Lists whose countries go on the map; a profile with more shows its most recent ones. */
const MAP_LISTS = 30

/**
 * What a profile's card shows: the person, their counts, and every country on their discoverable
 * lists, each in the color it has on their most recently updated list that has it.
 */
export function profileCover(profile: PublicProfile) {
  const lists = profileLists(profile.id)
  const colors: Record<string, string> = {}
  for (const { id } of lists.slice(0, MAP_LISTS)) {
    const list = getPublicList(id)
    if (!list) continue
    for (const [code, color] of Object.entries(listCover(list).colors)) colors[code] ??= color
  }
  const countries = Object.keys(colors).length
  const parts = [`@${profile.username}`, `${lists.length} ${lists.length === 1 ? 'list' : 'lists'}`]
  if (countries) parts.push(`${countries} ${countries === 1 ? 'country' : 'countries'}`)
  return {
    title: profile.full_name,
    subtitle: parts.join(' · '),
    colors,
    avatarUrl: profile.avatar_url,
  }
}

/** Short hash of what the card draws, for its URL (see coverVersion in list-cover.ts). */
export function profileCoverVersion(cover: ReturnType<typeof profileCover>) {
  return createHash('sha256').update(JSON.stringify([CARD_VERSION, cover])).digest('base64url').slice(0, 10)
}

export const profileCoverPath = (username: string, cover: ReturnType<typeof profileCover>) =>
  `/og/profile/${username}?v=${profileCoverVersion(cover)}`
