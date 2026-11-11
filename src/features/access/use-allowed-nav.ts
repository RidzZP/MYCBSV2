import { useMemo } from 'react'
import { sidebarData } from '@/components/layout/data/sidebar-data'
import { filterNavGroups } from './data/catalog'
import { cardMenus, useCurrentAccess } from './data/store'

/**
 * Sidebar / command-menu groups limited to the active card. Without a
 * session (e.g. isolated component tests) the full navigation is returned;
 * routes are still protected by the `_authenticated` guard.
 */
export function useAllowedNavGroups() {
  const { user, workspace } = useCurrentAccess()
  return useMemo(() => {
    if (!user) return sidebarData.navGroups
    return filterNavGroups(sidebarData.navGroups, new Set(cardMenus(workspace)))
  }, [user, workspace])
}

export function initialsOf(name = '') {
  const parts = name.split(/\s+/).filter(Boolean).slice(0, 2)
  return parts.map((p) => p.charAt(0).toUpperCase()).join('') || 'U'
}
