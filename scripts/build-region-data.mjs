// Builds the region files of the US (us-states.geojson), Canada (ca-provinces.geojson),
// Brazil (br-states.geojson) and China (cn-regions.geojson) in public/data from Natural Earth's 50m admin-1 layer, the same
// scale as public/data/countries.geojson (admin-0), so region coastlines line up with the
// country outlines. (France is split finer than this layer goes: scripts/build-france-regions.mjs.)
//
//   curl -L -o /tmp/admin1.geojson \
//     https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_1_states_provinces.geojson
//   node scripts/build-region-data.mjs /tmp/admin1.geojson
//
// Each region is matched by its ISO 3166-2 code and named as in lib/regions.ts (in English:
// Quebec, Federal District), which the app uses too. Properties: ISO_3166_2 and NAME;
// coordinates are rounded to 6 decimals.

import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { REGION_COUNTRIES } from '../lib/regions.ts'

const input = process.argv[2]
if (!input) {
  console.error('usage: node scripts/build-region-data.mjs <ne_50m_admin_1_states_provinces.geojson>')
  process.exit(1)
}

const COUNTRIES = { US: 'USA', CA: 'CAN', BR: 'BRA', CN: 'CHN' } // ISO alpha-2 -> Natural Earth adm0_a3
const DATA = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'data')

const round = (n) => Math.round(n * 1e6) / 1e6
const roundCoords = (c) => (typeof c[0] === 'number' ? c.map(round) : c.map(roundCoords))

const src = JSON.parse(readFileSync(input, 'utf8'))
for (const [country, adm0] of Object.entries(COUNTRIES)) {
  const { dataFile, regions } = REGION_COUNTRIES[country]
  const names = new Map(regions.map((r) => [r.code, r.name]))
  const features = src.features
    .filter((f) => f.properties.adm0_a3 === adm0 && names.has(f.properties.iso_3166_2))
    .map((f) => ({
      type: 'Feature',
      properties: { ISO_3166_2: f.properties.iso_3166_2, NAME: names.get(f.properties.iso_3166_2) },
      geometry: { type: f.geometry.type, coordinates: roundCoords(f.geometry.coordinates) },
    }))
    .sort((a, b) => a.properties.ISO_3166_2.localeCompare(b.properties.ISO_3166_2))

  if (features.length !== regions.length) {
    const found = new Set(features.map((f) => f.properties.ISO_3166_2))
    console.error(`${country}: missing ${regions.filter((r) => !found.has(r.code)).map((r) => r.code).join(', ')}`)
    process.exit(1)
  }
  writeFileSync(path.join(DATA, dataFile), JSON.stringify({ type: 'FeatureCollection', features }))
  console.log(`wrote ${features.length} regions to public/data/${dataFile}`)
}
