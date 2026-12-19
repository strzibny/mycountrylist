import type { Metadata } from 'next'
import { listMetadata } from '@/lib/list-metadata'
import { getPublicList } from '@/lib/lists'

type Props = { params: Promise<{ id: string }>; children: React.ReactNode }

export async function generateMetadata({ params }: Omit<Props, 'children'>): Promise<Metadata> {
  const { id } = await params
  return listMetadata(getPublicList(id))
}

export default function ListLayout({ children }: Props) {
  return children
}
