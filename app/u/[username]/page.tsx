import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { Globe } from 'lucide-react'
import { ListTile } from '@/components/directory/list-tile'
import { EditProfileButton } from '@/components/profile/edit-profile-button'
import { SiteHeader } from '@/components/site-header'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { getPublicProfile, profileLists } from '@/lib/profiles'
import { profileCover, profileCoverPath } from '@/lib/og/profile-cover'
import { noIndex, OG_SIZE, pageMetadata, SITE_NAME } from '@/lib/seo'
import { getCurrentUser } from '@/lib/session'
import { listPath, profilePath } from '@/lib/usernames'

// A user's profile at /@username (proxy.ts rewrites it to /u/username): their discoverable
// lists. The owner also sees their link-only lists, marked as such; nobody else does.
type Props = { params: Promise<{ username: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const profile = getPublicProfile((await params).username)
  if (!profile) return { title: { absolute: 'Profile not found - MyCountryList' }, alternates: null, ...noIndex }
  const count = profileLists(profile.id).length
  return {
    ...pageMetadata({
      title: `${profile.full_name} (@${profile.username})`,
      description: `${count} country ${count === 1 ? 'list' : 'lists'} by ${profile.full_name}, on an interactive 3D globe.`,
      path: profilePath(profile.username),
      image: {
        url: profileCoverPath(profile.username, profileCover(profile)),
        ...OG_SIZE,
        alt: `${profile.full_name} on ${SITE_NAME}: their country lists on a map`,
      },
    }),
    // Nothing to show yet: keep it out of search results
    ...(count === 0 ? noIndex : {}),
  }
}

const initials = (name: string) => name.split(/\s+/).map((part) => part[0]).join('').toUpperCase().slice(0, 2)

export default async function ProfilePage({ params }: Props) {
  const { username } = await params
  const profile = getPublicProfile(username)
  if (!profile) notFound()
  if (username !== profile.username) redirect(profilePath(profile.username))

  const isOwner = (await getCurrentUser())?.id === profile.id
  const lists = profileLists(profile.id, isOwner)
  const joined = new Date(profile.created_at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })

  return (
    <div className="min-h-screen bg-gray-900">
      <SiteHeader />

      <div className="max-w-5xl mx-auto px-6 py-12">
        <div className="flex flex-col items-center text-center mb-10">
          <Avatar className="h-20 w-20 mb-4">
            {profile.avatar_url && <AvatarImage src={profile.avatar_url} alt="" />}
            <AvatarFallback className="bg-blue-600 text-2xl text-white">{initials(profile.full_name)}</AvatarFallback>
          </Avatar>
          <h1 className="text-3xl font-bold text-white">{profile.full_name}</h1>
          <p className="text-white/60 mt-1">@{profile.username}</p>
          <p className="text-sm text-white/40 mt-2">Joined {joined}</p>
          {isOwner && (
            <div className="mt-5">
              <EditProfileButton />
            </div>
          )}
        </div>

        {lists.length === 0 ? (
          <div className="text-center py-12">
            <Globe className="h-12 w-12 text-white/20 mx-auto mb-4" />
            <h2 className="text-lg font-medium text-white mb-2">No public lists yet</h2>
            {isOwner && (
              <p className="text-white/60 max-w-sm mx-auto">
                Lists you make public and discoverable show up here. Open a list and choose Share.
              </p>
            )}
          </div>
        ) : (
          <>
            <h2 className="text-sm font-medium uppercase tracking-wide text-white/40 mb-4">Lists</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {lists.map((list) => (
                <ListTile
                  key={list.id}
                  href={listPath({ ...list, owner_username: profile.username })}
                  name={list.name}
                  description={list.description}
                  countryCount={list.country_count}
                >
                  {!list.is_discoverable && <span className="text-amber-300/80">Only people with the link</span>}
                </ListTile>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
