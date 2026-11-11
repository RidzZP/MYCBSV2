import { useAccessStore } from '@/features/access/data/store'
import { Kpi, StatRow, WidgetCard } from './primitives'
import { type WidgetComponents } from './types'

function UsersCards() {
  const users = useAccessStore((s) => s.users)
  const cards = useAccessStore((s) => s.workspaces)
  const active = users.filter((u) => u.isActive)
  return (
    <WidgetCard id='ad-users-cards' to='/admin/access-management'>
      <Kpi value={active.length} label='Active users' />
      <StatRow
        items={[
          {
            label: 'Inactive',
            value: users.length - active.length,
            tone: 'muted',
          },
          {
            label: 'Masters',
            value: users.filter((u) => u.isMaster).length,
            tone: 'info',
          },
          {
            label: 'Active cards',
            value: cards.filter((c) => c.isActive).length,
            tone: 'success',
          },
        ]}
      />
    </WidgetCard>
  )
}

export const adminWidgets: WidgetComponents = {
  'ad-users-cards': UsersCards,
}
