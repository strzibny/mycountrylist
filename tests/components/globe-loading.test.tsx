// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { GlobeLoading } from '@/components/globe/globe-loading'
import type { GlobeGeometry } from '@/components/globe/globe-geometry'
import type { GlobeProgress } from '@/components/globe/globe-loader'

// Triangulating is replaced by a stand-in that reports progress as told
const compute = vi.hoisted(() => vi.fn())
vi.mock('@/components/globe/globe-geometry', () => ({ computeGlobeGeometry: compute }))

const GEOMETRY = { entries: [] } as unknown as GlobeGeometry
const COUNTRIES = JSON.stringify({ type: 'FeatureCollection', features: [] })

/** A response for the map data: sized (Content-Length), compressed (size unknown), or failing. */
function response(kind: 'sized' | 'compressed' | 'error', body = COUNTRIES) {
  if (kind === 'error') return new Response('nope', { status: 500 })
  const headers: Record<string, string> = kind === 'sized'
    ? { 'content-length': String(new TextEncoder().encode(body).length) }
    : { 'content-encoding': 'gzip' }
  // Two chunks, so a sized download reports progress halfway through
  const bytes = new TextEncoder().encode(body)
  const half = Math.floor(bytes.length / 2)
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(bytes.slice(0, half))
      controller.enqueue(bytes.slice(half))
      controller.close()
    },
  })
  return new Response(stream, { status: 200, headers })
}

describe('globe loader', () => {
  let fetchMock: ReturnType<typeof vi.fn>
  // A fresh module per test: the loader keeps its result for the whole visit
  const loader = () => import('@/components/globe/globe-loader')

  beforeEach(() => {
    vi.resetModules()
    compute.mockReset()
    compute.mockImplementation(async (_geo, _regions, onProgress?: (done: number) => void) => {
      onProgress?.(0.5)
      onProgress?.(1)
      return GEOMETRY
    })
    fetchMock = vi.fn(async (url: string) => response(url.includes('countries') ? 'sized' : 'compressed'))
    vi.stubGlobal('fetch', fetchMock)
  })
  afterEach(() => vi.unstubAllGlobals())

  test('reports the download, then the triangulation, from 0 to 1', async () => {
    const { loadGlobeGeometry, onGlobeProgress } = await loader()
    const seen: GlobeProgress[] = []
    onGlobeProgress((p) => seen.push(p))
    expect(await loadGlobeGeometry()).toBe(GEOMETRY)
    expect(seen[0]).toBe(0)
    expect(seen.at(-1)).toBe(1)
    // Part of the download (the first half of the load) is reported as it arrives
    expect(seen.some((p) => p !== null && p > 0 && p < 0.5)).toBe(true)
    expect(seen).toContain(0.5) // downloaded; triangulating comes next
    const numbers = seen.filter((p): p is number => p !== null)
    expect(numbers).toEqual([...numbers].sort((a, b) => a - b)) // never goes backwards
  })

  test('a compressed download, of unknown size, reports null until triangulating', async () => {
    fetchMock.mockImplementation(async () => response('compressed'))
    const { loadGlobeGeometry, onGlobeProgress } = await loader()
    const seen: GlobeProgress[] = []
    onGlobeProgress((p) => seen.push(p))
    await loadGlobeGeometry()
    expect(seen.slice(0, 3)).toEqual([0, 0, null])
    expect(seen.at(-1)).toBe(1)
  })

  test('loads once per visit: going back to the globe reuses the geometry', async () => {
    const { loadGlobeGeometry, onGlobeProgress } = await loader()
    await loadGlobeGeometry()
    const calls = fetchMock.mock.calls.length
    expect(await loadGlobeGeometry()).toBe(GEOMETRY)
    expect(fetchMock.mock.calls.length).toBe(calls)
    expect(compute).toHaveBeenCalledOnce()
    // A globe arriving later starts out finished
    const late = vi.fn()
    onGlobeProgress(late)
    expect(late).toHaveBeenCalledWith(1)
  })

  test('two globes loading at once share one download', async () => {
    const { loadGlobeGeometry } = await loader()
    await Promise.all([loadGlobeGeometry(), loadGlobeGeometry()])
    expect(compute).toHaveBeenCalledOnce()
  })

  test('after a failed download the next globe tries again', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {}) // the region data fails too
    fetchMock.mockImplementation(async () => response('error'))
    const { loadGlobeGeometry } = await loader()
    await expect(loadGlobeGeometry()).rejects.toThrow('500')
    fetchMock.mockImplementation(async () => response('sized'))
    expect(await loadGlobeGeometry()).toBe(GEOMETRY)
  })

  test('the globe still loads when the region data (US states) fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    fetchMock.mockImplementation(async (url: string) => response(url.includes('countries') ? 'sized' : 'error'))
    const { loadGlobeGeometry } = await loader()
    expect(await loadGlobeGeometry()).toBe(GEOMETRY)
    expect(compute.mock.calls[0][1]).toEqual({}) // no regions: those countries are drawn whole
  })

  test('a globe that stops following gets no more progress', async () => {
    const { loadGlobeGeometry, onGlobeProgress } = await loader()
    const listener = vi.fn()
    const stop = onGlobeProgress(listener)
    stop()
    await loadGlobeGeometry()
    expect(listener).toHaveBeenCalledOnce() // only the current value, on subscribing
  })
})

describe('GlobeLoading', () => {
  afterEach(cleanup)
  const bar = () => screen.getByRole('progressbar', { hidden: true })
  const overlay = () => screen.getByTestId('globe-loading')

  test('shows how far loading is', () => {
    render(<GlobeLoading progress={0.42} done={false} />)
    expect(bar().getAttribute('aria-valuenow')).toBe('42')
    expect(overlay().className).not.toContain('invisible')
  })

  test('an unknown size runs an indeterminate bar', () => {
    render(<GlobeLoading progress={null} done={false} />)
    expect(bar().hasAttribute('aria-valuenow')).toBe(false)
    expect(bar().querySelector('.globe-loading-indeterminate')).toBeTruthy()
  })

  test('fades away once the countries are drawn', () => {
    render(<GlobeLoading progress={1} done />)
    expect(overlay().className).toContain('opacity-0')
    expect(overlay().className).toContain('invisible')
    expect(overlay().getAttribute('aria-hidden')).toBe('true')
  })

  test('the bar appears only after a moment, so quick loads do not flash it', () => {
    render(<GlobeLoading progress={0} done={false} />)
    expect(bar().closest('.globe-loading-reveal')).toBeTruthy()
  })
})
