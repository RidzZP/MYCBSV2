import { useMemo } from 'react'
import {
  prefsKey,
  useAccessStore,
  useCurrentAccess,
} from '@/features/access/data/store'
import { availableWidgets, selectedWidgetIds } from './policy'

/** Widgets the active card may pick + the current user's selection. */
export function useDashboardWidgets() {
  const { user, workspace } = useCurrentAccess()
  const policies = useAccessStore((s) => s.widgetPolicies)
  const prefs = useAccessStore((s) => s.dashboardPrefs)
  const setPrefs = useAccessStore((s) => s.setDashboardPrefs)

  const key = user && workspace ? prefsKey(user.id, workspace.id) : ''
  const available = useMemo(
    () => availableWidgets(workspace, policies),
    [workspace, policies]
  )
  const selected = useMemo(
    () =>
      workspace ? selectedWidgetIds(workspace, available, prefs[key]) : [],
    [workspace, available, prefs, key]
  )

  return {
    available,
    selected,
    isCustomized: !!prefs[key],
    setSelected: (ids: string[]) => key && setPrefs(key, ids),
    resetToDefault: () => key && setPrefs(key, null),
  }
}
