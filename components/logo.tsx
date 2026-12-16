import Image from "next/image"
import { cn } from "@/lib/utils"

/** The MyCountryList globe (public/logo.svg, built by scripts/build-logo.mjs). */
export function Logo({ className }: { className?: string }) {
  return <Image src="/logo.svg" alt="" width={32} height={32} unoptimized className={cn("h-8 w-8 shrink-0", className)} />
}
