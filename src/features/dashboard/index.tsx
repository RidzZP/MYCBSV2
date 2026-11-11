import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import {
  ChevronDown,
  ChevronRight,
  LayoutGrid,
  SlidersHorizontal,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useSimulatedLoading } from '@/hooks/use-simulated-loading'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { cardColors, cardIcons } from '@/features/access/data/appearance'
import { summarizeMenus } from '@/features/access/data/catalog'
import { cardMenus, useCurrentAccess } from '@/features/access/data/store'
import { SkedPage } from '@/features/flight-sked/components/sked-page'
import { CustomizeSheet } from './widgets/customize-sheet'
import { widgetById } from './widgets/meta'
import { widgetComponents } from './widgets/registry'
import { useDashboardWidgets } from './widgets/use-dashboard-widgets'

/** Card dashboard: only the menus / submenus granted by the active card. */
export function Dashboard() {
  const { user, workspace, cards } = useCurrentAccess()
  const loading = useSimulatedLoading(`dashboard-${workspace?.id}`, 400)
  const menus = summarizeMenus(cardMenus(workspace))
  const color = workspace ? cardColors[workspace.color] : cardColors.slate
  const Icon = workspace ? cardIcons[workspace.icon] : LayoutGrid
  const leafCount = menus.reduce((s, m) => s + m.leaves.length, 0)
  const widgets = useDashboardWidgets()
  const [customizing, setCustomizing] = useState(false)
  const [quickOpen, setQuickOpen] = useState(false)

  return (
    <SkedPage
      title='Dashboard'
      actions={
        <div className='flex flex-wrap gap-2'>
          <Button
            variant='outline'
            size='sm'
            onClick={() => setCustomizing(true)}
          >
            <SlidersHorizontal /> Customize Widgets
          </Button>
          {cards.length > 1 && (
            <Button variant='outline' size='sm' asChild>
              <Link to='/workspaces'>
                <LayoutGrid /> Switch Workspace
              </Link>
            </Button>
          )}
        </div>
      }
    >
      <Card className='gap-0 py-0'>
        <CardContent className='flex flex-wrap items-center gap-4 p-4'>
          <div
            className={cn(
              'flex size-12 items-center justify-center rounded-lg text-white',
              color.solid
            )}
          >
            <Icon className='size-6' />
          </div>
          <div className='min-w-0 flex-1'>
            <div className='text-lg font-semibold'>{workspace?.name}</div>
            <div className='text-sm text-muted-foreground'>
              {workspace?.description}
            </div>
          </div>
          <div className='flex gap-6 text-center'>
            <Stat label='Menus' value={menus.length} />
            <Stat label='Submenus' value={leafCount} />
            <Stat label='Signed in as' value={user?.username ?? '-'} />
          </div>
        </CardContent>
      </Card>

      {/* ===== Widgets ===== */}
      {widgets.selected.length === 0 ? (
        <div className='flex flex-col items-center gap-2 rounded-xl border border-dashed p-10 text-center'>
          <SlidersHorizontal className='size-6 text-muted-foreground' />
          <p className='font-medium'>No widget selected</p>
          <p className='text-sm text-muted-foreground'>
            {widgets.available.length
              ? 'Choose the widgets you want to see on this dashboard.'
              : 'No widget is available for this card yet.'}
          </p>
          {widgets.available.length > 0 && (
            <Button size='sm' onClick={() => setCustomizing(true)}>
              Customize Widgets
            </Button>
          )}
        </div>
      ) : (
        <div className='grid grid-flow-dense gap-4 sm:grid-cols-2 xl:grid-cols-4'>
          {widgets.selected.map((id) => {
            const Widget = widgetComponents[id]
            const meta = widgetById(id)
            if (!Widget || !meta) return null
            return (
              <div
                key={id}
                className={meta.size === 'md' ? 'sm:col-span-2' : undefined}
              >
                <Widget />
              </div>
            )
          })}
        </div>
      )}

      {/* ===== Quick access to the card's menus ===== */}
      <button
        type='button'
        onClick={() => setQuickOpen((v) => !v)}
        className='flex items-center gap-2 self-start text-sm font-semibold'
        aria-expanded={quickOpen}
      >
        <ChevronDown
          className={cn(
            'size-4 transition-transform',
            !quickOpen && '-rotate-90'
          )}
        />
        Quick Access
        <span className='font-normal text-muted-foreground'>
          ({menus.length} menus)
        </span>
      </button>
      {!quickOpen ? null : loading ? (
        <div className='grid gap-4 sm:grid-cols-2 xl:grid-cols-3'>
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className='space-y-3 rounded-xl border bg-card p-4'>
              <Skeleton className='h-5 w-1/3' />
              {Array.from({ length: 4 }).map((__, j) => (
                <Skeleton key={j} className='h-4 w-2/3' />
              ))}
            </div>
          ))}
        </div>
      ) : (
        <div className='grid gap-4 sm:grid-cols-2 xl:grid-cols-3'>
          {menus.map((m) => (
            <Card
              key={`${m.group}-${m.title}`}
              className='gap-0 py-0'
              data-testid='dashboard-menu'
            >
              <CardHeader className='flex flex-row items-center gap-2 border-b bg-muted/60 px-4 py-3'>
                {m.icon && (
                  <span
                    className={cn(
                      'flex size-7 items-center justify-center rounded-md',
                      color.soft
                    )}
                  >
                    <m.icon className='size-4' />
                  </span>
                )}
                <CardTitle className='text-sm font-semibold'>
                  {m.title}
                </CardTitle>
                <span className='ms-auto text-xs text-muted-foreground'>
                  {m.group}
                </span>
              </CardHeader>
              <CardContent className='p-2'>
                <ul>
                  {m.leaves.map((l) => (
                    <li key={l.url}>
                      <Link
                        to={l.url}
                        className='flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-table-hover'
                      >
                        <ChevronRight className='size-3.5 text-muted-foreground' />
                        {l.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <CustomizeSheet
        open={customizing}
        onOpenChange={setCustomizing}
        available={widgets.available}
        selected={widgets.selected}
        onChange={widgets.setSelected}
        onReset={widgets.resetToDefault}
      />
    </SkedPage>
  )
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <div className='text-lg font-semibold tabular-nums'>{value}</div>
      <div className='text-xs text-muted-foreground'>{label}</div>
    </div>
  )
}
