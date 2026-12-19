// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { ShareLink, publicListUrl } from '@/components/lists/share-link'

const toast = vi.hoisted(() => vi.fn())
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast }) }))
const auth = vi.hoisted(() => ({ profile: null as { username: string | null } | null }))
vi.mock('@/hooks/use-auth', () => ({ useAuth: () => auth }))
const openSettings = vi.hoisted(() => vi.fn())
vi.mock('@/components/settings/settings-provider', () => ({ useOpenSettings: () => openSettings }))

const LIST_ID = '96020e1e-8786-4277-a495-5aed84a6b72e'
const URL = `${window.location.origin}/directory/${LIST_ID}`

/** Browser APIs jsdom lacks, set per test and removed after. */
function stub(target: object, key: string, value: unknown) {
  Object.defineProperty(target, key, { value, configurable: true, writable: true })
}
const stubbed: [object, string][] = [
  [navigator, 'clipboard'], [navigator, 'share'], [window, 'isSecureContext'], [window, 'matchMedia'], [document, 'execCommand'],
]

function renderLink(isPublic = true, slug: string | null = 'visited', onSlugChange?: (slug: string) => void) {
  return render(<ShareLink listId={LIST_ID} listName="Visited" isPublic={isPublic} slug={slug} onSlugChange={onSlugChange} />)
}
/** Clicks and lets the async handler (clipboard promise) settle. */
async function click(el: Element) {
  await act(async () => { fireEvent.click(el) })
}
const copyButton = () => screen.getByRole('button', { name: /copy link|copied/i }) as HTMLButtonElement

describe('ShareLink', () => {
  beforeEach(() => {
    toast.mockClear()
    openSettings.mockClear()
    auth.profile = null
    stub(window, 'matchMedia', () => ({ matches: false }))
  })

  afterEach(() => {
    cleanup()
    vi.useRealTimers()
    for (const [target, key] of stubbed) Reflect.deleteProperty(target, key)
    vi.unstubAllGlobals()
  })

  test('publicListUrl is /@username/slug when the owner has a username, else /directory/<id>', () => {
    expect(publicListUrl({ id: LIST_ID })).toBe(URL)
    expect(publicListUrl({ id: LIST_ID, slug: 'visited', owner_username: null })).toBe(URL)
    expect(publicListUrl({ id: LIST_ID, slug: 'visited', owner_username: 'josef' }))
      .toBe(`${window.location.origin}/@josef/visited`)
  })

  test('with a username, the link is /@username/slug', () => {
    auth.profile = { username: 'josef' }
    renderLink()
    expect(screen.getByLabelText('Public link').textContent).toBe(`${window.location.origin}/@josef/visited`)
    expect(screen.queryByText(/Choose a username/)).toBeNull()
  })

  test('without a username, it offers to choose one in Settings', async () => {
    auth.profile = { username: null }
    renderLink()
    expect(screen.getByLabelText('Public link').textContent).toBe(URL)
    expect(screen.queryByRole('button', { name: 'Edit link' })).toBeNull()
    await click(screen.getByRole('button', { name: 'Choose a username' }))
    expect(openSettings).toHaveBeenCalledWith('profile')
  })

  test('the slug can be edited; the new one is saved and handed to the parent', async () => {
    auth.profile = { username: 'josef' }
    const fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ list: { slug: 'europe-2026' } }) })
    vi.stubGlobal('fetch', fetch)
    const onSlugChange = vi.fn()
    renderLink(true, 'visited', onSlugChange)

    await click(screen.getByRole('button', { name: 'Edit link' }))
    const input = screen.getByRole('textbox') as HTMLInputElement
    expect(input.value).toBe('visited')
    fireEvent.change(input, { target: { value: 'Europe 2026' } })
    expect(input.value).toBe('europe-2026') // typed as it'll be saved
    await act(async () => { fireEvent.submit(input.closest('form')!) })

    expect(fetch).toHaveBeenCalledWith(`/api/lists/${LIST_ID}`, expect.objectContaining({
      method: 'PATCH', body: JSON.stringify({ slug: 'europe-2026' }),
    }))
    expect(onSlugChange).toHaveBeenCalledWith('europe-2026')
    expect(screen.queryByRole('textbox')).toBeNull()
  })

  test('an invalid slug is explained and can\'t be saved', async () => {
    auth.profile = { username: 'josef' }
    renderLink()
    await click(screen.getByRole('button', { name: 'Edit link' }))
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'trip-' } })
    expect(screen.getByText(/single hyphens/)).toBeTruthy()
    expect((screen.getByRole('button', { name: 'Save link' }) as HTMLButtonElement).disabled).toBe(true)
  })

  test('writes out the full public URL', () => {
    renderLink()
    expect(screen.getByLabelText('Public link').textContent).toBe(URL)
    expect(screen.getByText('Public link')).toBeTruthy()
  })

  test('a private list still shows the URL, with a hint and copying disabled', () => {
    renderLink(false)
    expect(screen.getByLabelText('Public link').textContent).toBe(URL)
    expect(screen.getByText(/Turn on Public so others can open this link/)).toBeTruthy()
    expect(copyButton().disabled).toBe(true)
  })

  test('copies with the Clipboard API, then shows "Copied" for a moment', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    stub(navigator, 'clipboard', { writeText })
    stub(window, 'isSecureContext', true)
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    renderLink()

    await click(copyButton())
    expect(copyButton().textContent).toBe('Copied')
    expect(writeText).toHaveBeenCalledWith(URL)
    expect(toast).toHaveBeenCalledWith({ title: 'Link copied' })

    act(() => { vi.advanceTimersByTime(2000) })
    expect(copyButton().textContent).toBe('Copy link')
  })

  test('without a secure context (phone on the LAN dev server) it falls back to execCommand', async () => {
    const writeText = vi.fn()
    stub(navigator, 'clipboard', { writeText })
    stub(window, 'isSecureContext', false)
    let copied = ''
    stub(document, 'execCommand', vi.fn(() => {
      const area = document.querySelector('textarea')
      copied = area && area.selectionEnd > 0 ? area.value : '' // selected, as execCommand copies the selection
      return true
    }))
    renderLink()

    await click(copyButton())
    expect(copyButton().textContent).toBe('Copied')
    expect(writeText).not.toHaveBeenCalled()
    expect(document.execCommand).toHaveBeenCalledWith('copy')
    expect(copied).toBe(URL)
    expect(document.querySelector('textarea')).toBeNull() // cleaned up
  })

  test('falls back too when the Clipboard API rejects', async () => {
    stub(navigator, 'clipboard', { writeText: vi.fn().mockRejectedValue(new Error('denied')) })
    stub(window, 'isSecureContext', true)
    stub(document, 'execCommand', vi.fn(() => true))
    renderLink()

    await click(copyButton())
    expect(copyButton().textContent).toBe('Copied')
    expect(document.execCommand).toHaveBeenCalledWith('copy')
  })

  test('when nothing can copy, says so and asks to copy by hand', async () => {
    stub(document, 'execCommand', vi.fn(() => false))
    renderLink()

    await click(copyButton())
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Couldn't copy", variant: 'destructive' }))
    expect(copyButton().textContent).toBe('Copy link')
  })

  test('no Share button on desktop, even where the browser has navigator.share', () => {
    stub(navigator, 'share', vi.fn())
    renderLink()
    expect(screen.queryByRole('button', { name: /share/i })).toBeNull()
  })

  test('on a phone, Share opens the system share sheet with the list', async () => {
    const share = vi.fn().mockResolvedValue(undefined)
    stub(navigator, 'share', share)
    stub(window, 'matchMedia', (q: string) => ({ matches: q === '(pointer: coarse)' }))
    renderLink()

    await click(await screen.findByRole('button', { name: /share/i }))
    expect(share).toHaveBeenCalledWith({ title: 'Visited', url: URL })
  })

  test('dismissing the share sheet is not an error', async () => {
    stub(navigator, 'share', vi.fn().mockRejectedValue(new DOMException('cancelled', 'AbortError')))
    stub(window, 'matchMedia', () => ({ matches: true }))
    renderLink()

    await click(await screen.findByRole('button', { name: /share/i }))
    expect(navigator.share).toHaveBeenCalled()
    expect(toast).not.toHaveBeenCalled()
  })
})
