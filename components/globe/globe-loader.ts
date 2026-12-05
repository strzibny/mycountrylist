import { REGION_COUNTRIES } from '@/lib/regions'
import { computeGlobeGeometry, type GeoJSON, type GlobeGeometry } from './globe-geometry'
import { GLOBE } from './globe-theme'

/**
 * Loading the globe: download the map data, then triangulate it. Done once per visit:
 * the result is kept here, so going back to a globe (e.g. from the directory) draws it
 * right away instead of downloading and triangulating everything again.
 *
 * Progress is 0-1, or null while the share done can't be known (a compressed download
 * doesn't tell how big it will be once decompressed).
 */
export type GlobeProgress = number | null

/** Of the whole load, the share that is downloading (the rest is triangulating) */
const DOWNLOAD_SHARE = 0.5

let geometryPromise: Promise<GlobeGeometry> | null = null
let progress: GlobeProgress = 0
const listeners = new Set<(progress: GlobeProgress) => void>()

function report(value: GlobeProgress) {
  progress = value
  for (const listener of listeners) listener(value)
}

/** Fetch JSON, reporting the share downloaded when the response says its size. */
async function getJson(url: string, onFraction?: (done: GlobeProgress) => void): Promise<GeoJSON> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${url}: ${res.status}`)
  // Content-Length is the size on the wire; with Content-Encoding it's the compressed
  // size and can't be compared with the bytes read
  const total = res.headers.get('content-encoding') ? 0 : Number(res.headers.get('content-length')) || 0
  if (!onFraction || !total || !res.body) {
    onFraction?.(null)
    return res.json()
  }
  const reader = res.body.getReader()
  const chunks: Uint8Array[] = []
  let loaded = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    loaded += value.length
    onFraction(Math.min(loaded / total, 1))
  }
  const bytes = new Uint8Array(loaded)
  let offset = 0
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length }
  return JSON.parse(new TextDecoder().decode(bytes))
}

async function load(): Promise<GlobeGeometry> {
  report(0)
  // Region data is optional: without it the country is drawn whole and can't be drilled into
  const regions = Promise.all(Object.entries(REGION_COUNTRIES).map(([code, c]) =>
    getJson(GLOBE.regionDataUrl(c.dataFile))
      .then(geo => [code, geo] as const)
      .catch(err => { console.error('Error loading region data:', err); return null }),
  ))
  const countries = await getJson(GLOBE.dataUrl, (done) => report(done === null ? null : done * DOWNLOAD_SHARE))
  const loaded = await regions
  report(DOWNLOAD_SHARE)
  return computeGlobeGeometry(
    countries,
    Object.fromEntries(loaded.filter(r => r !== null)),
    (done) => report(DOWNLOAD_SHARE + done * (1 - DOWNLOAD_SHARE)),
  )
}

/** The globe's geometry: loaded on the first call, the same result after that. */
export function loadGlobeGeometry(): Promise<GlobeGeometry> {
  if (!geometryPromise) {
    geometryPromise = load()
    geometryPromise.catch(() => { geometryPromise = null }) // retry on the next globe
  }
  return geometryPromise
}

/** Follow the loading progress; returns the function that stops following. */
export function onGlobeProgress(listener: (progress: GlobeProgress) => void): () => void {
  listeners.add(listener)
  listener(progress)
  return () => { listeners.delete(listener) }
}
