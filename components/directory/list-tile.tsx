import Link from 'next/link'

/** A list's card in the directory and on profiles: name, description, count and extra details. */
export function ListTile({ href, name, description, countryCount, children }: {
  href: string
  name: string
  description: string | null
  countryCount: number
  children?: React.ReactNode
}) {
  return (
    <Link href={href} className="block rounded-lg border border-white/10 bg-white/5 p-5 hover:bg-white/10 transition-colors">
      <h3 className="font-semibold text-white truncate">{name}</h3>
      {description && <p className="text-sm text-white/60 mt-1 line-clamp-2">{description}</p>}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-3 text-xs text-white/40">
        <span>{countryCount} {countryCount === 1 ? 'country' : 'countries'}</span>
        {children}
      </div>
    </Link>
  )
}
