"use client"

import { useState } from "react"
import Link from "next/link"
import { Globe, Info, List, LogOut, Plus } from "lucide-react"
import { AboutDialog } from "@/components/about-dialog"
import { MobileNavItems, MobileNavMenu } from "@/components/mobile-nav-menu"
import { AccountMenuItems } from "@/components/account-menu-items"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useAuth } from "@/hooks/use-auth"

const getInitials = (name: string | null | undefined) => {
  if (!name) return "U"
  return name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)
}

/**
 * Dark header of the directory and API docs pages: logo, About, Public lists, account.
 * `sticky` keeps it pinned to the top while the page scrolls.
 */
export function SiteHeader({ sticky = false }: { sticky?: boolean }) {
  const { user, profile, signOut } = useAuth()
  const [showAboutDialog, setShowAboutDialog] = useState(false)

  return (
    <>
      <header className={sticky ? "sticky top-0 z-40 border-b border-white/10 bg-gray-900/95 backdrop-blur" : undefined}>
        <div className="flex h-16 items-center justify-between gap-2 px-4 md:px-6">
          <div className="pt-2 min-w-0">
            <Link href="/" className="flex items-center gap-2">
              <div className="h-8 w-8 shrink-0 rounded-lg bg-blue-600 flex items-center justify-center">
                <Globe className="h-4 w-4 text-white" />
              </div>
              <span className="text-lg md:text-xl font-semibold text-white truncate">
                MyCountryList
              </span>
            </Link>
            <a
              href="https://x.com/strzibnyj"
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-white/60 hover:text-white/80 transition-colors"
            >
              by Josef
            </a>
          </div>
          <div className="flex shrink-0 items-center gap-2 md:gap-4">
            <Button
              variant="outline"
              className="hidden md:inline-flex bg-white/10 border-transparent text-white hover:bg-gray-700 hover:text-white"
              onClick={() => setShowAboutDialog(true)}
            >
              <Info className="h-4 w-4 mr-1" />
              About
            </Button>
            <Link href="/directory" className="hidden md:block">
              <Button variant="outline" className="bg-white/10 border-transparent text-white hover:bg-gray-700 hover:text-white">
                <List className="h-4 w-4 mr-1" />
                Public lists
              </Button>
            </Link>
            {!user && (
              <MobileNavMenu onAbout={() => setShowAboutDialog(true)}>
                <DropdownMenuItem asChild className="cursor-pointer">
                  <Link href="/">
                    <Plus className="mr-2 h-4 w-4" />
                    Make your own
                  </Link>
                </DropdownMenuItem>
              </MobileNavMenu>
            )}
            {user ? (
              <>
                <Link href="/lists" aria-label="My lists">
                  <Button variant="outline" className="max-md:size-9 max-md:px-0 bg-white/10 border-transparent text-white hover:bg-gray-700 hover:text-white">
                    <Globe className="h-4 w-4 md:mr-1" />
                    <span className="hidden md:inline">My lists</span>
                  </Button>
                </Link>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" className="relative h-9 w-9 rounded-full">
                      <Avatar className="h-9 w-9">
                        <AvatarImage src={profile?.avatar_url || undefined} alt={profile?.full_name || 'User'} />
                        <AvatarFallback className="bg-white/20 text-white">
                          {getInitials(profile?.full_name)}
                        </AvatarFallback>
                      </Avatar>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent className="w-56" align="end" forceMount>
                    <DropdownMenuLabel className="font-normal">
                      <div className="flex flex-col space-y-1">
                        <p className="text-sm font-medium leading-none">{profile?.full_name || 'User'}</p>
                        <p className="text-xs leading-none text-muted-foreground">{profile?.email}</p>
                      </div>
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <MobileNavItems onAbout={() => setShowAboutDialog(true)} />
                    <AccountMenuItems />
                    <DropdownMenuItem
                      className="cursor-pointer text-red-400 focus:text-red-400"
                      onClick={() => signOut()}
                    >
                      <LogOut className="mr-2 h-4 w-4" />
                      Log out
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            ) : (
              <Link href="/" className="hidden md:block">
                <Button variant="outline" className="bg-white/10 border-transparent text-white hover:bg-gray-700 hover:text-white">
                  Make your own
                </Button>
              </Link>
            )}
          </div>
        </div>
      </header>
      <AboutDialog open={showAboutDialog} onOpenChange={setShowAboutDialog} />
    </>
  )
}
