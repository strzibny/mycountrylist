import { connection } from 'next/server'
import { PublicListBrowser } from '@/components/directory/public-list-browser'
import { SiteHeader } from '@/components/site-header'
import { searchPublicLists } from '@/lib/lists'

// Rendered with its lists on the server: they're in the HTML (for visitors and search
// engines alike), so nothing loads or blinks on arrival. Searching happens in the browser.
export default async function PublicIndexPage() {
  // better-sqlite3 is synchronous: without this the query would run once at build time
  // and the page would be a static snapshot. With it, each request gets the current lists.
  await connection()
  const lists = searchPublicLists()

  return (
    <div className="min-h-screen bg-gray-900">
      <SiteHeader />

      <div className="max-w-5xl mx-auto px-6 py-12">
        <div className="text-center mb-10">
          <h1 className="text-3xl font-bold text-white mb-3">Explore country lists</h1>
          <p className="text-white/60 max-w-lg mx-auto">
            Browse country lists shared by the community. Click any list to view it on the interactive globe.
          </p>
        </div>

        <PublicListBrowser initialLists={lists} />
      </div>
    </div>
  )
}
