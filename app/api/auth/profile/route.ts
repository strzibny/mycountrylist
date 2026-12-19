import { headers } from 'next/headers'
import { NextRequest, NextResponse } from 'next/server'
import { confirmsDeletion } from '@/lib/account'
import { deleteAccount } from '@/lib/account-data'
import { readJson } from '@/lib/api'
import { auth } from '@/lib/auth'
import { db, get, now } from '@/lib/db'
import { setUsername } from '@/lib/profiles'
import { parseUsername } from '@/lib/usernames'
import { getCurrentUser } from '@/lib/session'

const PROFILE_COLUMNS = 'id, email, username, full_name, avatar_url, created_at, updated_at'

// GET /api/auth/profile - the signed-in user's profile
export async function GET() {
  const user = await getCurrentUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const profile = get(`SELECT ${PROFILE_COLUMNS} FROM profiles WHERE id = ?`, user.id)
  if (!profile) {
    return NextResponse.json({ error: 'Profile not found' }, { status: 404 })
  }

  return NextResponse.json({ profile })
}

// PATCH /api/auth/profile - update name / avatar / username (null or "" removes the username)
export async function PATCH(request: NextRequest) {
  const user = await getCurrentUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await readJson(request)
  if (body instanceof Response) return body
  const { full_name, avatar_url } = body

  let username: string | null | undefined
  if (body.username === null || body.username === '') username = null
  else if (body.username !== undefined) {
    const parsed = parseUsername(body.username)
    if (parsed.error !== undefined) return NextResponse.json({ error: parsed.error }, { status: 400 })
    username = parsed.username
  }

  try {
    // The username (and the slugs it brings) and the other fields change together, or not at all
    const update = db.transaction(() => {
      if (username !== undefined) {
        const { error } = setUsername(user.id, username)
        if (error) return { error }
      }
      const profile = get(
        `UPDATE profiles
            SET full_name  = CASE WHEN ? THEN ? ELSE full_name END,
                avatar_url = CASE WHEN ? THEN ? ELSE avatar_url END,
                updated_at = ?
          WHERE id = ?
          RETURNING ${PROFILE_COLUMNS}`,
        full_name !== undefined ? 1 : 0, String(full_name ?? ''),
        avatar_url !== undefined ? 1 : 0, avatar_url ?? null,
        now(), user.id,
      )
      return { profile }
    })
    const result = update()
    if (result.error) return NextResponse.json({ error: result.error }, { status: 409 })
    return NextResponse.json({ profile: result.profile })
  } catch (error) {
    console.error('Error updating profile:', error)
    return NextResponse.json({ error: 'Failed to update profile' }, { status: 500 })
  }
}

// DELETE /api/auth/profile - delete the signed-in user's account and everything in it.
// Body: { "confirm": "<the account's email>" }. Session only: getCurrentUser() reads the
// session cookie, never an API key, so a leaked key can't delete the account.
export async function DELETE(request: Request) {
  const user = await getCurrentUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await readJson(request)
  if (body instanceof Response) return body
  if (!confirmsDeletion(user.email, body.confirm)) {
    return NextResponse.json({ error: 'Type your email address to confirm' }, { status: 400 })
  }

  try {
    // Sign out first: ends the session and gives us the headers that clear its cookies
    const signOut = await auth.api.signOut({ headers: await headers(), asResponse: true })
    deleteAccount(user.id)
    const response = NextResponse.json({ deleted: true })
    for (const cookie of signOut.headers.getSetCookie()) response.headers.append('set-cookie', cookie)
    return response
  } catch (error) {
    console.error('Error deleting account:', error)
    return NextResponse.json({ error: 'Failed to delete account' }, { status: 500 })
  }
}
