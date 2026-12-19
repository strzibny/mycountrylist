"use client"

import Link from "next/link"
import { Code, KeyRound, Settings, Shield, UserRound } from "lucide-react"
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu"
import { useOpenSettings } from "@/components/settings/settings-provider"
import { useAuth } from "@/hooks/use-auth"
import { isAdmin } from "@/lib/admin"
import { profilePath } from "@/lib/usernames"

/** Links shared by every page's account menu, placed above "Log out". */
export function AccountMenuItems() {
  const openSettings = useOpenSettings()
  const { user, profile } = useAuth()
  return (
    <>
      {/* Your profile, or (without a username yet) Settings, where you pick one */}
      {profile?.username ? (
        <DropdownMenuItem asChild className="cursor-pointer">
          <Link href={profilePath(profile.username)}>
            <UserRound className="mr-2 h-4 w-4" />
            Your profile
          </Link>
        </DropdownMenuItem>
      ) : (
        <DropdownMenuItem className="cursor-pointer" onSelect={() => openSettings("profile")}>
          <UserRound className="mr-2 h-4 w-4" />
          Choose a username
        </DropdownMenuItem>
      )}
      <DropdownMenuItem className="cursor-pointer" onSelect={() => openSettings("profile")}>
        <Settings className="mr-2 h-4 w-4" />
        Settings
      </DropdownMenuItem>
      <DropdownMenuItem className="cursor-pointer" onSelect={() => openSettings("api-keys")}>
        <KeyRound className="mr-2 h-4 w-4" />
        API keys
      </DropdownMenuItem>
      <DropdownMenuItem asChild className="cursor-pointer">
        <Link href="/docs/api">
          <Code className="mr-2 h-4 w-4" />
          API docs
        </Link>
      </DropdownMenuItem>
      {isAdmin(user) && (
        <DropdownMenuItem asChild className="cursor-pointer">
          <Link href="/admin">
            <Shield className="mr-2 h-4 w-4" />
            Admin
          </Link>
        </DropdownMenuItem>
      )}
      <DropdownMenuSeparator />
    </>
  )
}
