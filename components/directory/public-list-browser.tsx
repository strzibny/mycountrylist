"use client"

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Loader2, MapPin, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { DirectoryList } from '@/lib/lists'

const SEARCH_DELAY_MS = 300

/**
 * Search and results of the public directory. Starts with the lists the server rendered,
 * so nothing loads (or blinks) on arrival; searching keeps the current results on screen
 * until the new ones arrive, and answers to outdated searches are dropped.
 */
export function PublicListBrowser({ initialLists }: { initialLists: DirectoryList[] }) {
  const [lists, setLists] = useState(initialLists)
  const [query, setQuery] = useState('')
  const [isSearching, setIsSearching] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const latestSearch = useRef(0) // only the newest search may update the results

  useEffect(() => () => clearTimeout(timer.current), [])

  const search = (value: string) => {
    setQuery(value)
    clearTimeout(timer.current)
    const id = ++latestSearch.current
    const q = value.trim()
    if (!q) {
      // Back to the full directory, as rendered
      setLists(initialLists)
      setIsSearching(false)
      return
    }
    setIsSearching(true)
    timer.current = setTimeout(async () => {
      try {
        const response = await fetch(`/api/lists/public?q=${encodeURIComponent(q)}`)
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        const data = await response.json()
        if (id === latestSearch.current) setLists(data.lists)
      } catch (error) {
        console.error('Error searching public lists:', error)
      } finally {
        if (id === latestSearch.current) setIsSearching(false)
      }
    }, SEARCH_DELAY_MS)
  }

  const hasQuery = query.trim() !== ''

  return (
    <>
      <div className="relative max-w-md mx-auto mb-10">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-white/40" />
        <Input
          placeholder="Search lists..."
          aria-label="Search lists"
          value={query}
          onChange={(e) => search(e.target.value)}
          className="pl-10 pr-10 bg-white/10 border-white/20 text-white placeholder:text-white/40 focus-visible:ring-blue-500"
        />
        {isSearching && (
          <Loader2
            className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-white/40"
            aria-label="Searching"
          />
        )}
      </div>

      {lists.length === 0 ? (
        isSearching ? null : (
          <div className="text-center py-16">
            <MapPin className="h-12 w-12 text-white/20 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-white mb-2">
              {hasQuery ? 'No lists found' : 'No public lists yet'}
            </h3>
            <p className="text-white/60 mb-6">
              {hasQuery ? 'Try a different search term' : 'Be the first to share a country list with the community'}
            </p>
            {!hasQuery && (
              <Link href="/">
                <Button>Create a list</Button>
              </Link>
            )}
          </div>
        )
      ) : (
        <div
          className={`grid gap-4 sm:grid-cols-2 lg:grid-cols-3 transition-opacity ${isSearching ? 'opacity-60' : ''}`}
          aria-busy={isSearching}
        >
          {lists.map((list) => (
            <Link
              key={list.id}
              href={`/directory/${list.id}`}
              className="block rounded-lg border border-white/10 bg-white/5 p-5 hover:bg-white/10 transition-colors"
            >
              <h3 className="font-semibold text-white truncate">{list.name}</h3>
              {list.description && (
                <p className="text-sm text-white/60 mt-1 line-clamp-2">{list.description}</p>
              )}
              <div className="flex items-center gap-3 mt-3 text-xs text-white/40">
                <span>{list.country_count} {list.country_count === 1 ? 'country' : 'countries'}</span>
                <span>by {list.owner_name}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </>
  )
}
