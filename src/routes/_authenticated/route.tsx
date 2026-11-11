import { createFileRoute, redirect } from '@tanstack/react-router'
import { isPathAllowed } from '@/features/access/data/catalog'
import { cardMenus, getAccessSnapshot } from '@/features/access/data/store'
import { AuthenticatedLayout } from '@/components/layout/authenticated-layout'

export const Route = createFileRoute('/_authenticated')({
  beforeLoad: ({ location }) => {
    const { user, workspace } = getAccessSnapshot()
    if (!user) {
      throw redirect({ to: '/sign-in', search: { redirect: location.href } })
    }
    // A card must be chosen before entering the dashboard.
    if (!workspace) throw redirect({ to: '/workspaces' })
    if (!isPathAllowed(location.pathname, cardMenus(workspace))) {
      throw redirect({ to: '/403' })
    }
  },
  component: AuthenticatedLayout,
})
