import { createFileRoute, redirect } from '@tanstack/react-router'
import { getAccessSnapshot, useAccessStore } from '@/features/access/data/store'
import { Workspaces } from '@/features/access/workspaces'

export const Route = createFileRoute('/workspaces')({
  beforeLoad: ({ location }) => {
    const { user, cards } = getAccessSnapshot()
    if (!user) {
      throw redirect({ to: '/sign-in', search: { redirect: location.href } })
    }
    // Only one card: nothing to choose, go straight to its dashboard.
    if (cards.length === 1) {
      useAccessStore.getState().selectWorkspace(cards[0].id)
      throw redirect({ to: '/', replace: true })
    }
  },
  component: Workspaces,
})
