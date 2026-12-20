"use client"

import { useState, useMemo } from 'react'
import { X, Plus, Check, Pencil, Trash2, MessageSquare, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { UnsavedCountrySelection, CountryGroup, GROUP_COLORS } from '@/types/database'
import { countCountries, REGION_COUNTRIES, regionNoun, rowKey } from '@/lib/regions'
import { groupSection, searchCountries } from '@/lib/selections'
import { FlagBadge, getFlagEmoji } from '@/components/lists/flag-badge'

interface CountryPanelProps {
  selections: UnsavedCountrySelection[]
  groups: CountryGroup[]
  /** Keys: 'FR', 'US', 'US-TX'. Removing a country also removes its regions. */
  onRemove: (key: string) => void
  onUpdateNotes: (key: string, notes: string) => void
  onUpdateCountryGroup: (key: string, groupId: string | null) => void
  onAddGroup: (name: string, color: string) => CountryGroup
  onUpdateGroup: (groupId: string, name: string, color: string) => void
  onRemoveGroup: (groupId: string) => void
  onAddCountry?: (countryCode: string, countryName: string) => void
  /** The group picked on the left: "Add country" adds to it (none: ungrouped). */
  addToGroup?: CountryGroup | null
  onSave?: () => void
  showSaveButton?: boolean
  isSaving?: boolean
  className?: string
}

export function CountryPanel({
  selections,
  groups,
  onRemove,
  onUpdateNotes,
  onUpdateCountryGroup,
  onAddGroup,
  onUpdateGroup,
  onRemoveGroup,
  onAddCountry,
  addToGroup = null,
  onSave,
  showSaveButton = true,
  isSaving = false,
  className = '',
}: CountryPanelProps) {
  const [showAddGroup, setShowAddGroup] = useState(false)
  const [newGroupName, setNewGroupName] = useState('')
  const [newGroupColor, setNewGroupColor] = useState<string>(GROUP_COLORS[0].value)
  const [showAddCountry, setShowAddCountry] = useState(false)
  const [countrySearch, setCountrySearch] = useState('')

  // Countries not yet in the group picked on the left (or, on "All", not in the list)
  const availableCountries = useMemo(
    () => searchCountries(selections, addToGroup?.id ?? null, countrySearch),
    [selections, addToGroup, countrySearch],
  )
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null)
  const [editGroupName, setEditGroupName] = useState('')
  const [editGroupColor, setEditGroupColor] = useState('')

  const handleAddGroup = () => {
    if (newGroupName.trim()) {
      onAddGroup(newGroupName.trim(), newGroupColor)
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
      onUpdateGroup(editingGroupId, editGroupName.trim(), editGroupColor)
      setEditingGroupId(null)
    }
  }

  // Sections per group; a country with regions (US) appears in every group one of its
  // regions is in, with just that group's regions nested under it
  const ungroupedCountries = groupSection(selections, null)
  const groupedCountries = groups.map(group => {
    const countries = groupSection(selections, group.id)
    return { group, countries, count: countries.length }
  })

  if (selections.length === 0 && groups.length === 0) {
    return (
      <div className={`flex flex-col items-center justify-center p-6 text-center ${className}`}>
        <div className="text-muted-foreground mb-2">
          <svg className="w-12 h-12 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>
        <p className="text-muted-foreground text-sm">Click on countries to select them</p>
      </div>
    )
  }

  return (
    <div className={`flex flex-col h-full ${className}`}>
      <div className="flex items-center justify-between px-4 py-3 border-b border-border">
        <h3 className="font-medium text-foreground">
          Selected ({countCountries(selections)})
        </h3>
        {onAddCountry && (
          <DropdownMenu open={showAddCountry} onOpenChange={setShowAddCountry}>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="h-7 text-xs">
                <Search className="h-3 w-3 mr-1" />
                {addToGroup ? (
                  <>
                    Add to
                    <span className="ml-1.5 w-2 h-2 rounded-full" style={{ backgroundColor: addToGroup.color }} />
                    <span className="ml-1 font-medium">{addToGroup.name}</span>
                  </>
                ) : 'Add country'}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-64 p-2" align="end">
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
                      onClick={() => {
                        onAddCountry(country.code, country.name)
                        setShowAddCountry(false)
                        setCountrySearch('')
                      }}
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
        )}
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
                      {newGroupColor === c.value && (
                        <Check className="h-3 w-3 text-white" />
                      )}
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
            {groups.length === 0 && !showAddGroup && (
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
                    <div
                      className="w-4 h-4 rounded-full flex-shrink-0"
                      style={{ backgroundColor: group.color }}
                    />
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
                      className="h-6 w-6 opacity-0 group-hover:opacity-100 [@media(hover:none)]:opacity-100 text-red-400"
                      onClick={() => onRemoveGroup(group.id)}
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                )}

                {/* Countries in this group */}
                {countries.map(({ row, regions }) => (
                  <CountryItem
                    key={rowKey(row)}
                    country={row}
                    regions={regions}
                    groups={groups}
                    onRemove={onRemove}
                    onUpdateNotes={onUpdateNotes}
                    onUpdateCountryGroup={onUpdateCountryGroup}
                  />
                ))}
              </div>
            ))}
          </div>

          {/* Ungrouped Countries */}
          {ungroupedCountries.length > 0 && (
            <div>
              <h4 className="text-sm font-medium text-foreground/80 mb-2">
                {groups.length > 0 ? 'Ungrouped' : 'Countries'}
              </h4>
              {ungroupedCountries.map(({ row, regions }) => (
                <CountryItem
                  key={rowKey(row)}
                  country={row}
                  regions={regions}
                  groups={groups}
                  onRemove={onRemove}
                  onUpdateNotes={onUpdateNotes}
                  onUpdateCountryGroup={onUpdateCountryGroup}
                />
              ))}
            </div>
          )}
        </div>
      </ScrollArea>

      {showSaveButton && onSave && (
        <div className="p-4 border-t border-border">
          <Button
            className="w-full"
            onClick={onSave}
            disabled={isSaving || selections.length === 0}
          >
            {isSaving ? 'Saving...' : 'Save list'}
          </Button>
        </div>
      )}
    </div>
  )
}

interface CountryItemProps {
  country: UnsavedCountrySelection
  /** Regions of this country in the selection (e.g. US states), shown nested. */
  regions?: UnsavedCountrySelection[]
  groups: CountryGroup[]
  onRemove: (key: string) => void
  onUpdateNotes: (key: string, notes: string) => void
  onUpdateCountryGroup: (key: string, groupId: string | null) => void
}

function CountryItem({ country, regions = [], groups, onRemove, onUpdateNotes, onUpdateCountryGroup }: CountryItemProps) {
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
            onClick={() => { onUpdateCountryGroup(key, null); setShowGroupSelect(false) }}
          >
            None
          </button>
          {groups.map((g) => (
            <button
              key={g.id}
              className={`px-2 py-1 text-xs rounded border flex items-center gap-1 ${country.group_id === g.id ? 'border-foreground bg-muted' : 'border-border'}`}
              onClick={() => { onUpdateCountryGroup(key, g.id); setShowGroupSelect(false) }}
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
        <CountryItem
          key={rowKey(region)}
          country={region}
          groups={groups}
          onRemove={onRemove}
          onUpdateNotes={onUpdateNotes}
          onUpdateCountryGroup={onUpdateCountryGroup}
        />
      ))}
    </div>
  )
}

