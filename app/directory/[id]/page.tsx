import { notFound } from 'next/navigation'
import { getPublicList } from '@/lib/lists'
import { PublicListView } from './public-list-view'

// The list is loaded here, on the server (as the layout does for its metadata), and
// arrives with the page: no "Loading..." screen before the globe.
export default async function PublicListPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const list = getPublicList(id)
  // Missing, private, or its owner suspended: a real 404 (see not-found.tsx)
  if (!list) notFound()
  return <PublicListView list={list} />
}
