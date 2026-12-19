import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { PublicListView } from '@/app/directory/[id]/public-list-view'
import { listMetadata } from '@/lib/list-metadata'
import { getPublicListBySlug } from '@/lib/lists'
import { listPath } from '@/lib/usernames'

// A public list at /@username/<slug> (proxy.ts rewrites it to /u/username/slug)
type Props = { params: Promise<{ username: string; slug: string }> }

const load = async ({ params }: Props) => {
  const { username, slug } = await params
  return getPublicListBySlug(username, slug)
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  return listMetadata(await load(props))
}

export default async function ProfileListPage(props: Props) {
  const list = await load(props)
  if (!list) notFound()
  // One spelling per list: /@Josef/Trip leads to /@josef/trip
  const { username, slug } = await props.params
  if (`/@${username}/${slug}` !== listPath(list)) redirect(listPath(list))
  return <PublicListView list={list} />
}
