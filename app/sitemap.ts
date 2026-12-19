import { MetadataRoute } from 'next'
import { all } from '@/lib/db'
import { listPath, profilePath } from '@/lib/usernames'

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://mycountrylist.com'

// Render on request so it always reflects the current lists (no DB at build time).
export const dynamic = 'force-dynamic'

export default function sitemap(): MetadataRoute.Sitemap {
  const entries: MetadataRoute.Sitemap = [
    {
      url: BASE_URL,
      changeFrequency: 'weekly',
      priority: 1,
    },
    {
      url: `${BASE_URL}/directory`,
      changeFrequency: 'daily',
      priority: 0.8,
    },
    {
      url: `${BASE_URL}/docs/api`,
      changeFrequency: 'monthly',
      priority: 0.5,
    },
  ]

  // Add all public + discoverable lists
  try {
    const lists = all<{ id: string; slug: string | null; owner_username: string | null; updated_at: string }>(
      `SELECT l.id, l.slug, p.username AS owner_username, l.updated_at FROM country_lists l
         JOIN profiles p ON p.id = l.user_id
        WHERE l.is_public = 1 AND l.is_discoverable = 1 AND p.suspended_at IS NULL
        ORDER BY l.updated_at DESC
        LIMIT 1000`,
    )

    for (const list of lists) {
      entries.push({
        url: `${BASE_URL}${listPath(list)}`,
        lastModified: list.updated_at,
        changeFrequency: 'weekly',
        priority: 0.6,
      })
    }

    // Profiles with at least one list in the directory (the others are noindex)
    const profiles = all<{ username: string; updated_at: string }>(
      `SELECT p.username, max(l.updated_at) AS updated_at FROM profiles p
         JOIN country_lists l ON l.user_id = p.id AND l.is_public = 1 AND l.is_discoverable = 1
        WHERE p.username IS NOT NULL AND p.suspended_at IS NULL
        GROUP BY p.id
        ORDER BY updated_at DESC
        LIMIT 1000`,
    )
    for (const profile of profiles) {
      entries.push({
        url: `${BASE_URL}${profilePath(profile.username)}`,
        lastModified: profile.updated_at,
        changeFrequency: 'weekly',
        priority: 0.5,
      })
    }
  } catch (error) {
    console.error('Error generating sitemap:', error)
  }

  return entries
}
