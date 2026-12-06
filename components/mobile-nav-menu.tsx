"use client"

import type { ReactNode } from "react"
import Link from "next/link"
import { Info, List, Menu } from "lucide-react"
import { Button } from "@/components/ui/button"
import { IconTooltip } from "@/components/ui/icon-tooltip"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

/**
 * Phone-only menu (hidden from `md` up) holding the header links that don't fit in a
 * narrow header: About, Public lists, plus any extra items passed as children.
 */
export function MobileNavMenu({ onAbout, children }: { onAbout: () => void; children?: ReactNode }) {
  return (
    <DropdownMenu>
      <IconTooltip label="Menu">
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
      </IconTooltip>
      <DropdownMenuContent className="w-48" align="end">
        <DropdownMenuItem className="cursor-pointer" onClick={onAbout}>
          <Info className="mr-2 h-4 w-4" />
          About
        </DropdownMenuItem>
        <DropdownMenuItem asChild className="cursor-pointer">
          <Link href="/directory">
            <List className="mr-2 h-4 w-4" />
            Public lists
          </Link>
        </DropdownMenuItem>
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
