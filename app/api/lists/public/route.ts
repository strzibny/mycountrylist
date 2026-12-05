import { NextResponse } from 'next/server'
import { searchPublicLists } from '@/lib/lists'

// GET /api/lists/public?q= - The public directory: public & discoverable lists
export async function GET(request: Request) {
  try {
    const q = new URL(request.url).searchParams.get('q') ?? ''
    return NextResponse.json({ lists: searchPublicLists(q) }, {
      headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' },
    })
  } catch (error) {
    console.error('Error in GET /api/lists/public:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
