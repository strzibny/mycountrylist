import type { Metadata } from 'next'

export const SITE_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://mycountrylist.com'
export const SITE_NAME = 'MyCountryList'
export const SITE_TAGLINE = 'Build your country list'
export const SITE_DESCRIPTION =
  "Create and share interactive country lists on a 3D globe. Track countries you've visited, want to visit, or organize them any way you like."

/** Size of the social cards (Open Graph images) */
export const OG_SIZE = { width: 1200, height: 630 }

export interface SeoImage {
  url: string
  width: number
  height: number
  alt: string
}

/**
 * Bump when the social cards' design changes (e.g. the logo). It goes in the cards' URLs, so
 * sites that cache previews by URL (Facebook, LinkedIn, X) fetch the new picture. Bump the
 * "Card design" line in app/opengraph-image.tsx with it: og:image takes its URL from that file.
 */
export const CARD_VERSION = 2

// The site-wide card (app/opengraph-image.tsx); list pages pass their own
const defaultImage: SeoImage = {
  url: `/opengraph-image?v=${CARD_VERSION}`,
  ...OG_SIZE,
  alt: `${SITE_NAME}: build your country list on an interactive 3D globe`,
}

// Metadata merges shallowly: a segment that sets `openGraph` or `twitter` replaces the parent's
// object whole. Every page builds them with pageMetadata() so the shared fields survive.
const sharedOpenGraph = {
  type: 'website',
  siteName: SITE_NAME,
  locale: 'en_US',
} as const

const sharedTwitter = {
  card: 'summary_large_image',
  creator: '@strzibnyj',
} as const

interface PageSeo {
  /** Page title without the site name, which is appended. */
  title?: string
  description: string
  /** Path of the page, for its canonical URL. */
  path: string
  /** Social card; the site's by default */
  image?: SeoImage
}

export function pageMetadata({ title, description, path, image = defaultImage }: PageSeo): Metadata {
  const fullTitle = title ? `${title} - ${SITE_NAME}` : `${SITE_NAME} - ${SITE_TAGLINE}`
  return {
    // Absolute: a string title in a layout would stop the root template from reaching child pages
    title: { absolute: fullTitle },
    description,
    alternates: { canonical: path },
    openGraph: { ...sharedOpenGraph, title: fullTitle, description, url: path, images: [image] },
    twitter: { ...sharedTwitter, title: fullTitle, description, images: [image] },
  }
}

export const noIndex: Metadata = { robots: { index: false, follow: false } }
