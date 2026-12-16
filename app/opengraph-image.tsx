import { OG_SIZE, siteCard } from '@/lib/og/card'
import { SITE_NAME } from '@/lib/seo'

// Card design v2. Next puts a hash of this file in the og:image URL, so bump this with
// CARD_VERSION (lib/seo.ts) when the card's design changes, to refresh cached previews.
export const alt = `${SITE_NAME}: build your country list on an interactive 3D globe`
export const size = OG_SIZE
export const contentType = 'image/png'

export default function Image() {
  return siteCard()
}
