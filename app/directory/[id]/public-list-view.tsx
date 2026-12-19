"use client"

import { useState } from 'react'
import { GlobeViewer } from '@/components/globe/globe-viewer'
import { GroupFilter } from '@/components/globe/group-filter'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { CountryGroup, DEFAULT_COLOR } from '@/types/database'
import { countCountries, regionNoun, rowKey, selectionKey } from '@/lib/regions'
import { filterByGroup, globeColors, sectionOf } from '@/lib/selections'
import { Globe, ChevronRight, ChevronUp, X, User, Info, List, LogOut, Plus } from 'lucide-react'
import Link from 'next/link'
import { AboutDialog } from '@/components/about-dialog'
import { MobileNavItems, MobileNavMenu } from '@/components/mobile-nav-menu'
import { SidePanel } from '@/components/globe/side-panel'
import { AccountMenuItems } from '@/components/account-menu-items'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useAuth } from '@/hooks/use-auth'
import { Logo } from '@/components/logo'
import { profilePath } from '@/lib/usernames'

interface ListCountry {
  id: string
  country_code: string
  region_code: string | null
  country_name: string
  notes: string | null
  color: string | null
  group_id: string | null
}

interface SharedList {
  id: string
  name: string
  description: string | null
  groups: CountryGroup[] | null
  created_at: string
  countries: ListCountry[]
  owner_name: string
  owner_username: string | null
}

/** A shared list on the globe. The list comes from the server (page.tsx), already loaded. */
export function PublicListView({ list }: { list: SharedList }) {
  const { user, profile, signOut } = useAuth()

  const [showPanel, setShowPanel] = useState(false)
  const [showAboutDialog, setShowAboutDialog] = useState(false)
  const [activeGroup, setActiveGroup] = useState<string | null>(null)

  const getInitials = (name: string | null | undefined) => {
    if (!name) return 'U'
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
  }

  const filteredCountries = activeGroup
    ? filterByGroup(list.countries, activeGroup)
    : list.countries

  const selectedCountries = [...new Set(filteredCountries.map(selectionKey))]
  const countryColors = globeColors(filteredCountries)

  // Sections by color; a country with regions (US) appears under each of its regions'
  // colors, with just those regions nested under it
  const colorOf = (c: ListCountry) => c.color || DEFAULT_COLOR
  const countriesByColor = [...new Set(list.countries.map(colorOf))].map(color =>
    [color, sectionOf(list.countries, c => colorOf(c) === color)] as const)

  return (
    <div className="h-dvh w-screen overflow-hidden bg-gray-950">
      {/* Header */}
      <header className="absolute top-0 left-0 right-0 z-20 bg-gradient-to-b from-gray-900/80 to-transparent">
        <div className="flex h-16 items-center justify-between gap-2 px-4 md:px-6">
          <div className="pt-2 min-w-0">
            <Link href="/" className="flex items-center gap-2">
              <Logo />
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

      {/* Globe */}
      <div className="h-full w-full relative">
        <GlobeViewer
          selectedCountries={selectedCountries}
          countryColors={countryColors}
          onCountryClick={() => {}}
          readOnly
          className="absolute inset-0"
        />

        <GroupFilter
          groups={list.groups || []}
          activeGroup={activeGroup}
          onGroupChange={setActiveGroup}
        />

        {/* List info card */}
        {!showPanel && (
          <button
            onClick={() => setShowPanel(true)}
            className="absolute inset-x-3 bottom-3 md:inset-x-auto md:bottom-6 md:right-6 z-10 bg-card/90 backdrop-blur border border-border rounded-xl md:rounded-lg shadow-lg px-4 py-3 flex items-center gap-3 hover:shadow-xl transition-shadow md:max-w-xs"
          >
            <div className="text-left flex-1">
              <p className="font-medium text-foreground truncate">{list.name}</p>
              <p className="text-xs text-muted-foreground">
                {countCountries(list.countries)} {countCountries(list.countries) === 1 ? 'country' : 'countries'} • by {list.owner_name}
              </p>
            </div>
            <ChevronRight className="hidden md:block h-5 w-5 text-muted-foreground flex-shrink-0" />
            <ChevronUp className="md:hidden h-5 w-5 text-muted-foreground flex-shrink-0" />
          </button>
        )}

        {/* Side panel */}
        {showPanel && (
          <SidePanel onClose={() => setShowPanel(false)}>
            <div className="flex items-center justify-between px-4 py-3 border-b border-border">
              <div className="flex-1 min-w-0">
                <h3 className="font-medium text-foreground truncate">{list.name}</h3>
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <User className="h-3 w-3" />
                  {list.owner_username ? (
                    <Link href={profilePath(list.owner_username)} className="truncate hover:text-foreground hover:underline">
                      {list.owner_name}
                    </Link>
                  ) : (
                    <span>{list.owner_name}</span>
                  )}
                </div>
              </div>
              <Button variant="ghost" size="icon" className="h-8 w-8 flex-shrink-0" onClick={() => setShowPanel(false)}>
                <X className="h-4 w-4" />
              </Button>
            </div>

            {list.description && (
              <div className="px-4 py-3 border-b border-border">
                <p className="text-sm text-foreground/80">{list.description}</p>
              </div>
            )}

            <ScrollArea className="flex-1">
              <div className="p-4 space-y-4">
                {countriesByColor.map(([color, countries]) => (
                  <div key={color}>
                    <div className="flex items-center gap-2 mb-2" style={{ borderLeft: `4px solid ${color}`, paddingLeft: '8px' }}>
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: color }} />
                      <span className="text-sm font-medium text-foreground/80">{countries.length} countries</span>
                    </div>
                    {countries.map(({ row: country, regions }) => (
                      <div
                        key={rowKey(country)}
                        className="bg-muted/50 rounded-lg p-3 ml-3 mb-2"
                        style={{ borderLeft: `4px solid ${colorOf(country)}` }}
                      >
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-lg">{getFlagEmoji(country.country_code)}</span>
                          <span className="font-medium text-foreground text-sm">{country.country_name}</span>
                          {country.region_code && (
                            <span className="text-[10px] font-semibold text-muted-foreground border border-border rounded px-1">{country.region_code}</span>
                          )}
                          {regions.length > 0 && (
                            <span className="text-xs text-muted-foreground">{regionNoun(country.country_code, regions.length)}</span>
                          )}
                        </div>
                        {country.notes && (
                          <p className="text-sm text-foreground/80 mt-1">{country.notes}</p>
                        )}
                        {regions.map((region) => (
                          <div
                            key={rowKey(region)}
                            className="bg-card rounded-md p-2 mt-1.5"
                            style={{ borderLeft: `4px solid ${colorOf(region)}` }}
                          >
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] font-semibold text-muted-foreground border border-border rounded px-1">{region.region_code!.split('-')[1]}</span>
                              <span className="font-medium text-foreground text-sm">{region.country_name}</span>
                            </div>
                            {region.notes && (
                              <p className="text-sm text-foreground/80 mt-1">{region.notes}</p>
                            )}
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                ))}

                {list.countries.length === 0 && (
                  <p className="text-center text-muted-foreground text-sm">No countries in this list</p>
                )}
              </div>
            </ScrollArea>

            <div className="p-4 border-t border-border">
              <Link href="/" className="block">
                <Button className="w-full">Make your own</Button>
              </Link>
            </div>
          </SidePanel>
        )}
      </div>

      <AboutDialog open={showAboutDialog} onOpenChange={setShowAboutDialog} />
    </div>
  )
}

function getFlagEmoji(countryCode: string): string {
  if (!countryCode || countryCode.length !== 2) return ''
  const codePoints = countryCode
    .toUpperCase()
    .split('')
    .map(char => 127397 + char.charCodeAt(0))
  return String.fromCodePoint(...codePoints)
}
