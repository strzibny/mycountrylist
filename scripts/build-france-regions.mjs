// Builds public/data/fr-regions.geojson: France's 13 mainland regions (Corsica included) and its
// 5 overseas departments, from Natural Earth's 10m admin-1 layer, where France is split into
// departments. Departments are merged into their regions as a topology, so neighbouring regions
// share their borders exactly, and simplified together, which keeps those borders shared.
//
//   curl -L -o /tmp/admin1-10m.geojson \
//     https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_1_states_provinces.geojson
//   node scripts/build-france-regions.mjs /tmp/admin1-10m.geojson
//
// Properties as in us-states.geojson: ISO_3166_2 (the region's ISO 3166-2 code) and NAME (its
// English name, from lib/regions.ts). Coordinates are rounded to 4 decimals (~10 m).

import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { merge } from 'topojson-client'
import { topology } from 'topojson-server'
import { presimplify, quantile, simplify } from 'topojson-simplify'
import { REGION_COUNTRIES } from '../lib/regions.ts'

const input = process.argv[2]
if (!input) {
  console.error('usage: node scripts/build-france-regions.mjs <ne_10m_admin_1_states_provinces.geojson>')
  process.exit(1)
}

// Named as in lib/regions.ts. Departments are matched by Natural Earth's region_cod on the
// mainland, and by their own iso_3166_2 overseas.
const NAMES = Object.fromEntries(REGION_COUNTRIES.FR.regions.map((r) => [r.code, r.name]))
const OVERSEAS = /^Overseas/

/** Share of the points kept: enough for the globe zoomed into France, small enough to download. */
const KEEP = 0.12

const departments = JSON.parse(readFileSync(input, 'utf8')).features
  .filter((f) => f.properties.adm0_a3 === 'FRA')
  .map((f) => {
    const p = f.properties
    const code = OVERSEAS.test(p.type_en ?? '') ? p.iso_3166_2 : p.region_cod?.trim()
    if (!NAMES[code]) {
      console.error(`no region for ${p.name} (${p.iso_3166_2}, region ${p.region_cod})`)
      process.exit(1)
    }
    return { type: 'Feature', properties: { code }, geometry: f.geometry }
  })

let topo = topology({ departments: { type: 'FeatureCollection', features: departments } }, 1e6)
topo = presimplify(topo)
topo = simplify(topo, quantile(topo, 1 - KEEP))

const round = (n) => Math.round(n * 1e4) / 1e4
const roundCoords = (c) => (typeof c[0] === 'number' ? c.map(round) : c.map(roundCoords))

const geometries = topo.objects.departments.geometries
const features = Object.entries(NAMES).map(([code, name]) => {
  const parts = geometries.filter((g) => g.properties.code === code)
  if (!parts.length) {
    console.error(`no departments for ${code} (${name})`)
    process.exit(1)
  }
  const geometry = merge(topo, parts)
  // Rounding can collapse a tiny island to a point: drop rings that end up with no area
  const coordinates = roundCoords(geometry.coordinates)
    .map((polygon) => polygon.filter((ring) => new Set(ring.map(String)).size >= 3))
    .filter((polygon) => polygon.length > 0)
  return {
    type: 'Feature',
    properties: { ISO_3166_2: code, NAME: name },
    geometry: coordinates.length === 1 ? { type: 'Polygon', coordinates: coordinates[0] } : { type: 'MultiPolygon', coordinates },
  }
})

const out = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'data', 'fr-regions.geojson')
writeFileSync(out, JSON.stringify({ type: 'FeatureCollection', features }))
console.log(`wrote ${features.length} regions from ${departments.length} departments to ${out}`)
