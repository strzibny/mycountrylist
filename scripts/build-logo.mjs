// Builds the logo (a cartoony globe in the brand blue, white land, a few countries picked in amber)
// from the app's own country data: public/logo.svg, also served as the favicon via app/icon.svg.
// Run: node scripts/build-logo.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { geoArea, geoDistance, geoOrthographic, geoPath } from 'd3-geo'

const BLUE = '#2563EB', WHITE = '#FFFFFF', AMBER = '#F59E0B', INK = '#0F172A'
const PICKS = ['FR', 'ES', 'PT', 'IT', 'GB', 'MA', 'US', 'MX', 'BR', 'PE', 'IS', 'SN']
const C = 32, R = 22, OUTLINE = 3, BLOB = 1.6
const ROTATE = [28, -18] // centred on the Atlantic: the Americas, Europe and Africa

const geo = JSON.parse(readFileSync(new URL('../public/data/countries.geojson', import.meta.url)))

// Coarse rings (cartoon blobs, small file), correctly wound for d3, small islands dropped
function simplify(geometry) {
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates
  const kept = []
  for (const polygon of polygons) {
    const rings = polygon
      .map((ring) => {
        const out = [ring[0]]
        for (const point of ring) if (geoDistance(point, out[out.length - 1]) > 0.03) out.push(point)
        out.push(ring[0])
        return out
      })
      .filter((ring) => ring.length > 3)
    if (!rings.length) continue
    let shape = { type: 'Polygon', coordinates: rings }
    if (geoArea(shape) > 2 * Math.PI) shape = { type: 'Polygon', coordinates: rings.map((ring) => [...ring].reverse()) }
    if (geoArea(shape) >= 0.0015) kept.push(shape.coordinates)
  }
  return kept.length ? { type: 'MultiPolygon', coordinates: kept } : null
}

const projection = geoOrthographic().scale(R).translate([C, C]).rotate(ROTATE).clipAngle(90).precision(0.3)
const path = geoPath(projection).digits(1)
const land = { [WHITE]: '', [AMBER]: '' }
for (const feature of geo.features) {
  const geometry = feature.geometry && simplify(feature.geometry)
  const d = geometry && path(geometry)
  if (!d) continue
  const code = feature.properties.ISO_A2_EH || feature.properties.ISO_A2
  land[PICKS.includes(code) ? AMBER : WHITE] += d
}

const arc = (from, to, r) => {
  const point = (deg) => [C + r * Math.cos((deg * Math.PI) / 180), C + r * Math.sin((deg * Math.PI) / 180)].map((n) => n.toFixed(1)).join(' ')
  return `M${point(from)} A${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${point(to)}`
}
const pad = R + OUTLINE / 2 + 1
const view = [C - pad, C - pad, pad * 2, pad * 2].join(' ')

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}">
<circle cx="${C}" cy="${C}" r="${R}" fill="${BLUE}"/>
${Object.entries(land).map(([fill, d]) => `<path d="${d}" fill="${fill}" stroke="${fill}" stroke-width="${BLOB}" stroke-linejoin="round"/>`).join('\n')}
<path d="${arc(200, 245, R * 0.74)}" fill="none" stroke="${WHITE}" stroke-width="${(R * 0.12).toFixed(1)}" stroke-linecap="round" opacity="0.75"/>
<circle cx="${C}" cy="${C}" r="${R}" fill="none" stroke="${INK}" stroke-width="${OUTLINE}"/>
</svg>
`

for (const file of ['../public/logo.svg', '../app/icon.svg']) writeFileSync(new URL(file, import.meta.url), svg)
console.log(`logo.svg: ${(svg.length / 1024).toFixed(1)} KiB`)
