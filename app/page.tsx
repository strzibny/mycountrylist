"use client"

import { useState, useCallback, useEffect, useMemo } from 'react'
import Link from 'next/link'
import { AboutDialog } from '@/components/about-dialog'
import { AccountMenuItems } from '@/components/account-menu-items'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { GlobeViewer } from '@/components/globe/globe-viewer'
import { GroupFilter } from '@/components/globe/group-filter'
import { CountryPanel } from '@/components/globe/country-panel'
import { SavePromptDialog } from '@/components/globe/save-prompt-dialog'
import { SidePanel, isDesktop, panelAfterPick } from '@/components/globe/side-panel'
import { MobileNavItems, MobileNavMenu } from '@/components/mobile-nav-menu'
import { ShareLink } from '@/components/lists/share-link'
import { AuthDialog } from '@/components/auth/auth-dialog'
import { useUnsavedSelections } from '@/hooks/use-unsaved-selections'
import { useAuth } from '@/hooks/use-auth'
import { useToast } from '@/hooks/use-toast'
import { ChevronRight, ChevronUp, X, LogOut, LogIn, List, Plus, Trash2, ChevronLeft, Check, Pencil, Share2, MessageSquare, FileText, Search, Info } from 'lucide-react'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { CountryListWithCount, CountryListWithCountries, UnsavedCountrySelection, CountryGroup, DEFAULT_COLOR, GROUP_COLORS } from '@/types/database'
import { ALL_COUNTRIES } from '@/lib/countries'
import { countCountries, REGION_COUNTRIES, regionNoun, rowKey, rowKeyOf, selectionKey } from '@/lib/regions'
import {
  addSelection, ensureRegionParents, filterByGroup, globeColors, groupSection, hasSelection, removeGroupSelections, removeSelection,
  addCountryToGroup, globeClickAction, groupsOfCountry, planListSave, searchCountries, setSelectionGroup, toggleCountryGroup,
  hasUnsavedListChanges, unusedFocusRow, updateSelection, withDerivedColors, type GlobeFocus, type SelectionTarget,
} from '@/lib/selections'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Logo } from '@/components/logo'
import { FlagBadge, getFlagEmoji } from '@/components/lists/flag-badge'

type PanelView = 'none' | 'selection' | 'lists' | 'list-detail'

export default function Home() {
  const {
    selections,
    groups,
    addGroup,
    updateGroup,
    removeGroup,
    addTarget,
    toggleGroup,
    addCountry,
    removeCountry,
    updateNotes,
    updateCountryGroup,
    clearSelections,
    restoreSelections,
    isHydrated,
  } = useUnsavedSelections()

  const { user, profile, signOut, isLoading: isAuthLoading } = useAuth()
  const { toast } = useToast()

  const [showSaveDialog, setShowSaveDialog] = useState(false)
  const [panelView, setPanelView] = useState<PanelView>('none')
  const [pendingSave, setPendingSave] = useState(false)
  const [showAuthDialog, setShowAuthDialog] = useState(false)
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin')
  const [showAboutDialog, setShowAboutDialog] = useState(false)

  // Lists state
  const [lists, setLists] = useState<CountryListWithCount[]>([])
  const [selectedList, setSelectedList] = useState<CountryListWithCountries | null>(null)
  const [isLoadingLists, setIsLoadingLists] = useState(false)
  const [editingListId, setEditingListId] = useState<string | null>(null)
  const [editSelections, setEditSelections] = useState<UnsavedCountrySelection[]>([])
  const [editGroups, setEditGroups] = useState<CountryGroup[]>([])
  const [isSavingChanges, setIsSavingChanges] = useState(false)

  // Group selector popup state
  const [pendingCountry, setPendingCountry] = useState<SelectionTarget | null>(null)
  const [activeGroup, setActiveGroup] = useState<string | null>(null)
  // Country zoomed into on the globe to pick its regions (US states) for one group; null = world view
  const [focus, setFocus] = useState<GlobeFocus | null>(null)
  const focusCountry = focus?.country ?? null

  // Fetch lists when user logs in
  useEffect(() => {
    if (user) {
      fetchLists()
    } else {
      setLists([])
      setSelectedList(null)
      setEditingListId(null)
    }
  }, [user])

  // Auto-open list from ?list= query param
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const listId = params.get('list')
    if (listId && user && !isAuthLoading) {
      fetchListDetail(listId)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, isAuthLoading])

  const fetchLists = async () => {
    setIsLoadingLists(true)
    try {
      const response = await fetch('/api/lists')
      if (response.ok) {
        const data = await response.json()
        setLists(data.lists || [])
      }
    } catch (error) {
      console.error('Error fetching lists:', error)
    } finally {
      setIsLoadingLists(false)
    }
  }

  const fetchListDetail = async (listId: string) => {
    try {
      const response = await fetch(`/api/lists/${listId}`)
      if (response.ok) {
        const data = await response.json()
        setSelectedList(data.list)
        // Load groups from the list
        setEditGroups(data.list.groups || [])
        // Load countries into edit selections
        // (ensureRegionParents: states saved before they were picked per group get their country in their group)
        setEditSelections(ensureRegionParents(
          data.list.countries.map((c: { country_code: string; region_code: string | null; country_name: string; notes: string | null; color: string | null; group_id: string | null }) => ({
            country_code: c.country_code,
            region_code: c.region_code,
            country_name: c.country_name,
            notes: c.notes || '',
            color: c.color || DEFAULT_COLOR,
            group_id: c.group_id || null,
          }))
        ))
        setEditingListId(listId)
        setActiveGroup(null)
        setPanelView('list-detail')
      }
    } catch (error) {
      console.error('Error fetching list:', error)
    }
  }

  const handleDeleteList = async (listId: string) => {
    if (!confirm('Are you sure you want to delete this list?')) return

    try {
      const response = await fetch(`/api/lists/${listId}`, { method: 'DELETE' })
      if (response.ok) {
        setLists(lists.filter(l => l.id !== listId))
        if (editingListId === listId) {
          setEditingListId(null)
          setSelectedList(null)
          setEditSelections([])
          setPanelView('lists')
        }
        toast({ title: 'List deleted' })
      }
    } catch (error) {
      console.error('Error deleting list:', error)
      toast({ title: 'Error', description: 'Failed to delete list', variant: 'destructive' })
    }
  }

  const handleSaveListChanges = async () => {
    if (!selectedList || !editingListId) return

    setIsSavingChanges(true)
    try {
      const plan = planListSave(selectedList.countries, editSelections, selectedList.groups || [], editGroups)

      const operations: Promise<Response>[] = []
      const post = (country: UnsavedCountrySelection) => fetch(`/api/lists/${editingListId}/countries`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(country),
      })

      const check = async (request: Promise<Response>) => {
        const response = await request
        if (!response.ok) {
          const data = await response.json().catch(() => null)
          throw new Error(data?.error || 'Failed to save changes')
        }
        return response
      }

      const saveGroups = (groups: CountryGroup[]) => check(fetch(`/api/lists/${editingListId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ groups }),
      }))
      // In the order planListSave() describes (lib/selections.ts)
      await Promise.all(plan.toRemove.map(country =>
        check(fetch(`/api/lists/${editingListId}/countries/${country.id}`, { method: 'DELETE' }))))
      await saveGroups(plan.groupsDuring)
      await Promise.all(plan.addCountries.map(c => check(post(c))))
      for (const country of plan.addRegions) operations.push(check(post(country)))
      for (const { id, body } of plan.updates) {
        operations.push(check(fetch(`/api/lists/${editingListId}/countries/${id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        })))
      }
      await Promise.all(operations)
      if (plan.groupsAfter) await saveGroups(plan.groupsAfter)
      toast({ title: 'Changes saved' })
      fetchLists()
      fetchListDetail(editingListId)
    } catch (error) {
      console.error('Error saving changes:', error)
      toast({ title: 'Error', description: error instanceof Error ? error.message : 'Failed to save changes', variant: 'destructive' })
      // Some requests may have gone through; show what was actually saved
      fetchListDetail(editingListId)
    } finally {
      setIsSavingChanges(false)
    }
  }

  // Check if we should auto-save after login
  useEffect(() => {
    if (!isAuthLoading && user && pendingSave && selections.length > 0) {
      setShowSaveDialog(true)
      setPendingSave(false)
    }
  }, [user, isAuthLoading, pendingSave, selections.length])

  // Check for pending save flag in sessionStorage
  useEffect(() => {
    if (isHydrated) {
      const hasPendingSave = sessionStorage.getItem('pending_save')
      if (hasPendingSave) {
        setPendingSave(true)
        sessionStorage.removeItem('pending_save')
      }
    }
  }, [isHydrated])

  const activeGroups = editingListId ? editGroups : groups
  const allSelections = editingListId ? editSelections : selections

  /** Add a country/region in the current mode (new selection or list being edited). */
  const addToActive = useCallback((target: SelectionTarget, groupId: string | null) => {
    if (editingListId) {
      const group = groupId ? editGroups.find(g => g.id === groupId) ?? null : null
      setEditSelections(prev => addSelection(prev, target, group))
    } else {
      addTarget(target, groupId)
    }
  }, [editingListId, editGroups, addTarget])

  const removeFromActive = useCallback((key: string) => {
    if (editingListId) setEditSelections(prev => removeSelection(prev, key))
    else removeCountry(key)
  }, [editingListId, removeCountry])

  /** Put a country in a group or take it out of it, in the current mode. */
  const toggleInActive = useCallback((countryCode: string, countryName: string, groupId: string | null) => {
    if (editingListId) {
      const group = groupId ? editGroups.find(g => g.id === groupId) ?? null : null
      setEditSelections(prev => toggleCountryGroup(prev, { countryCode, countryName }, group))
    } else {
      toggleGroup(countryCode, countryName, groupId)
    }
  }, [editingListId, editGroups, toggleGroup])

  /** Zoom into a country to pick its regions for one group, adding the country to that group. */
  const enterFocus = useCallback((countryCode: string, countryName: string, groupId: string | null) => {
    const autoAdded = !hasSelection(allSelections, rowKeyOf(countryCode, null, groupId))
    if (autoAdded) addToActive({ countryCode, countryName }, groupId)
    setFocus({ country: countryCode, group: groupId, autoAdded })
  }, [allSelections, addToActive])

  // After a globe pick, show the selection (or the list being edited). On phones the
  // panel is a bottom sheet over the globe, so a closed one stays closed: the bottom bar
  // shows the count instead.
  const showPanelAfterPick = useCallback(() => {
    setPanelView(v => panelAfterPick(v, editingListId ? 'list-detail' : 'selection', isDesktop()))
  }, [editingListId])

  const handleCountryClick = useCallback((countryCode: string, countryName: string) => {
    // Zoomed into China only to reach Hong Kong: China goes, Hong Kong stays
    const unused = unusedFocusRow(allSelections, focus, countryCode)
    if (unused) removeFromActive(unused)
    // A click outside the zoomed-in country leaves it (a country with regions zooms into that one instead)
    if (focus && countryCode !== focus.country) setFocus(null)
    const action = globeClickAction(countryCode, activeGroup, activeGroups.length)
    if (action.kind === 'focus') enterFocus(countryCode, countryName, action.groupId)
    else if (action.kind === 'toggle') toggleInActive(countryCode, countryName, action.groupId)
    else setPendingCountry({ countryCode, countryName, focusAfter: action.kind === 'choose-focus-group' })
    showPanelAfterPick()
  }, [allSelections, focus, removeFromActive, activeGroups.length, activeGroup, enterFocus, toggleInActive, showPanelAfterPick])

  const handleRegionClick = useCallback((regionCode: string, regionName: string, countryCode: string) => {
    if (!focus) return
    if (focus.autoAdded) setFocus({ ...focus, autoAdded: false }) // picking a region keeps the country
    const key = rowKeyOf(countryCode, regionCode, focus.group)
    if (hasSelection(allSelections, key)) {
      removeFromActive(key)
    } else {
      const countryName = ALL_COUNTRIES.find(c => c.code === countryCode)?.name ?? countryCode
      addToActive({ countryCode, countryName, region: { code: regionCode, name: regionName } }, focus.group)
    }
    showPanelAfterPick()
  }, [focus, allSelections, removeFromActive, addToActive, showPanelAfterPick])

  // Clicking the ocean or space leaves the zoomed-in country, like Escape
  const handleEmptyClick = useCallback(() => setFocus(null), [])

  // Escape leaves the zoomed-in country
  useEffect(() => {
    if (!focus) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !pendingCountry) setFocus(null) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [focus, pendingCountry])

  const handleSelectGroup = (groupId: string | null) => {
    if (!pendingCountry) return
    if (pendingCountry.focusAfter) {
      enterFocus(pendingCountry.countryCode, pendingCountry.countryName, groupId)
      setPendingCountry(null)
    } else {
      // Toggles; the popup stays open to change several groups
      toggleInActive(pendingCountry.countryCode, pendingCountry.countryName, groupId)
    }
  }
  const pendingGroups = pendingCountry && !pendingCountry.focusAfter
    ? new Set(groupsOfCountry(allSelections, pendingCountry.countryCode))
    : null

  const handleSaveClick = () => {
    if (!user) {
      sessionStorage.setItem('pending_save', 'true')
    }
    setShowSaveDialog(true)
  }

  const handleSaveList = async (name: string, description: string) => {
    try {
      const response = await fetch('/api/lists', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          description,
          countries: withDerivedColors(selections, groups),
          groups: groups,
        }),
      })

      if (!response.ok) throw new Error('Failed to create list')

      toast({
        title: 'List saved!',
        description: `"${name}" has been created with ${countCountries(selections)} countries`,
      })

      clearSelections()
      fetchLists()
      setPanelView('lists')
    } catch (error) {
      console.error('Error saving list:', error)
      toast({
        title: 'Error',
        description: 'Failed to save your list',
        variant: 'destructive',
      })
      throw error
    }
  }

  const handleNewList = () => {
    setFocus(null)
    setEditingListId(null)
    setSelectedList(null)
    setEditSelections([])
    setActiveGroup(null)
    clearSelections()
    setPanelView('none')
    toast({ title: 'Start selecting countries for your new list' })
  }

  /** Throw away the list being built (not saved yet). Undo in the toast puts it back. */
  const handleDiscard = () => {
    const saved = { selections, groups }
    setFocus(null)
    setActiveGroup(null)
    clearSelections()
    setPanelView('none')
    toast({
      title: 'List discarded',
      action: { label: 'Undo', onClick: () => restoreSelections(saved.selections, saved.groups) },
    })
  }

  const handleBackToLists = () => {
    setFocus(null)
    setEditingListId(null)
    setSelectedList(null)
    setEditSelections([])
    setActiveGroup(null)
    setPanelView('lists')
  }

  // Determine which countries to show on globe. While picking regions for a group, the
  // zoomed-in country shows only that group's rows (other groups' states are plain land).
  const filteredSelections = useMemo(() => {
    const filtered = activeGroup ? filterByGroup(allSelections, activeGroup) : allSelections
    if (!focus) return filtered
    const inFocusGroup = (s: UnsavedCountrySelection) => s.country_code === focus.country && (s.group_id ?? null) === focus.group
    return [...filtered.filter(s => s.country_code !== focus.country), ...allSelections.filter(inFocusGroup)]
  }, [allSelections, activeGroup, focus])

  const displayedCountries = useMemo(
    () => [...new Set(filteredSelections.map(selectionKey))],
    [filteredSelections]
  )

  // Build color map for globe (a country in several groups is drawn in a blend of their colors)
  const countryColors = useMemo(() => globeColors(filteredSelections), [filteredSelections])

  const focusRows = focus
    ? allSelections.filter(s => s.country_code === focus.country && (s.group_id ?? null) === focus.group)
    : []
  const focusRegionCount = focusRows.filter(s => s.region_code).length
  const focusCountrySelected = focusRows.some(s => !s.region_code)
  const focusCountryName = focusCountry ? ALL_COUNTRIES.find(c => c.code === focusCountry)?.name ?? focusCountry : ''
  const focusGroup = focus?.group ? activeGroups.find(g => g.id === focus.group) ?? null : null

  return (
    <div className="fixed inset-0 overflow-hidden bg-gray-950">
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
                  <DropdownMenuItem
                    className="cursor-pointer"
                    onClick={() => { setAuthMode('signin'); setShowAuthDialog(true) }}
                  >
                    <LogIn className="mr-2 h-4 w-4" />
                    Sign in
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="cursor-pointer"
                    onClick={() => { setAuthMode('signup'); setShowAuthDialog(true) }}
                  >
                    <Plus className="mr-2 h-4 w-4" />
                    Get started
                  </DropdownMenuItem>
                </MobileNavMenu>
              )}
              {user ? (
                <>
                  <Button
                    variant="outline"
                    aria-label="My lists"
                    className={`border-transparent max-md:size-9 max-md:px-0 ${
                      panelView === 'lists' || panelView === 'list-detail'
                        ? 'bg-gray-600 text-white'
                        : 'bg-white/10 text-white hover:bg-gray-700 hover:text-white'
                    }`}
                    onClick={() => setPanelView(panelView === 'lists' || panelView === 'list-detail' ? 'none' : 'lists')}
                  >
                    <List className="h-4 w-4 md:mr-2" />
                    <span className="hidden md:inline">My lists</span>
                  </Button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" className="relative h-9 w-9 rounded-full">
                        <Avatar className="h-9 w-9 border-2 border-white/20">
                          <AvatarImage src={profile?.avatar_url || undefined} alt={profile?.full_name || 'User'} />
                          <AvatarFallback className="bg-blue-600 text-white">
                            {getInitials(profile?.full_name)}
                          </AvatarFallback>
                        </Avatar>
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent className="w-56" align="end">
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
                <>
                  <Button
                    variant="ghost"
                    className="hidden md:inline-flex text-white hover:bg-gray-700 hover:text-white"
                    onClick={() => { setAuthMode('signin'); setShowAuthDialog(true) }}
                  >
                    Sign in
                  </Button>
                  <Button
                    className="hidden md:inline-flex bg-blue-600 hover:bg-blue-700"
                    onClick={() => { setAuthMode('signup'); setShowAuthDialog(true) }}
                  >
                    Get started
                  </Button>
                </>
              )}
            </div>
        </div>
      </header>

      {/* Globe Section */}
      <div className="h-full w-full relative">
        <GlobeViewer
          selectedCountries={displayedCountries}
          countryColors={countryColors}
          onCountryClick={handleCountryClick}
          onRegionClick={handleRegionClick}
          onEmptyClick={handleEmptyClick}
          focusCountry={focusCountry}
          className="absolute inset-0"
        />

        {/* Zoomed into a country: pick its regions for one group */}
        {focus && focusCountry && (
          <div className="absolute top-16 inset-x-2 md:top-20 md:inset-x-auto md:left-1/2 md:-translate-x-1/2 z-10 bg-card/90 backdrop-blur border border-border rounded-lg shadow-lg pl-3 md:pl-4 pr-2 py-2 flex flex-col gap-2">
            <div className="flex items-center gap-2 md:gap-3">
              <span className="text-xl">{getFlagEmoji(focusCountry)}</span>
              <div className="text-sm min-w-0 flex-1">
                <div className="flex items-center gap-2 min-w-0">
                  <p className="font-medium text-foreground truncate">{focusCountryName}</p>
                  {activeGroups.length > 0 && (
                    <label className="flex shrink-0 items-center gap-1.5 rounded-md border border-border pl-2 pr-1 py-0.5 text-xs text-foreground/80" title="Group you're picking for">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: focusGroup?.color ?? DEFAULT_COLOR }} />
                      <select
                        className="bg-transparent outline-none cursor-pointer"
                        value={focus.group ?? ''}
                        onChange={(e) => setFocus({ country: focus.country, group: e.target.value || null })}
                      >
                        {activeGroups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
                        <option value="">No group</option>
                      </select>
                    </label>
                  )}
                </div>
                <p className="text-xs text-muted-foreground truncate">
                  {!focusCountrySelected
                    ? activeGroups.length > 0 ? 'Not in this group yet' : 'Not in your list'
                    : focusRegionCount > 0
                      ? `${regionNoun(focusCountry, focusRegionCount)} selected`
                      : `Whole country · click ${REGION_COUNTRIES[focusCountry]?.noun[1] ?? 'regions'} to pick them`}
                </p>
              </div>
              {focusCountrySelected ? (
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-muted-foreground hover:text-red-400"
                  onClick={() => removeFromActive(rowKeyOf(focusCountry, null, focus.group))}
                  title={`Remove ${focusCountryName}${focusRegionCount > 0 ? ` and its ${REGION_COUNTRIES[focusCountry]?.noun[1] ?? 'regions'}` : ''}${focusGroup ? ` from ${focusGroup.name}` : ''}`}
                >
                  <Trash2 className="h-4 w-4 sm:mr-1" />
                  <span className="hidden sm:inline">Remove</span>
                </Button>
              ) : (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => addToActive({ countryCode: focusCountry, countryName: focusCountryName }, focus.group)}
                >
                  <Plus className="h-4 w-4 mr-1" />
                  Add<span className="hidden sm:inline">&nbsp;whole country</span>
                </Button>
              )}
              <Button size="sm" variant="outline" onClick={() => setFocus(null)} title="Back to world (Esc)">
                <ChevronLeft className="h-4 w-4 mr-1" />
                World
              </Button>
            </div>
            {/* Far-flung regions (France's overseas departments): pick them here too, not only on the globe */}
            {REGION_COUNTRIES[focusCountry]?.regions.some(r => r.remote) && (
              <div className="flex flex-wrap items-center gap-1.5 md:max-w-2xl">
                <span className="text-xs text-muted-foreground mr-0.5">{REGION_COUNTRIES[focusCountry].remoteLabel}</span>
                {REGION_COUNTRIES[focusCountry].regions.filter(r => r.remote).map((region) => {
                  const picked = focusRows.some(s => s.region_code === region.code)
                  const color = focusGroup?.color ?? DEFAULT_COLOR
                  return (
                    <button
                      key={region.code}
                      type="button"
                      aria-pressed={picked}
                      onClick={() => handleRegionClick(region.code, region.name, focusCountry)}
                      className={`rounded-full border px-2.5 py-1 text-xs transition-colors ${picked ? 'text-foreground' : 'border-border text-foreground/70 hover:text-foreground hover:bg-muted/60'}`}
                      style={picked ? { borderColor: color, backgroundColor: `color-mix(in srgb, ${color} 25%, transparent)` } : undefined}
                    >
                      {region.name}
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        )}

        <GroupFilter
          groups={activeGroups}
          activeGroup={activeGroup}
          onGroupChange={setActiveGroup}
        />

        {/* Floating info panel (collapsed) - for new selections only */}
        {panelView === 'none' && !editingListId && selections.length > 0 && (
          <button
            onClick={() => setPanelView('selection')}
            className="hidden md:flex absolute bottom-6 right-6 z-10 bg-card/90 backdrop-blur border border-border rounded-lg shadow-lg px-4 py-3 items-center gap-3 hover:shadow-xl transition-shadow"
          >
            <div className="flex -space-x-2">
              {[...new Set(selections.filter(s => !s.region_code).map(s => s.country_code))].slice(0, 3).map((code) => (
                <span key={code} className="text-xl">
                  {getFlagEmoji(code)}
                </span>
              ))}
            </div>
            <div className="text-left">
              <p className="font-medium text-foreground">
                {countCountries(selections)} {countCountries(selections) === 1 ? 'country' : 'countries'}
              </p>
              <p className="text-xs text-muted-foreground">Click to view</p>
            </div>
            <ChevronRight className="h-5 w-5 text-muted-foreground" />
          </button>
        )}

        {/* Instructions overlay (when no selections and not editing) */}
        {selections.length === 0 && !editingListId && isHydrated && panelView !== 'lists' && (
          <div className="absolute bottom-3 inset-x-3 md:bottom-6 md:inset-x-auto md:left-1/2 md:-translate-x-1/2 z-10 bg-card/90 backdrop-blur border border-border rounded-lg shadow-lg px-4 py-3 md:px-6 md:py-4 text-center">
            <h2 className="text-base md:text-lg font-semibold text-foreground mb-1">
              Create your country list
            </h2>
            <p className="text-foreground/80 text-sm">
              <span className="md:hidden">Tap on countries to select them</span>
              <span className="hidden md:inline">Click on countries to select them, then save your list</span>
            </p>
          </div>
        )}

        {/* Side panel - Selection */}
        {panelView === 'selection' && !editingListId && (
          <SidePanel onClose={() => setPanelView('none')}>
            <div className="flex items-center justify-between px-4 py-3 border-b border-border">
              <h3 className="font-medium text-foreground">Your Selection</h3>
              <div className="flex items-center gap-1">
                {(selections.length > 0 || groups.length > 0) && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 text-muted-foreground hover:text-red-400"
                    onClick={handleDiscard}
                    title="Discard this list (it isn't saved)"
                  >
                    <Trash2 className="h-4 w-4" />
                    Discard
                  </Button>
                )}
                <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setPanelView('none')}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>
            <div className="flex-1 overflow-hidden">
              <CountryPanel
                selections={selections}
                groups={groups}
                onRemove={removeCountry}
                onUpdateNotes={updateNotes}
                onUpdateCountryGroup={updateCountryGroup}
                onAddGroup={addGroup}
                onUpdateGroup={updateGroup}
                onRemoveGroup={removeGroup}
                addToGroup={activeGroups.find(g => g.id === activeGroup) ?? null}
                onAddCountry={(code, name) => addCountry(code, name, activeGroup)}
                onSave={handleSaveClick}
                showSaveButton={selections.length > 0}
              />
            </div>
          </SidePanel>
        )}

        {/* Side panel - Lists */}
        {panelView === 'lists' && (
          <SidePanel onClose={() => setPanelView('none')}>
            <div className="flex items-center justify-between px-4 py-3 border-b border-border">
              <h3 className="font-medium text-foreground">My lists</h3>
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setPanelView('none')}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="p-4 border-b border-border">
              <Button className="w-full" onClick={handleNewList}>
                New list
              </Button>
            </div>
            <ScrollArea className="flex-1">
              {/* Only before the first load: a refresh (e.g. after saving) keeps the lists on screen */}
              {isLoadingLists && lists.length === 0 ? (
                <div className="p-4 text-center text-muted-foreground">Loading...</div>
              ) : lists.length === 0 ? (
                <div className="p-4 text-center text-muted-foreground">No lists yet</div>
              ) : (
                <div className="p-2 space-y-2">
                  {lists.map((list) => (
                    <div
                      key={list.id}
                      className="p-3 rounded-lg border border-border hover:border-blue-500/50 hover:bg-blue-500/10 cursor-pointer transition-colors group"
                      onClick={() => fetchListDetail(list.id)}
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-medium text-foreground">{list.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {list.country_count} {list.country_count === 1 ? 'country' : 'countries'}
                          </p>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 opacity-0 group-hover:opacity-100 [@media(hover:none)]:opacity-100 text-muted-foreground hover:text-red-400"
                          onClick={(e) => { e.stopPropagation(); handleDeleteList(list.id) }}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </ScrollArea>
          </SidePanel>
        )}

        {/* Side panel - List Detail/Edit */}
        {panelView === 'list-detail' && selectedList && (
          <ListDetailPanel
            selectedList={selectedList}
            editSelections={editSelections}
            setEditSelections={setEditSelections}
            editGroups={editGroups}
            setEditGroups={setEditGroups}
            onBack={handleBackToLists}
            onClose={() => setPanelView('none')}
            onSave={handleSaveListChanges}
            isSaving={isSavingChanges}
            hasChanges={hasUnsavedListChanges(selectedList.countries, editSelections, selectedList.groups || [], editGroups)}
            addToGroup={editGroups.find(g => g.id === activeGroup) ?? null}
          />
        )}

        {/* Bottom CTA - for new selections only */}
        {selections.length > 0 && !editingListId && panelView !== 'selection' && (
          <div className="hidden md:flex items-center gap-2 absolute bottom-6 left-32 z-10">
            <Button
              size="lg"
              className="bg-blue-600 hover:bg-blue-700 shadow-lg"
              onClick={handleSaveClick}
            >
              Save list
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="shadow-lg bg-card/90 backdrop-blur"
              onClick={handleDiscard}
              title="Discard this list (it isn't saved)"
            >
              Discard
            </Button>
          </div>
        )}

        {/* Phones: the panel stays closed while picking; this bar shows the count and opens it */}
        {panelView === 'none' && (editingListId ? selectedList : selections.length > 0) && (() => {
          const rows = editingListId ? editSelections : selections
          const count = countCountries(rows)
          return (
            <div className="md:hidden absolute inset-x-3 bottom-3 z-10 flex items-center gap-2 rounded-xl bg-card/90 backdrop-blur border border-border shadow-lg p-2 pl-3">
              <button
                className="flex flex-1 min-w-0 items-center gap-3 text-left"
                onClick={() => setPanelView(editingListId ? 'list-detail' : 'selection')}
              >
                <div className="flex -space-x-2 shrink-0">
                  {[...new Set(rows.filter(s => !s.region_code).map(s => s.country_code))].slice(-3).map((code) => (
                    <span key={code} className="text-xl">{getFlagEmoji(code)}</span>
                  ))}
                </div>
                <div className="min-w-0 flex-1">
                  <p key={count} className="font-medium text-foreground truncate animate-in zoom-in-90 duration-300">
                    {count} {count === 1 ? 'country' : 'countries'}
                  </p>
                  <p className="text-xs text-muted-foreground truncate">
                    {editingListId ? selectedList?.name : 'Tap to view'}
                  </p>
                </div>
                <ChevronUp className="h-5 w-5 text-muted-foreground shrink-0" />
              </button>
              {!editingListId && (
                <Button className="bg-blue-600 hover:bg-blue-700" onClick={handleSaveClick}>
                  Save
                </Button>
              )}
            </div>
          )
        })()}
      </div>

      {/* Save Dialog */}
      <SavePromptDialog
        open={showSaveDialog}
        onOpenChange={setShowSaveDialog}
        onSave={handleSaveList}
        countryCount={countCountries(selections)}
      />

      {/* Auth Dialog */}
      <AuthDialog
        open={showAuthDialog}
        onOpenChange={setShowAuthDialog}
        mode={authMode}
      />

      {/* Group picker: which groups a country is in (toggles), or for the US which
          group to pick states for */}
      {pendingCountry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50" onClick={() => setPendingCountry(null)} />
          <div className="relative bg-card border border-border rounded-lg shadow-xl p-4 w-72">
            <h3 className="font-medium text-foreground mb-1">{pendingCountry.countryName}</h3>
            <p className="text-sm text-muted-foreground mb-3">
              {pendingCountry.focusAfter
                ? `Which group are you picking ${REGION_COUNTRIES[pendingCountry.countryCode]?.noun[1] ?? 'regions'} for?`
                : 'Choose the groups it’s in'}
            </p>
            <div className="space-y-2">
              {[{ id: null, name: 'No group', color: DEFAULT_COLOR }, ...activeGroups].map((g) => {
                const checked = pendingGroups?.has(g.id) ?? false
                return (
                  <button
                    key={g.id ?? 'none'}
                    role={pendingGroups ? 'checkbox' : undefined}
                    aria-checked={pendingGroups ? checked : undefined}
                    className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg border text-left transition-colors ${
                      checked ? 'border-foreground bg-muted/50' : 'border-border hover:bg-muted/50'
                    }`}
                    onClick={() => handleSelectGroup(g.id)}
                  >
                    <div className="w-4 h-4 rounded-full" style={{ backgroundColor: g.color }} />
                    <span className="text-sm flex-1">{g.name}</span>
                    {pendingCountry.focusAfter && <PickedCount list={allSelections} countryCode={pendingCountry.countryCode} groupId={g.id} />}
                    {checked && <Check className="h-4 w-4 text-foreground" />}
                  </button>
                )
              })}
            </div>
            <Button
              variant={pendingGroups ? 'default' : 'ghost'}
              className={`w-full mt-3 ${pendingGroups ? '' : 'text-muted-foreground'}`}
              onClick={() => setPendingCountry(null)}
            >
              {pendingGroups ? 'Done' : 'Cancel'}
            </Button>
          </div>
        </div>
      )}

      <AboutDialog open={showAboutDialog} onOpenChange={setShowAboutDialog} />
    </div>
  )
}

// List Detail Panel Component
interface ListDetailPanelProps {
  selectedList: CountryListWithCountries
  editSelections: UnsavedCountrySelection[]
  setEditSelections: React.Dispatch<React.SetStateAction<UnsavedCountrySelection[]>>
  editGroups: CountryGroup[]
  setEditGroups: React.Dispatch<React.SetStateAction<CountryGroup[]>>
  onBack: () => void
  onClose: () => void
  onSave: () => void
  isSaving?: boolean
  /** Something differs from the saved list; otherwise "Save changes" is disabled */
  hasChanges?: boolean
  /** The group picked on the left: "Add country" adds to it (none: ungrouped). */
  addToGroup?: CountryGroup | null
}

function ListDetailPanel({
  selectedList,
  editSelections,
  setEditSelections,
  editGroups,
  setEditGroups,
  onBack,
  onClose,
  onSave,
  isSaving = false,
  hasChanges = true,
  addToGroup = null,
}: ListDetailPanelProps) {
  const { toast } = useToast()
  const [showAddGroup, setShowAddGroup] = useState(false)
  const [newGroupName, setNewGroupName] = useState('')
  const [newGroupColor, setNewGroupColor] = useState<string>(GROUP_COLORS[0].value)
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null)
  const [editGroupName, setEditGroupName] = useState('')
  const [editGroupColor, setEditGroupColor] = useState('')
  const [showDescriptionDialog, setShowDescriptionDialog] = useState(false)
  const [nameValue, setNameValue] = useState(selectedList.name)
  const [descriptionValue, setDescriptionValue] = useState(selectedList.description || '')
  const [showAddCountry, setShowAddCountry] = useState(false)
  const [countrySearch, setCountrySearch] = useState('')
  const [showShareDialog, setShowShareDialog] = useState(false)
  const [isPublic, setIsPublic] = useState(selectedList.is_public)
  const [isDiscoverable, setIsDiscoverable] = useState(selectedList.is_discoverable)
  const [slug, setSlug] = useState(selectedList.slug)

  // Countries not yet in the group picked on the left (or, on "All", not in the list)
  const availableCountries = useMemo(
    () => searchCountries(editSelections, addToGroup?.id ?? null, countrySearch),
    [editSelections, addToGroup, countrySearch],
  )

  const handleAddCountry = (code: string, name: string) => {
    setEditSelections(prev => addCountryToGroup(prev, { countryCode: code, countryName: name }, addToGroup))
    setShowAddCountry(false)
    setCountrySearch('')
  }

  const handleSaveListDetails = async () => {
    if (!nameValue.trim()) {
      toast({ title: 'Error', description: 'Name cannot be empty', variant: 'destructive' })
      return
    }
    try {
      const response = await fetch(`/api/lists/${selectedList.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: nameValue, description: descriptionValue }),
      })
      if (response.ok) {
        // A list that isn't public yet takes its new name into its link too
        setSlug((await response.json()).list.slug)
        toast({ title: 'List updated' })
        setShowDescriptionDialog(false)
      }
    } catch {
      toast({ title: 'Error', description: 'Failed to update list', variant: 'destructive' })
    }
  }

  const handleShare = () => {
    setShowShareDialog(true)
  }

  const handleAddGroup = () => {
    if (newGroupName.trim()) {
      const newGroup: CountryGroup = {
        id: crypto.randomUUID(),
        name: newGroupName.trim(),
        color: newGroupColor,
      }
      setEditGroups(prev => [...prev, newGroup])
      setNewGroupName('')
      setNewGroupColor(GROUP_COLORS[0].value)
      setShowAddGroup(false)
    }
  }

  const startEditGroup = (group: CountryGroup) => {
    setEditingGroupId(group.id)
    setEditGroupName(group.name)
    setEditGroupColor(group.color)
  }

  const saveEditGroup = () => {
    if (editingGroupId && editGroupName.trim()) {
      setEditGroups(prev => prev.map(g =>
        g.id === editingGroupId ? { ...g, name: editGroupName.trim(), color: editGroupColor } : g
      ))
      // Update colors for countries in this group
      setEditSelections(prev => prev.map(c =>
        c.group_id === editingGroupId ? { ...c, color: editGroupColor } : c
      ))
      setEditingGroupId(null)
    }
  }

  const handleRemoveGroup = (groupId: string) => {
    setEditGroups(prev => prev.filter(g => g.id !== groupId))
    setEditSelections(prev => removeGroupSelections(prev, groupId))
  }

  const handleUpdateCountryGroup = (key: string, groupId: string | null) => {
    const group = groupId ? editGroups.find(g => g.id === groupId) ?? null : null
    setEditSelections(prev => setSelectionGroup(prev, key, group))
  }

  const handleRemove = (key: string) => setEditSelections(prev => removeSelection(prev, key))
  const handleUpdateNotes = (key: string, notes: string) => setEditSelections(prev => updateSelection(prev, key, { notes }))

  // Sections per group; a country with regions (US) appears in every group one of its
  // regions is in, with just that group's regions nested under it
  const ungroupedCountries = groupSection(editSelections, null)
  const groupedCountries = editGroups.map(group => {
    const countries = groupSection(editSelections, group.id)
    return { group, countries, count: countries.length }
  })

  return (
    <SidePanel onClose={onClose}>
      <div className="flex items-center gap-2 px-4 py-3 border-b border-border">
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onBack}>
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1 min-w-0">
          <h3 className="font-medium text-foreground truncate">{nameValue}</h3>
          <p className="text-xs text-muted-foreground">{countCountries(editSelections)} countries</p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className={`h-8 w-8 ${descriptionValue ? 'text-amber-500' : ''}`}
          onClick={() => setShowDescriptionDialog(true)}
          title="Edit description"
        >
          <FileText className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={handleShare} title="Share list">
          <Share2 className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onClose}>
          <X className="h-4 w-4" />
        </Button>
      </div>

      {/* Add Country Search */}
      <div className="px-4 py-2 border-b border-border">
        <DropdownMenu open={showAddCountry} onOpenChange={setShowAddCountry}>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="w-full h-8 text-xs justify-start">
              <Search className="h-3 w-3 mr-2" />
              {addToGroup ? (
                <>
                  Add country to
                  <span className="ml-1.5 w-2 h-2 rounded-full" style={{ backgroundColor: addToGroup.color }} />
                  <span className="ml-1 font-medium">{addToGroup.name}</span>
                </>
              ) : 'Add country...'}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-64 p-2" align="start">
            <Input
              placeholder="Search countries..."
              value={countrySearch}
              onChange={(e) => setCountrySearch(e.target.value)}
              className="h-8 text-sm mb-2"
              onClick={(e) => e.stopPropagation()}
              autoFocus
            />
            <div className="max-h-48 overflow-y-auto">
              {countrySearch.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-2">
                  Type to search countries...
                </p>
              ) : availableCountries.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-2">
                  No matches found
                </p>
              ) : (
                availableCountries.map((country) => (
                  <button
                    key={country.code}
                    className="w-full flex items-center gap-2 px-2 py-1.5 text-sm hover:bg-muted rounded"
                    onClick={() => handleAddCountry(country.code, country.name)}
                  >
                    <span>{getFlagEmoji(country.code)}</span>
                    <span>{country.name}</span>
                    <span className="text-muted-foreground text-xs ml-auto">{country.code}</span>
                  </button>
                ))
              )}
            </div>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-4 space-y-4">
          {/* Groups Section */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-sm font-medium text-foreground/80">Groups</h4>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 text-xs"
                onClick={() => setShowAddGroup(!showAddGroup)}
              >
                <Plus className="h-3 w-3 mr-1" />
                Add Group
              </Button>
            </div>

            {/* Add Group Form */}
            {showAddGroup && (
              <div className="mb-3 p-3 bg-muted/50 rounded-lg space-y-2">
                <Input
                  placeholder="Group name..."
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                  className="h-8 text-sm"
                  onKeyDown={(e) => e.key === 'Enter' && handleAddGroup()}
                />
                <div className="flex gap-1">
                  {GROUP_COLORS.map((c) => (
                    <button
                      key={c.value}
                      className="w-6 h-6 rounded-full border-2 flex items-center justify-center transition-transform hover:scale-110"
                      style={{
                        backgroundColor: c.value,
                        borderColor: newGroupColor === c.value ? 'white' : 'transparent',
                        boxShadow: newGroupColor === c.value ? `0 0 0 2px ${c.value}` : 'none',
                      }}
                      onClick={() => setNewGroupColor(c.value)}
                      title={c.name}
                    >
                      {newGroupColor === c.value && <Check className="h-3 w-3 text-white" />}
                    </button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <Button size="sm" className="h-7 text-xs flex-1" onClick={handleAddGroup}>
                    Create
                  </Button>
                  <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setShowAddGroup(false)}>
                    Cancel
                  </Button>
                </div>
              </div>
            )}

            {/* Group List */}
            {editGroups.length === 0 && !showAddGroup && (
              <p className="text-xs text-muted-foreground mb-3">No groups yet. Countries will be red by default.</p>
            )}

            {groupedCountries.map(({ group, countries, count }) => (
              <div key={group.id} className="mb-3">
                {editingGroupId === group.id ? (
                  <div className="p-2 bg-muted/50 rounded-lg space-y-2 mb-2">
                    <Input
                      value={editGroupName}
                      onChange={(e) => setEditGroupName(e.target.value)}
                      className="h-7 text-sm"
                    />
                    <div className="flex gap-1">
                      {GROUP_COLORS.map((c) => (
                        <button
                          key={c.value}
                          className="w-5 h-5 rounded-full border-2 flex items-center justify-center"
                          style={{
                            backgroundColor: c.value,
                            borderColor: editGroupColor === c.value ? 'white' : 'transparent',
                            boxShadow: editGroupColor === c.value ? `0 0 0 2px ${c.value}` : 'none',
                          }}
                          onClick={() => setEditGroupColor(c.value)}
                        >
                          {editGroupColor === c.value && <Check className="h-2 w-2 text-white" />}
                        </button>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" className="h-6 text-xs flex-1" onClick={saveEditGroup}>Save</Button>
                      <Button size="sm" variant="outline" className="h-6 text-xs" onClick={() => setEditingGroupId(null)}>Cancel</Button>
                    </div>
                  </div>
                ) : (
                  <div
                    className="flex items-center gap-2 p-2 rounded-lg hover:bg-muted/50 group"
                  >
                    <div className="w-4 h-4 rounded-full flex-shrink-0" style={{ backgroundColor: group.color }} />
                    <span className="text-sm font-medium flex-1">{group.name}</span>
                    <span className="text-xs text-muted-foreground">{count}</span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 opacity-0 group-hover:opacity-100 [@media(hover:none)]:opacity-100"
                      onClick={() => startEditGroup(group)}
                    >
                      <Pencil className="h-3 w-3" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 opacity-0 group-hover:opacity-100 text-red-400 [@media(hover:none)]:opacity-100"
                      onClick={() => handleRemoveGroup(group.id)}
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                )}

                {/* Countries in this group */}
                {countries.map(({ row, regions }) => (
                  <CountryItemEdit
                    key={rowKey(row)}
                    country={row}
                    regions={regions}
                    groups={editGroups}
                    onRemove={handleRemove}
                    onUpdateGroup={handleUpdateCountryGroup}
                    onUpdateNotes={handleUpdateNotes}
                  />
                ))}
              </div>
            ))}
          </div>

          {/* Ungrouped Countries */}
          {ungroupedCountries.length > 0 && (
            <div>
              <h4 className="text-sm font-medium text-foreground/80 mb-2">
                {editGroups.length > 0 ? 'Ungrouped' : 'Countries'}
              </h4>
              {ungroupedCountries.map(({ row, regions }) => (
                <CountryItemEdit
                  key={rowKey(row)}
                  country={row}
                  regions={regions}
                  groups={editGroups}
                  onRemove={handleRemove}
                  onUpdateGroup={handleUpdateCountryGroup}
                  onUpdateNotes={handleUpdateNotes}
                />
              ))}
            </div>
          )}

          {editSelections.length === 0 && (
            <p className="text-center text-muted-foreground text-sm py-4">Click countries on the globe to add them</p>
          )}
        </div>
      </ScrollArea>

      <div className="p-4 border-t border-border">
        <Button className="w-full" onClick={onSave} disabled={isSaving || !hasChanges}>
          {isSaving ? 'Saving...' : hasChanges ? 'Save changes' : 'No changes to save'}
        </Button>
      </div>

      {/* List Details Dialog */}
      <Dialog open={showDescriptionDialog} onOpenChange={setShowDescriptionDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit list details</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground/80">Name</label>
              <Input
                value={nameValue}
                onChange={(e) => setNameValue(e.target.value)}
                placeholder="List name"
                className="text-sm"
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground/80">Description</label>
              <Textarea
                placeholder="Add a description for this list..."
                value={descriptionValue}
                onChange={(e) => setDescriptionValue(e.target.value)}
                className="min-h-[100px] text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setShowDescriptionDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveListDetails}>
              Save
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Share Dialog */}
      <Dialog open={showShareDialog} onOpenChange={setShowShareDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Share list</DialogTitle>
          </DialogHeader>
          <div className="space-y-5 pt-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="share-public" className="cursor-pointer flex-1">
                <div>
                  <span className="text-sm font-medium text-foreground">Public</span>
                  <p className="text-xs text-muted-foreground font-normal">Anyone with the link can view</p>
                </div>
              </Label>
              <Switch
                id="share-public"
                checked={isPublic}
                onCheckedChange={async (checked) => {
                  const updates: { is_public: boolean; is_discoverable?: boolean } = { is_public: checked }
                  if (!checked) updates.is_discoverable = false
                  try {
                    const response = await fetch(`/api/lists/${selectedList.id}`, {
                      method: 'PATCH',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify(updates),
                    })
                    if (!response.ok) throw new Error()
                    const data = await response.json()
                    setIsPublic(data.list.is_public)
                    setIsDiscoverable(data.list.is_discoverable)
                    setSlug(data.list.slug)
                  } catch {
                    toast({ title: 'Error', description: 'Failed to update visibility', variant: 'destructive' })
                  }
                }}
              />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="share-discoverable" className="cursor-pointer flex-1">
                <div>
                  <span className="text-sm font-medium text-foreground">Discoverable</span>
                  <p className="text-xs text-muted-foreground font-normal">Appears on the public browse page</p>
                </div>
              </Label>
              <Switch
                id="share-discoverable"
                checked={isDiscoverable}
                disabled={!isPublic}
                onCheckedChange={async (checked) => {
                  try {
                    const response = await fetch(`/api/lists/${selectedList.id}`, {
                      method: 'PATCH',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ is_discoverable: checked }),
                    })
                    if (!response.ok) throw new Error()
                    const data = await response.json()
                    setIsDiscoverable(data.list.is_discoverable)
                  } catch {
                    toast({ title: 'Error', description: 'Failed to update visibility', variant: 'destructive' })
                  }
                }}
              />
            </div>
            <ShareLink listId={selectedList.id} listName={nameValue} isPublic={isPublic} slug={slug} onSlugChange={setSlug} />
          </div>
        </DialogContent>
      </Dialog>
    </SidePanel>
  )
}

// Country item for edit panel
interface CountryItemEditProps {
  country: UnsavedCountrySelection
  /** Regions of this country in the list (e.g. US states), shown nested. */
  regions?: UnsavedCountrySelection[]
  groups: CountryGroup[]
  onRemove: (key: string) => void
  onUpdateGroup: (key: string, groupId: string | null) => void
  onUpdateNotes: (key: string, notes: string) => void
}

function CountryItemEdit({ country, regions = [], groups, onRemove, onUpdateGroup, onUpdateNotes }: CountryItemEditProps) {
  const [showGroupSelect, setShowGroupSelect] = useState(false)
  const [showNotesDialog, setShowNotesDialog] = useState(false)
  const [notesValue, setNotesValue] = useState(country.notes)
  const key = rowKey(country)
  const isRegion = !!country.region_code

  const handleSaveNotes = () => {
    onUpdateNotes(key, notesValue)
    setShowNotesDialog(false)
  }

  return (
    <div
      className={isRegion ? 'bg-card rounded-md p-1.5 mt-1.5' : 'bg-muted/50 rounded-lg p-2.5 ml-2 mb-2'}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <FlagBadge countryCode={country.country_code} regionCode={country.region_code} color={country.color} />
          <span className="font-medium text-foreground text-sm truncate" title={country.country_name}>{country.country_name}</span>
          {regions.length > 0 && (
            <span className="text-xs text-muted-foreground shrink-0">{regionNoun(country.country_code, regions.length)}</span>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <Button
            variant="ghost"
            size="icon"
            className={`h-6 w-6 ${country.notes ? 'text-amber-500' : 'text-muted-foreground'}`}
            onClick={() => { setNotesValue(country.notes); setShowNotesDialog(true) }}
            title="Edit notes"
          >
            <MessageSquare className="h-4 w-4" />
          </Button>
          {groups.length > 0 && (
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6 text-muted-foreground"
              onClick={() => setShowGroupSelect(!showGroupSelect)}
              title="Change group"
            >
              <div
                className="w-4 h-4 rounded-full border-2 border-border"
                style={{ backgroundColor: country.color }}
              />
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6 text-muted-foreground hover:text-red-400"
            onClick={() => onRemove(key)}
            title={!isRegion && REGION_COUNTRIES[country.country_code] ? `Remove ${country.country_name} and all its ${REGION_COUNTRIES[country.country_code].noun[1]}` : 'Remove'}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Notes preview */}
      {country.notes && (
        <p className="text-xs text-muted-foreground mt-1 truncate">{country.notes}</p>
      )}

      {/* Group selector */}
      {showGroupSelect && groups.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-2">
          <button
            className={`px-2 py-1 text-xs rounded border ${!country.group_id ? 'border-blue-500 bg-blue-500/10' : 'border-border'}`}
            onClick={() => { onUpdateGroup(key, null); setShowGroupSelect(false) }}
          >
            None
          </button>
          {groups.map((g) => (
            <button
              key={g.id}
              className={`px-2 py-1 text-xs rounded border flex items-center gap-1 ${country.group_id === g.id ? 'border-foreground bg-muted' : 'border-border'}`}
              onClick={() => { onUpdateGroup(key, g.id); setShowGroupSelect(false) }}
            >
              <div className="w-2 h-2 rounded-full" style={{ backgroundColor: g.color }} />
              {g.name}
            </button>
          ))}
        </div>
      )}

      {/* Notes dialog */}
      <Dialog open={showNotesDialog} onOpenChange={setShowNotesDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <span className="text-xl">{getFlagEmoji(country.country_code)}</span>
              {country.country_name}
            </DialogTitle>
          </DialogHeader>
          <Textarea
            placeholder="Add notes about this country..."
            value={notesValue}
            onChange={(e) => setNotesValue(e.target.value)}
            className="min-h-[120px] text-sm"
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setShowNotesDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveNotes}>
              Save notes
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Regions (US states), each with its own notes and group */}
      {regions.map((region) => (
        <CountryItemEdit
          key={rowKey(region)}
          country={region}
          groups={groups}
          onRemove={onRemove}
          onUpdateGroup={onUpdateGroup}
          onUpdateNotes={onUpdateNotes}
        />
      ))}
    </div>
  )
}

/** In the group popup: what a group already has of a country, e.g. "3 states" or "whole country". */
function PickedCount({ list, countryCode, groupId }: { list: UnsavedCountrySelection[]; countryCode: string; groupId: string | null }) {
  const rows = list.filter(s => s.country_code === countryCode && (s.group_id ?? null) === groupId)
  if (rows.length === 0) return null
  const regions = rows.filter(s => s.region_code).length
  return <span className="ml-auto text-xs text-muted-foreground">{regions > 0 ? regionNoun(countryCode, regions) : 'whole country'}</span>
}


function getInitials(name: string | null | undefined): string {
  if (!name) return 'U'
  return name
    .split(' ')
    .map(n => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)
}
