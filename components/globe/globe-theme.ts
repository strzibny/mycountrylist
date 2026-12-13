// Look of the globe in one place. Colors are sRGB hex.

import { DEFAULT_COLOR } from '@/types/database'

export const GLOBE = {
  radius: 100,
  // versioned by a hash of the file (next.config.ts), so a changed file is never served from cache
  dataUrl: `/data/countries.geojson?v=${process.env.NEXT_PUBLIC_GEO_DATA_VERSION ?? 'dev'}`,
  regionDataUrl: (file: string) => `/data/${file}?v=${process.env.NEXT_PUBLIC_GEO_DATA_VERSION ?? 'dev'}`,

  ocean: '#1c5d9e',
  oceanSpecular: '#28415e',
  atmosphere: '#8cc8ff',

  land: '#9ca3af',               // all unselected countries: one neutral grey (was green '#93ad74')
  hoverLighten: 0.35,
  selectedDefault: DEFAULT_COLOR, // selected without a group color
  border: '#ffffff',
  borderOpacity: 0.45,
  regionBorderOpacity: 0.3,
  // A selected country with some regions picked: its other regions get this much of its color (rest is land)
  unpickedRegionTint: 0.35,

  ambientLight: 1.7,
  sunLight: 1.5,

  // Land vertices sit exactly on the sphere (radius). Its flat triangles dip up to ~0.015
  // below it between vertices (1° cells, see globe-geometry), so the ocean sphere sits a
  // bit lower. Borders lie on the surface too: the land writes no depth, so it can't
  // hide them. Any height between fill and borders shows when zoomed right in (a few
  // units above the surface), as fill shifted off its borders.
  oceanRadius: 0.998,
  borderAltitude: 0,

  // An area in several groups is striped in their colors, diagonally in lng/lat.
  // 240 stripes around the globe (360 / 1.5) divides by 1-6 and 8 colors, so the
  // pattern has no seam at the antimeridian (Alaska's Aleutians).
  stripeWidthDegrees: 1.5,
  maxStripeColors: 8,           // GROUP_COLORS has 8; more groups repeat colors anyway
} as const

/** Colors an area is drawn in: one, or several drawn as stripes (an area in several groups). */
export type Palette = string[]

/**
 * Display colors for one globe entry: a country, or a region of a country drawn by
 * region (key 'US-TX', code 'US'). A selected region has its own colors. When the
 * country is selected, its unselected regions are filled with the country's colors if
 * no region is picked, or a light tint of them if some are.
 */
export function colorForEntry(
  entry: { key: string; code: string; region: unknown },
  selected: Set<string>,
  customColors: Record<string, Palette>,
  countriesWithRegions: Set<string>,
): Palette {
  const paletteOf = (key: string) => (customColors[key]?.length ? customColors[key] : [GLOBE.selectedDefault])
  if (selected.has(entry.key)) return paletteOf(entry.key)
  if (!entry.region || !selected.has(entry.code)) return [GLOBE.land]
  const countryPalette = paletteOf(entry.code)
  return countriesWithRegions.has(entry.code)
    ? countryPalette.map((c) => mixHex(c, GLOBE.land, GLOBE.unpickedRegionTint))
    : countryPalette
}

/** Codes of countries that have at least one selected region ('US-TX' -> 'US'). */
export function countriesWithSelectedRegions(selected: Set<string>): Set<string> {
  const out = new Set<string>()
  for (const key of selected) if (key.includes('-')) out.add(key.split('-')[0])
  return out
}

/** `amount` of a over b. */
function mixHex(a: string, b: string, amount: number): string {
  const [ra, ga, ba] = hexToRgb(a)
  const [rb, gb, bb] = hexToRgb(b)
  const mix = (x: number, y: number) => Math.round(x * amount + y * (1 - amount)).toString(16).padStart(2, '0')
  return `#${mix(ra, rb)}${mix(ga, gb)}${mix(ba, bb)}`
}

export function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '')
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h
  const n = parseInt(full.slice(0, 6), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}


/** sRGB 0-255 -> linear 0-1 (three.js vertex colors are linear). */
export function srgbToLinear(c: number): number {
  const s = c / 255
  return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
}
