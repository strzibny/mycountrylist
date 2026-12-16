import { createHash } from 'node:crypto'
import type { PublicList } from '@/lib/lists'
import { countCountries } from '@/lib/regions'
import { globeColors } from '@/lib/selections'
import { CARD_VERSION } from '@/lib/seo'

/** What a list's card shows: its name, count, owner, map colors and the groups in use. */
export function listCover(list: PublicList) {
  // One color per country: a country in several groups shows its first; a country with only
  // region rows (US states) takes the color of its regions.
  const colors: Record<string, string> = {}
  const palettes = globeColors(list.countries)
  for (const row of list.countries) {
    const palette = palettes[row.region_code || row.country_code]
    if (!row.region_code) colors[row.country_code] = palettes[row.country_code][0]
    else colors[row.country_code] ??= palette[0]
  }
  const count = countCountries(list.countries)
  const usedGroups = new Set(list.countries.map((c) => c.group_id))
  return {
    title: list.name,
    subtitle: `${count} ${count === 1 ? 'country' : 'countries'} · by ${list.owner_name}`,
    colors,
    legend: list.groups.filter((g) => usedGroups.has(g.id)).map(({ name, color }) => ({ name, color })),
  }
}

/**
 * Short hash of everything the card draws (and the cards' design version). It goes in the image's URL, so when a list changes
 * its card gets a new URL and sites that cache images by URL (Facebook, LinkedIn, X) fetch it again.
 */
export function coverVersion(list: PublicList) {
  return createHash('sha256').update(JSON.stringify([CARD_VERSION, listCover(list)])).digest('base64url').slice(0, 10)
}
