import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ImageResponse } from 'next/og'
import { OG_SIZE, SITE_NAME, SITE_URL } from '@/lib/seo'
import { globeSceneDataUri, listMapDataUri } from '@/lib/og/world-map'

// Social cards (Open Graph / Twitter images): the site's globe card and the list card, whose
// map is zoomed to the list's countries with the title in a panel on the left.

export { OG_SIZE }
const { width: W, height: H } = OG_SIZE

const fontDir = join(process.cwd(), 'assets/fonts')
let fonts: { name: string; data: Buffer; weight: 400 | 700; style: 'normal' }[] | null = null
function loadFonts() {
  fonts ??= [
    { name: 'Geist', data: readFileSync(join(fontDir, 'Geist-Regular.ttf')), weight: 400, style: 'normal' },
    { name: 'Geist', data: readFileSync(join(fontDir, 'Geist-Bold.ttf')), weight: 700, style: 'normal' },
  ]
  return fonts
}

export interface LegendItem {
  name: string
  color: string
}

/** Cut to at most `max` characters, at a word boundary when there's one not too far back. */
function shorten(text: string, max: number) {
  if (text.length <= max) return text
  const cut = text.slice(0, max - 1)
  const space = cut.lastIndexOf(' ')
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,.;:–-]+$/, '')}…`
}

let logo: string | null = null
function logoDataUri() {
  logo ??= `data:image/svg+xml;base64,${readFileSync(join(process.cwd(), 'public/logo.svg')).toString('base64')}`
  return logo
}

function Brand({ size = 30 }: { size?: number }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- Satori renders plain img */}
      <img src={logoDataUri()} width={size * 1.55} height={size * 1.55} alt="" />
      <div style={{ fontSize: size, fontWeight: 700 }}>{SITE_NAME}</div>
    </div>
  )
}

function Legend({ items, size = 24 }: { items: LegendItem[]; size?: number }) {
  if (!items.length) return null
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px 24px', fontSize: size, color: 'rgba(255,255,255,0.75)' }}>
      {items.slice(0, 4).map((item) => (
        <div key={item.name + item.color} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ width: size * 0.7, height: size * 0.7, borderRadius: size, background: item.color }} />
          {shorten(item.name, 18)}
        </div>
      ))}
    </div>
  )
}

function render(element: React.ReactElement, headers?: Record<string, string>) {
  return new ImageResponse(element, { ...OG_SIZE, fonts: loadFonts(), headers })
}

/** Panel on the left holding the text; the map's focus box starts where it fades out. */
const PANEL = 560

export interface CardAvatar {
  /** The picture as a data URI (see avatarDataUri); null shows the initials */
  src: string | null
  name: string
}

const initials = (name: string) => name.split(/\s+/).map((part) => part[0]).join('').toUpperCase().slice(0, 2)

function AvatarBadge({ src, name }: CardAvatar) {
  const size = 112
  const style = { width: size, height: size, borderRadius: size, border: '4px solid rgba(255,255,255,0.9)' }
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element -- Satori renders plain img
    <img src={src} width={size} height={size} alt="" style={{ ...style, objectFit: 'cover' }} />
  ) : (
    <div style={{ ...style, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#2563EB', fontSize: 44, fontWeight: 700 }}>
      {initials(name)}
    </div>
  )
}

const AVATAR_TYPES = /^image\/(png|jpeg|gif|webp)$/
const AVATAR_MAX_BYTES = 2_000_000

/**
 * A profile picture (e.g. from Google) as a data URI for a card, or null when it can't be had
 * quickly: the card then shows initials rather than failing or hanging.
 */
export async function avatarDataUri(url: string | null): Promise<string | null> {
  if (!url?.startsWith('https://')) return null
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(3000), redirect: 'follow' })
    const type = response.headers.get('content-type')?.split(';')[0].trim() ?? ''
    if (!response.ok || !AVATAR_TYPES.test(type)) return null
    const data = Buffer.from(await response.arrayBuffer())
    if (data.length > AVATAR_MAX_BYTES) return null
    return `data:${type};base64,${data.toString('base64')}`
  } catch {
    return null
  }
}

interface ListCardProps {
  title: string
  subtitle: string
  colors: Record<string, string>
  legend?: LegendItem[]
  /** A person's picture above the title (profile cards) */
  avatar?: CardAvatar
  /** Response headers, e.g. how long the image may be cached */
  headers?: Record<string, string>
}

export function listCard({ title, subtitle, colors, legend = [], avatar, headers }: ListCardProps) {
  const titleText = shorten(title, 60)
  const map = listMapDataUri(colors, { width: W, height: H, focus: [[PANEL, 60], [W - 50, H - 60]] })
  // Zoomed in, the countries sit right of the panel: fade the left. The whole world fills the
  // card, so fade only the bottom, under the title.
  const fade = map.zoomed
    ? 'linear-gradient(90deg, #030712 0%, rgba(3,7,18,0.94) 36%, rgba(3,7,18,0) 58%)'
    : 'linear-gradient(180deg, rgba(3,7,18,0.7) 0%, rgba(3,7,18,0) 20%, rgba(3,7,18,0) 45%, rgba(3,7,18,0.85) 68%, #030712 88%)'
  return render(
    <div style={{ width: '100%', height: '100%', display: 'flex', position: 'relative', background: '#030712', fontFamily: 'Geist', color: 'white' }}>
      {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
      <img src={map.uri} width={W} height={H} style={{ position: 'absolute', top: 0, left: 0 }} />
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: W,
          height: H,
          display: 'flex',
          background: fade,
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: 64,
          top: 56,
          bottom: 56,
          width: PANEL - 20,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}
      >
        <Brand />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {avatar && <AvatarBadge {...avatar} />}
          <div style={{ fontSize: titleText.length > 40 ? 48 : titleText.length > 22 ? 56 : 68, fontWeight: 700, lineHeight: 1.05, letterSpacing: -1.5 }}>
            {titleText}
          </div>
          <div style={{ fontSize: 28, color: 'rgba(255,255,255,0.72)' }}>{shorten(subtitle, 60)}</div>
          <Legend items={legend} />
        </div>
      </div>
    </div>,
    headers,
  )
}

// The site card's example list, on the side of the globe that faces the viewer
const VISITED = '#22c55e'
const WISHLIST = '#a855f7'
const SITE_COLORS: Record<string, string> = Object.fromEntries([
  ...['PT', 'ES', 'FR', 'IT', 'DE', 'CZ', 'AT', 'GB', 'GR', 'HR', 'MA', 'TR', 'EG'].map((c) => [c, VISITED]),
  ...['IS', 'NO', 'FI', 'KE', 'TZ', 'NA', 'ZA', 'JO', 'IN', 'GE'].map((c) => [c, WISHLIST]),
])

export function siteCard() {
  const globe = globeSceneDataUri({ width: W, height: H, cx: 905, cy: 370, r: 370, facing: [18, 30], colors: SITE_COLORS })
  const host = new URL(SITE_URL).host
  return render(
    <div style={{ width: '100%', height: '100%', display: 'flex', position: 'relative', background: '#030712', fontFamily: 'Geist', color: 'white' }}>
      {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
      <img src={globe} width={W} height={H} style={{ position: 'absolute', top: 0, left: 0 }} />
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: W,
          height: H,
          display: 'flex',
          background: 'linear-gradient(90deg, rgba(3,7,18,0.85) 0%, rgba(3,7,18,0.55) 34%, rgba(3,7,18,0) 52%)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: 64,
          top: 56,
          bottom: 52,
          width: 480,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}
      >
        <Brand />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          <div style={{ fontSize: 84, fontWeight: 700, lineHeight: 1, letterSpacing: -3 }}>Build your country list</div>
          <div style={{ fontSize: 29, lineHeight: 1.35, color: 'rgba(255,255,255,0.75)' }}>
            Mark where you’ve been and where you’re going, on a 3D globe.
          </div>
          <Legend items={[{ name: 'Visited', color: VISITED }, { name: 'Want to go', color: WISHLIST }]} />
        </div>
        <div style={{ fontSize: 22, color: 'rgba(255,255,255,0.5)' }}>{host}</div>
      </div>
    </div>,
  )
}
