"use client"

import Link from "next/link"
import { Code, KeyRound, Share2 } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { useOpenSettings } from "@/components/settings/settings-provider"
import { Logo } from "@/components/logo"

export function AboutDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const openSettings = useOpenSettings()
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[85vh] supports-[height:100dvh]:max-h-[85dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Logo />
            MyCountryList
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 text-sm text-foreground/80">
          <p>
            Build your personal country lists on an interactive 3D globe. It&apos;s free.
          </p>
          <div className="space-y-2">
            <p><strong className="text-foreground">Features:</strong></p>
            <ul className="list-disc list-inside space-y-1 ml-2">
              <li>Click countries on the globe to add them to your list</li>
              <li>Use &quot;Add country&quot; search to find any country, including small ones like Vatican City</li>
              <li>Create custom groups with different colors to organize countries</li>
              <li>Add personal notes to each country</li>
              <li>Save multiple lists and share them with friends</li>
              <li>Manage your lists from scripts and other apps with the API</li>
            </ul>
          </div>
          <div className="space-y-2">
            <p><strong className="text-foreground">Ideas for lists:</strong></p>
            <ul className="list-disc list-inside space-y-1 ml-2">
              <li>Countries you&apos;ve visited</li>
              <li>Travel bucket list destinations</li>
              <li>Places you&apos;ve lived or worked</li>
              <li>Countries with friends or family</li>
            </ul>
          </div>
          <div className="space-y-2">
            <p><strong className="text-foreground">Sharing:</strong></p>
            <p>
              Lists are private until you share them. Open a list from My lists and tap the
              {' '}<Share2 className="inline h-3.5 w-3.5 align-[-2px]" aria-label="share" /> share button:
            </p>
            <ul className="list-disc list-inside space-y-1 ml-2">
              <li><strong className="text-foreground">Public</strong>: anyone with the link can view the list (but not edit it). Turn it off and the link stops working.</li>
              <li><strong className="text-foreground">Discoverable</strong>: the list also appears in{' '}
                <Link href="/directory" className="text-blue-400 hover:text-blue-300 font-medium" onClick={() => onOpenChange(false)}>Public lists</Link>
                {' '}for anyone to browse.
              </li>
              <li>Copy the link, or share it straight from your phone. In chats and social posts it shows a preview of your map.</li>
            </ul>
          </div>
          <div className="space-y-2">
            <p><strong className="text-foreground">API:</strong></p>
            <p>
              Create, update and share your lists over HTTP with an API key, for example to sync
              a travel log or build your own map.
            </p>
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              <Link href="/docs/api" className="inline-flex items-center gap-1 text-blue-400 hover:text-blue-300 font-medium">
                <Code className="h-4 w-4" />
                API docs
              </Link>
              <button
                type="button"
                onClick={() => {
                  onOpenChange(false)
                  openSettings("api-keys")
                }}
                className="inline-flex items-center gap-1 text-blue-400 hover:text-blue-300 font-medium"
              >
                <KeyRound className="h-4 w-4" />
                Manage API keys
              </button>
            </div>
          </div>
          <div className="pt-2 border-t border-border">
            <a
              href="https://x.com/strzibnyj"
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-400 hover:text-blue-300 font-medium"
            >
              Made by Josef
            </a>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
