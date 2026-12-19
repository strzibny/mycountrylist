"use client"

import { useEffect, useState } from "react"
import { Check, Copy, Loader2, Pencil, Share2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useOpenSettings } from "@/components/settings/settings-provider"
import { useAuth } from "@/hooks/use-auth"
import { useToast } from "@/hooks/use-toast"
import { listPath, parseSlug, SLUG_MAX } from "@/lib/usernames"

/** Absolute URL of a list's public page: /@username/slug when it has both, else /directory/<id>. */
export const publicListUrl = (list: { id: string; slug?: string | null; owner_username?: string | null }) =>
  `${typeof window !== "undefined" ? window.location.origin : ""}${listPath(list)}`

/**
 * Copies text. The Clipboard API exists only on secure origins (https, localhost), so a
 * phone opening the dev server by LAN IP falls back to selecting a hidden textarea.
 */
async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // fall through to the legacy path
  }
  const el = document.createElement("textarea")
  el.value = text
  el.setAttribute("readonly", "")
  el.style.position = "fixed"
  el.style.opacity = "0"
  document.body.appendChild(el)
  el.select()
  try {
    return document.execCommand("copy")
  } catch {
    return false
  } finally {
    el.remove()
  }
}

/**
 * The list's public link, written out in full, with Copy (and the system share sheet
 * where the browser has one, i.e. phones). Greyed out while the list is private.
 * With a username it's /@username/<slug>, and the slug can be edited here; without one,
 * a hint offers to pick a username.
 */
export function ShareLink({ listId, listName, isPublic, slug = null, onSlugChange }: {
  listId: string
  listName: string
  isPublic: boolean
  slug?: string | null
  onSlugChange?: (slug: string) => void
}) {
  const { toast } = useToast()
  const { profile } = useAuth()
  const openSettings = useOpenSettings()
  const username = profile?.username ?? null
  const list = { id: listId, slug, owner_username: username }
  const [origin, setOrigin] = useState("")
  const url = `${origin}${listPath(list)}`
  const [copied, setCopied] = useState(false)
  const [canShare, setCanShare] = useState(false)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState("")
  const [saving, setSaving] = useState(false)

  // window is only known in the browser; set after mount so server and client markup match
  useEffect(() => {
    setOrigin(window.location.origin) // eslint-disable-line react-hooks/set-state-in-effect
    setCanShare(typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches)
  }, [])

  useEffect(() => {
    if (!copied) return
    const t = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(t)
  }, [copied])

  const handleCopy = async () => {
    if (await copyText(url)) {
      setCopied(true)
      toast({ title: "Link copied" })
    } else {
      toast({ title: "Couldn't copy", description: "Select the link and copy it manually", variant: "destructive" })
    }
  }

  const handleShare = async () => {
    try {
      await navigator.share({ title: listName, url })
    } catch {
      // user dismissed the share sheet
    }
  }

  const draftCheck = parseSlug(draft)
  const handleSaveSlug = async (e: React.FormEvent) => {
    e.preventDefault()
    if (draftCheck.error !== undefined) return
    setSaving(true)
    try {
      const response = await fetch(`/api/lists/${listId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: draftCheck.slug }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || "Failed to change the link")
      onSlugChange?.(data.list.slug)
      setEditing(false)
      toast({ title: "Link changed", description: isPublic ? "The old link no longer works" : undefined })
    } catch (error) {
      toast({ title: "Couldn't change the link", description: error instanceof Error ? error.message : undefined, variant: "destructive" })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className={`rounded-md border border-border bg-muted/50 p-3 ${isPublic ? "" : "opacity-60"}`}>
      <p className="text-xs text-muted-foreground mb-1.5">
        {isPublic ? "Public link" : "Turn on Public so others can open this link"}
      </p>
      {editing ? (
        <form onSubmit={handleSaveSlug} className="space-y-2">
          <label htmlFor={`slug-${listId}`} className="block font-mono text-xs text-muted-foreground break-all">
            {origin}/@{username}/
          </label>
          <Input
            id={`slug-${listId}`}
            value={draft}
            maxLength={SLUG_MAX}
            autoFocus
            onChange={(e) => setDraft(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))}
            className="h-8 font-mono text-xs"
            aria-invalid={draft !== "" && draftCheck.error !== undefined}
          />
          {draft !== "" && draftCheck.error !== undefined && (
            <p className="text-xs text-destructive">{draftCheck.error}</p>
          )}
          <div className="flex gap-2">
            <Button type="submit" size="sm" className="flex-1" disabled={saving || draftCheck.error !== undefined}>
              {saving && <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />}
              Save link
            </Button>
            <Button type="button" variant="outline" size="sm" className="flex-1" onClick={() => setEditing(false)}>
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <>
          <div className="flex items-start gap-1">
            <p
              className="flex-1 font-mono text-xs text-foreground bg-card border border-border rounded px-2 py-1.5 break-all select-all"
              aria-label="Public link"
            >
              {url}
            </p>
            {username && slug && (
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 shrink-0"
                aria-label="Edit link"
                title="Edit link"
                onClick={() => { setDraft(slug); setEditing(true) }}
              >
                <Pencil className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
          <div className="flex gap-2 mt-2">
            <Button variant="outline" size="sm" className="flex-1" disabled={!isPublic} onClick={handleCopy}>
              {copied ? <Check className="h-3.5 w-3.5 mr-1.5 text-green-400" /> : <Copy className="h-3.5 w-3.5 mr-1.5" />}
              {copied ? "Copied" : "Copy link"}
            </Button>
            {canShare && (
              <Button variant="outline" size="sm" className="flex-1" disabled={!isPublic} onClick={handleShare}>
                <Share2 className="h-3.5 w-3.5 mr-1.5" />
                Share…
              </Button>
            )}
          </div>
          {profile && !username && (
            <p className="text-xs text-muted-foreground mt-2">
              Want a link like <span className="font-mono">/@you/{slug || "my-list"}</span>?{" "}
              <button type="button" className="underline hover:text-foreground" onClick={() => openSettings("profile")}>
                Choose a username
              </button>
            </p>
          )}
        </>
      )}
    </div>
  )
}
