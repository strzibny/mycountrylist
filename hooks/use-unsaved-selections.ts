"use client"

import { useState, useEffect, useCallback } from 'react'
import { UnsavedCountrySelection, CountryGroup } from '@/types/database'
import { rowKey } from '@/lib/regions'
import {
  addSelection, ensureRegionParents, hasSelection, removeGroupSelections, removeSelection, setSelectionGroup, updateSelection,
  addCountryToGroup, toggleCountryGroup, type SelectionTarget, withDerivedColors,
} from '@/lib/selections'

const STORAGE_KEY = 'unsaved_country_selections'
const GROUPS_STORAGE_KEY = 'unsaved_country_groups'

export function useUnsavedSelections() {
  const [selections, setSelections] = useState<UnsavedCountrySelection[]>([])
  const [groups, setGroups] = useState<CountryGroup[]>([])
  const [isHydrated, setIsHydrated] = useState(false)

  // Load from localStorage on mount
  useEffect(() => {
    try {
      const storedGroups = localStorage.getItem(GROUPS_STORAGE_KEY)
      const parsedGroups: CountryGroup[] = storedGroups ? JSON.parse(storedGroups) : []
      if (storedGroups) {
        setGroups(parsedGroups)
      }
      const storedSelections = localStorage.getItem(STORAGE_KEY)
      if (storedSelections) {
        const parsed: UnsavedCountrySelection[] = JSON.parse(storedSelections)
        // Selections stored by older versions may have colors of their own (e.g. the old
        // blue default), and states stored before they were picked per group need their
        // country in their group
        setSelections(ensureRegionParents(withDerivedColors(parsed, parsedGroups)))
      }
    } catch (error) {
      console.error('Error loading unsaved data:', error)
    }
    setIsHydrated(true)
  }, [])

  // Save selections to localStorage when they change
  useEffect(() => {
    if (!isHydrated) return

    try {
      if (selections.length > 0) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(selections))
      } else {
        localStorage.removeItem(STORAGE_KEY)
      }
    } catch (error) {
      console.error('Error saving unsaved selections:', error)
    }
  }, [selections, isHydrated])

  // Save groups to localStorage when they change
  useEffect(() => {
    if (!isHydrated) return

    try {
      if (groups.length > 0) {
        localStorage.setItem(GROUPS_STORAGE_KEY, JSON.stringify(groups))
      } else {
        localStorage.removeItem(GROUPS_STORAGE_KEY)
      }
    } catch (error) {
      console.error('Error saving groups:', error)
    }
  }, [groups, isHydrated])

  // Group management
  const addGroup = useCallback((name: string, color: string) => {
    const newGroup: CountryGroup = {
      id: crypto.randomUUID(),
      name,
      color,
    }
    setGroups(prev => [...prev, newGroup])
    return newGroup
  }, [])

  const updateGroup = useCallback((groupId: string, name: string, color: string) => {
    setGroups(prev => prev.map(g => g.id === groupId ? { ...g, name, color } : g))
    // Update color for all countries in this group
    setSelections(prev => prev.map(c => c.group_id === groupId ? { ...c, color } : c))
  }, [])

  const removeGroup = useCallback((groupId: string) => {
    setGroups(prev => prev.filter(g => g.id !== groupId))
    // Remove all countries in this group (a removed country takes its regions along)
    setSelections(prev => removeGroupSelections(prev, groupId))
  }, [])

  // Selection management. Keys are rowKey()s: 'FR@<group>', 'US-TX@<group>' (see lib/regions.ts)
  const addTarget = useCallback((target: SelectionTarget, groupId: string | null = null) => {
    const group = groupId ? groups.find(g => g.id === groupId) ?? null : null
    setSelections(prev => addSelection(prev, target, group))
  }, [groups])

  /** Add a country to a group, or as ungrouped (see addCountryToGroup). */
  const addCountry = useCallback((countryCode: string, countryName: string, groupId: string | null = null) => {
    const group = groupId ? groups.find(g => g.id === groupId) ?? null : null
    setSelections(prev => addCountryToGroup(prev, { countryCode, countryName }, group))
  }, [groups])

  /** Put a country in a group or take it out of it (see toggleCountryGroup). */
  const toggleGroup = useCallback((countryCode: string, countryName: string, groupId: string | null) => {
    const group = groupId ? groups.find(g => g.id === groupId) ?? null : null
    setSelections(prev => toggleCountryGroup(prev, { countryCode, countryName }, group))
  }, [groups])

  /** Removing a country also removes its regions in the same group. */
  const removeCountry = useCallback((key: string) => {
    setSelections(prev => removeSelection(prev, key))
  }, [])

  const updateNotes = useCallback((key: string, notes: string) => {
    setSelections(prev => updateSelection(prev, key, { notes }))
  }, [])

  const updateCountryGroup = useCallback((key: string, groupId: string | null) => {
    const group = groupId ? groups.find(g => g.id === groupId) ?? null : null
    setSelections(prev => setSelectionGroup(prev, key, group))
  }, [groups])

  const clearSelections = useCallback(() => {
    setSelections([])
    setGroups([])
    try {
      localStorage.removeItem(STORAGE_KEY)
      localStorage.removeItem(GROUPS_STORAGE_KEY)
    } catch (error) {
      console.error('Error clearing unsaved data:', error)
    }
  }, [])

  /** Put back what clearSelections() took away (Undo after discarding). */
  const restoreSelections = useCallback((saved: UnsavedCountrySelection[], savedGroups: CountryGroup[]) => {
    setSelections(saved)
    setGroups(savedGroups)
  }, [])

  const isSelected = useCallback((key: string) => hasSelection(selections, key), [selections])

  const getCountryGroup = useCallback((key: string) => {
    const selection = selections.find(c => rowKey(c) === key)
    if (!selection?.group_id) return null
    return groups.find(g => g.id === selection.group_id) || null
  }, [selections, groups])

  return {
    selections,
    groups,
    addGroup,
    updateGroup,
    removeGroup,
    addTarget,
    addCountry,
    toggleGroup,
    removeCountry,
    updateNotes,
    updateCountryGroup,
    clearSelections,
    restoreSelections,
    isSelected,
    getCountryGroup,
    isHydrated,
  }
}
