import { NextRequest } from 'next/server'
import { describe, expect, test } from 'vitest'
import { config, profileRoute, proxy } from '@/proxy'

const SESSION = 'better-auth.session_token=some-token.sig'

function visit(url: string, options: { cookie?: string; host?: string | null } = {}) {
  const headers = new Headers()
  if (options.cookie) headers.set('cookie', options.cookie)
  const host = options.host === undefined ? new URL(url).host : options.host
  if (host) headers.set('host', host)
  return proxy(new NextRequest(url, { headers }))
}

const location = (res: Response) => res.headers.get('location')

describe('proxy', () => {
  test.each(['/admin', '/admin?q=bob', '/lists', '/lists/123'])('%s without a session goes to /login', async (path) => {
    const res = await visit(`http://localhost:3000${path}`)
    expect(res.status).toBe(307)
    const url = new URL(location(res)!)
    expect(url.pathname).toBe('/login')
    expect(url.searchParams.get('redirect')).toBe(new URL(path, 'http://x').pathname)
  })

  test.each(['/admin', '/lists'])('%s with a session cookie passes (the page checks it for real)', async (path) => {
    const res = await visit(`http://localhost:3000${path}`, { cookie: SESSION })
    expect(location(res)).toBeNull()
    expect(res.headers.get('x-middleware-next')).toBe('1')
  })

  test.each(['/login', '/register'])('%s when signed in goes to /lists', async (path) => {
    const res = await visit(`http://localhost:3000${path}`, { cookie: SESSION })
    expect(new URL(location(res)!).pathname).toBe('/lists')
  })

  test.each([
    ['/@josef', '/u/josef'],
    ['/@josef/europe-2026', '/u/josef/europe-2026'],
    ['/%40josef/europe', '/u/josef/europe'],
  ])('%s is served by %s', async (path, internal) => {
    expect(profileRoute(path)).toBe(internal)
    const res = await visit(`http://localhost:3000${path}`)
    expect(new URL(res.headers.get('x-middleware-rewrite')!).pathname).toBe(internal)
    expect(location(res)).toBeNull()
  })

  test('a trailing slash is fine (Next.js drops it before the proxy runs anyway)', () => {
    expect(profileRoute('/@josef/')).toBe('/u/josef')
  })

  test.each(['/josef', '/@josef/europe/extra', '/lists/@josef', '/@'])('%s is not a profile address', (path) => {
    expect(profileRoute(path)).toBeNull()
  })

  test('public pages pass without a session', async () => {
    for (const path of ['/', '/directory', '/login']) {
      expect(location(await visit(`http://localhost:3000${path}`))).toBeNull()
    }
  })

  test('www redirects to the apex, keeping path and query', async () => {
    const res = await visit('https://www.mycountrylist.com/admin?q=x', { host: 'www.mycountrylist.com' })
    expect(res.status).toBe(308)
    expect(location(res)).toBe('https://mycountrylist.com/admin?q=x')
  })

  test('a request without a Host header is still handled', async () => {
    const res = await visit('http://localhost:3000/admin', { host: null })
    expect(new URL(location(res)!).pathname).toBe('/login')
  })

  test('runs on /admin but not on the API or static files', () => {
    const matcher = new RegExp(`^${config.matcher[0]}$`)
    expect(matcher.test('/admin')).toBe(true)
    expect(matcher.test('/api/lists')).toBe(false)
    expect(matcher.test('/data/countries.geojson')).toBe(false)
  })
})
