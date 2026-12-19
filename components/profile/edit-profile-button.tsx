"use client"

import { Pencil } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useOpenSettings } from "@/components/settings/settings-provider"

/** On your own profile: opens Settings, where the name and username are edited. */
export function EditProfileButton() {
  const openSettings = useOpenSettings()
  return (
    <Button
      variant="outline"
      className="bg-white/10 border-transparent text-white hover:bg-gray-700 hover:text-white"
      onClick={() => openSettings("profile")}
    >
      <Pencil className="h-4 w-4 mr-1" />
      Edit profile
    </Button>
  )
}
