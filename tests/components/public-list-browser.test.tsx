// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { PublicListBrowser } from '@/components/directory/public-list-browser'
import type { DirectoryList } from '@/lib/lists'

const list = (id: string, name: string): DirectoryList => ({
  id, name, description: null, updated_at: '2026-12-01T00:00:00.000Z', country_count: 3, owner_name: 'Pat', slug: null, owner_username: null,
})
const INITIAL = [list('a', 'Visited countries'), list('b', 'Bucket list')]

/** A fetch whose responses the test releases by hand, in any order. */
function controlledFetch() {
  const pending = new Map<string, (lists: DirectoryList[]) => void>()
  const fetchMock = vi.fn((url: string) => new Promise<Response>((resolve) => {
    const q = new URL(url, 'http://localhost').searchParams.get('q')!
    pending.set(q, (lists) => resolve(new Response(JSON.stringify({ lists }), { status: 200 })))
  }))
  const respond = async (q: string, lists: DirectoryList[]) => {
    await act(async () => { pending.get(q)!(lists) })
  }
  return { fetchMock, respond }
}

describe('PublicListBrowser', () => {
  let fetchMock: ReturnType<typeof controlledFetch>['fetchMock']
  let respond: ReturnType<typeof controlledFetch>['respond']

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    ;({ fetchMock, respond } = controlledFetch())
    vi.stubGlobal('fetch', fetchMock)
    render(<PublicListBrowser initialLists={INITIAL} />)
  })

  afterEach(() => {
    cleanup()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  const names = () => screen.queryAllByRole('heading', { level: 3 }).map((h) => h.textContent)
  const type = (text: string) => fireEvent.change(screen.getByLabelText('Search lists'), { target: { value: text } })
  const wait = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })

  test('shows the server-rendered lists right away, without loading anything', () => {
    expect(names()).toEqual(['Visited countries', 'Bucket list'])
    expect(screen.queryByText(/loading/i)).toBeNull()
    wait(1000)
    expect(fetchMock).not.toHaveBeenCalled() // the bug: a second load on arrival made it blink
    expect(names()).toEqual(['Visited countries', 'Bucket list'])
  })

  test('each list links to its page on the globe', () => {
    expect(screen.getByRole('link', { name: /Bucket list/ }).getAttribute('href')).toBe('/directory/b')
  })

  test('searches after a pause in typing, once', () => {
    type('r')
    type('ro')
    type('road')
    wait(299)
    expect(fetchMock).not.toHaveBeenCalled()
    wait(1)
    expect(fetchMock).toHaveBeenCalledOnce()
    expect(fetchMock).toHaveBeenCalledWith('/api/lists/public?q=road')
  })

  test('keeps the current results on screen while searching, then shows the new ones', async () => {
    type('road')
    wait(300)
    expect(names()).toEqual(['Visited countries', 'Bucket list'])
    expect(screen.getByLabelText('Searching')).toBeTruthy()
    await respond('road', [list('c', 'Roadtrip')])
    expect(names()).toEqual(['Roadtrip'])
    expect(screen.queryByLabelText('Searching')).toBeNull()
  })

  test('an answer to an older search never replaces a newer one', async () => {
    type('ro')
    wait(300)
    type('road')
    wait(300)
    await respond('road', [list('c', 'Roadtrip')])
    await respond('ro', [list('d', 'Rome'), list('c', 'Roadtrip')])
    expect(names()).toEqual(['Roadtrip'])
  })

  test('clearing the search brings back the full directory without loading', async () => {
    type('road')
    wait(300)
    await respond('road', [list('c', 'Roadtrip')])
    type('')
    expect(names()).toEqual(['Visited countries', 'Bucket list'])
    wait(1000)
    expect(fetchMock).toHaveBeenCalledOnce()
  })

  test('no matches says so', async () => {
    type('zzz')
    wait(300)
    await respond('zzz', [])
    expect(screen.getByText('No lists found')).toBeTruthy()
  })
})

describe('PublicListBrowser with an empty directory', () => {
  afterEach(cleanup)

  test('invites to create the first list', () => {
    render(<PublicListBrowser initialLists={[]} />)
    expect(screen.getByText('No public lists yet')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Create a list' }).getAttribute('href')).toBe('/')
  })
})
