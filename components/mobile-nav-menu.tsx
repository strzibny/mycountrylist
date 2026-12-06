"use client"

import type { ReactNode } from "react"
import Link from "next/link"
import { Info, List, Menu } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

/** About and Public lists, which have their own header buttons from `md` up. */
function NavItems({ onAbout, className }: { onAbout: () => void; className?: string }) {
  return (
    <>
      <DropdownMenuItem className={`cursor-pointer ${className ?? ""}`} onClick={onAbout}>
        <Info className="mr-2 h-4 w-4" />
        About
      </DropdownMenuItem>
      <DropdownMenuItem asChild className={`cursor-pointer ${className ?? ""}`}>
        <Link href="/directory">
          <List className="mr-2 h-4 w-4" />
          Public lists
        </Link>
      </DropdownMenuItem>
    </>
  )
}

/**
 * For the signed-in account menu: About and Public lists on phones only (from `md` up
 * they are header buttons), followed by a separator.
 */
export function MobileNavItems({ onAbout }: { onAbout: () => void }) {
  return (
    <>
      <NavItems onAbout={onAbout} className="md:hidden" />
      <DropdownMenuSeparator className="md:hidden" />
    </>
  )
}

/**
 * Phone-only menu (hidden from `md` up) for signed-out visitors: About, Public lists,
 * plus the header's own actions passed as children (sign in, get started), so the
 * narrow header holds a single menu button. Signed in, these go in the account menu
 * instead (MobileNavItems).
 */
export function MobileNavMenu({ onAbout, children }: { onAbout: () => void; children?: ReactNode }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          className="md:hidden bg-white/10 border-transparent text-white hover:bg-gray-700 hover:text-white"
          aria-label="Menu"
        >
          <Menu className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-48" align="end">
        <NavItems onAbout={onAbout} />
        {children && <DropdownMenuSeparator />}
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
