"use client"

import type { ComponentProps, ReactNode } from "react"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

/**
 * Hover label for a button that shows only an icon. `child` must be one element that
 * takes a ref (a Button, or a Radix trigger with `asChild`).
 * `narrowOnly`: the button shows its text from `md` up, so label it only below that.
 */
export function IconTooltip({
  label,
  side = "bottom",
  narrowOnly = false,
  children,
}: {
  label: ReactNode
  side?: ComponentProps<typeof TooltipContent>["side"]
  narrowOnly?: boolean
  children: ReactNode
}) {
  return (
    <Tooltip delayDuration={300}>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side={side} sideOffset={6} className={cn(narrowOnly && "md:hidden")}>
        {label}
      </TooltipContent>
    </Tooltip>
  )
}
