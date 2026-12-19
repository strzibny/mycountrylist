import { randomUUID } from 'node:crypto'
import { NextResponse } from 'next/server'
import { readJson } from '@/lib/api'
import { all, db, get, isUniqueViolation, now } from '@/lib/db'
import { checkRegion, parseGroups, resolveGroup, toList, type ListRow } from '@/lib/lists'
import { uniqueSlug } from '@/lib/profiles'
import { requireUser } from '@/lib/session'
import { parseSlug, slugify } from '@/lib/usernames'

// GET /api/lists - Fetch all user's lists with country counts
export async function GET() {
  try {
    const user = await requireUser()
    if (user instanceof Response) return user

    const lists = all<ListRow>(
      `SELECT l.*,
              (SELECT count(DISTINCT c.country_code) FROM list_countries c WHERE c.list_id = l.id AND c.region_code IS NULL) AS country_count
         FROM country_lists l
        WHERE l.user_id = ?
        ORDER BY l.updated_at DESC`,
      user.id,
    )

    return NextResponse.json({ lists: lists.map(toList) })
  } catch (error) {
    console.error('Error in GET /api/lists:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

interface NewCountry {
  country_code?: string
  region_code?: string | null
  country_name?: string
  notes?: string
  color?: string
  group_id?: string
}

// POST /api/lists - Create new list (optionally with countries)
export async function POST(request: Request) {
  try {
    const user = await requireUser()
    if (user instanceof Response) return user

    const body = await readJson(request)
    if (body instanceof Response) return body
    const { name, description, countries, groups } = body

    if (typeof name !== 'string' || !name.trim()) {
      return NextResponse.json({ error: 'Name is required' }, { status: 400 })
    }

    const parsed = parseGroups(groups)
    if (parsed.error) {
      return NextResponse.json({ error: parsed.error }, { status: 400 })
    }
    const listGroups = parsed.groups

    // The last part of the list's address (/@username/<slug>): as sent, or from the name
    const requestedSlug = body.slug === undefined || body.slug === null ? null : parseSlug(body.slug)
    if (requestedSlug?.error !== undefined) {
      return NextResponse.json({ error: requestedSlug.error }, { status: 400 })
    }
    // Unknown groups and invalid colors fail the whole request rather than being skipped
    for (const c of Array.isArray(countries) ? (countries as NewCountry[]) : []) {
      const error = c && resolveGroup(listGroups, c.group_id, c.color).error
      if (error) {
        return NextResponse.json({ error: `${c.country_code ?? 'Country'}: ${error}` }, { status: 400 })
      }
    }

    const createList = db.transaction(() => {
      const timestamp = now()
      const slug = requestedSlug ? requestedSlug.slug : uniqueSlug(user.id, slugify(name.trim()))
      const list = get<ListRow>(
        `INSERT INTO country_lists (id, user_id, name, slug, description, groups, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         RETURNING *`,
        randomUUID(), user.id, name.trim(), slug, description?.trim() || null,
        JSON.stringify(listGroups), timestamp, timestamp,
      )!

      if (Array.isArray(countries)) {
        const insert = db.prepare(
          `INSERT OR IGNORE INTO list_countries (id, list_id, country_code, region_code, country_name, notes, color, group_id, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        const valid = (countries as NewCountry[]).filter((c) => c?.country_code && c?.country_name)
        // Countries first, then regions; a region is only kept if its country is in the same group.
        // A country can be in several groups, once in each (INSERT OR IGNORE drops repeats).
        const countryRows = new Set<string>()
        for (const c of [...valid.filter((c) => !c.region_code), ...valid.filter((c) => c.region_code)]) {
          const region = checkRegion(c.country_code!, c.region_code)
          if (region.error) continue
          const groupKey = `${c.country_code}@${c.group_id || ''}`
          if (region.regionCode) {
            if (!countryRows.has(groupKey)) continue
          } else {
            countryRows.add(groupKey)
          }
          const group = resolveGroup(listGroups, c.group_id, c.color)
          insert.run(
            randomUUID(), list.id as string, c.country_code!, region.regionCode, region.regionName ?? c.country_name!,
            c.notes || null, group.color, group.groupId, timestamp, timestamp,
          )
        }
      }
      return list
    })

    try {
      return NextResponse.json({ list: toList(createList()) }, { status: 201 })
    } catch (error) {
      if (isUniqueViolation(error)) {
        return NextResponse.json({ error: 'Another of your lists already uses that slug' }, { status: 409 })
      }
      console.error('Error creating list:', error)
      return NextResponse.json({ error: 'Failed to create list' }, { status: 500 })
    }
  } catch (error) {
    console.error('Error in POST /api/lists:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
