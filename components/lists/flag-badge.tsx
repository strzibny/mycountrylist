import { cn } from '@/lib/utils'

/** The flag emoji of a two-letter country code (regional indicator letters), or '' */
export function getFlagEmoji(countryCode: string): string {
  if (!countryCode || countryCode.length !== 2) return ''
  return String.fromCodePoint(...countryCode.toUpperCase().split('').map((char) => 127397 + char.charCodeAt(0)))
}

/**
 * A country's flag (or a region's short code) in a small circle tinted with its group's color:
 * how a list row shows which group a country is in.
 */
export function FlagBadge({ countryCode, regionCode, color, className }: {
  countryCode: string
  /** A region row (e.g. US-CA): shows its code (CA) instead of the flag */
  regionCode?: string | null
  color: string
  className?: string
}) {
  const region = regionCode ? regionCode.split('-')[1] ?? regionCode : null
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full border-2 leading-none',
        region ? 'h-7 w-7 text-[10px] font-semibold text-foreground' : 'h-8 w-8 text-lg',
        className,
      )}
      style={{ borderColor: color, backgroundColor: `color-mix(in srgb, ${color} 22%, transparent)` }}
      aria-hidden
    >
      {region ?? getFlagEmoji(countryCode)}
    </span>
  )
}
