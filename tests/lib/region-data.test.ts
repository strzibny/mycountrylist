import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { REGION_COUNTRIES } from '@/lib/regions'

// The globe draws regions from these files and the API accepts the codes in lib/regions.ts:
// they must name the same regions, with the same names, or some could be drawn but not saved (or the reverse).
describe('region data files', () => {
  for (const [country, { dataFile, regions }] of Object.entries(REGION_COUNTRIES)) {
    test(`${dataFile} has exactly ${country}'s regions`, () => {
      const geo = JSON.parse(readFileSync(join(process.cwd(), 'public/data', dataFile), 'utf8'))
      const drawn = geo.features.map((f: { properties: { ISO_3166_2: string; NAME: string } }) => [f.properties.ISO_3166_2, f.properties.NAME])
      const byCode = ([a]: string[], [b]: string[]) => a.localeCompare(b)
      expect(drawn.sort(byCode)).toEqual(regions.map((r) => [r.code, r.name]).sort(byCode))
    })
  }
})

test('each country has its full set of regions, and only France lists remote ones', () => {
  const counts = Object.fromEntries(Object.entries(REGION_COUNTRIES).map(([c, { regions }]) => [c, regions.length]))
  // 50 states + DC; 10 provinces + 3 territories; 26 states + the Federal District; 13 + 5 overseas;
  // 22 provinces + 5 autonomous regions + 4 municipalities
  expect(counts).toEqual({ US: 51, CA: 13, BR: 27, FR: 18, CN: 31 })
  for (const [country, { regions, remoteLabel }] of Object.entries(REGION_COUNTRIES)) {
    const remote = regions.filter((r) => r.remote).map((r) => r.code)
    expect(Boolean(remoteLabel), country).toBe(remote.length > 0)
    expect(new Set(regions.map((r) => r.code)).size, country).toBe(regions.length)
    for (const r of regions) expect(r.code.startsWith(`${country}-`), r.code).toBe(true)
  }
  expect(REGION_COUNTRIES.FR.regions.filter((r) => r.remote).map((r) => r.code).sort())
    .toEqual(['FR-GF', 'FR-GP', 'FR-MQ', 'FR-RE', 'FR-YT'])
})
