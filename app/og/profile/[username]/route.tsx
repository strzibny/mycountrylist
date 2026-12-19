import { avatarDataUri, listCard } from '@/lib/og/card'
import { profileCover } from '@/lib/og/profile-cover'
import { getPublicProfile } from '@/lib/profiles'
import { SITE_NAME } from '@/lib/seo'

// GET /og/profile/[username]?v=<version> - a profile's social card (Open Graph image). Not under
// /u/ (the profile's internal address), which robots.txt blocks and card crawlers respect.
// Like list covers, any version gets the profile as it is now.
export async function GET(_request: Request, { params }: { params: Promise<{ username: string }> }) {
  const profile = getPublicProfile((await params).username)
  if (!profile) {
    return listCard({
      title: 'Profile',
      subtitle: SITE_NAME,
      colors: {},
      headers: { 'cache-control': 'public, max-age=300' },
    })
  }
  const { avatarUrl, ...cover } = profileCover(profile)
  return listCard({
    ...cover,
    avatar: { src: await avatarDataUri(avatarUrl), name: profile.full_name },
    headers: { 'cache-control': 'public, max-age=86400, stale-while-revalidate=604800' },
  })
}
