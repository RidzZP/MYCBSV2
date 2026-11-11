import { useMemo } from 'react'
import { RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { widgetDepartments } from '@/features/dashboard/widgets/meta'
import {
  availableWidgets,
  cardDefaultWidgetIds,
} from '@/features/dashboard/widgets/policy'
import { type Workspace, useAccessStore } from '../data/store'

/**
 * Default dashboard widgets of a card — what its users see before they
 * customize. Only widgets the (draft) card is allowed to pick are listed.
 */
export function DefaultWidgetsPicker({
  card,
  onChange,
}: {
  card: Workspace
  onChange: (ids: string[] | undefined) => void
}) {
  const policies = useAccessStore((s) => s.widgetPolicies)
  const available = useMemo(
    () => availableWidgets(card, policies),
    [card, policies]
  )
  const selected = new Set(cardDefaultWidgetIds(card, available))

  const set = (id: string, on: boolean) => {
    const next = new Set(selected)
    if (on) next.add(id)
    else next.delete(id)
    onChange(available.map((m) => m.id).filter((x) => next.has(x)))
  }

  return (
    <div className='space-y-2'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <Label>
          Default Dashboard Widgets{' '}
          <span className='font-normal text-muted-foreground'>
            ({selected.size} of {available.length})
          </span>
        </Label>
        <Button
          type='button'
          variant='ghost'
          size='sm'
          disabled={!card.defaultWidgets}
          onClick={() => onChange(undefined)}
        >
          <RotateCcw /> Use system defaults
        </Button>
      </div>
      <div className='max-h-60 space-y-3 overflow-y-auto rounded-md border p-3'>
        {available.length === 0 && (
          <p className='text-center text-sm text-muted-foreground'>
            Select menus first — widgets follow the menus and the widget access
            rules.
          </p>
        )}
        {widgetDepartments.map((dept) => {
          const items = available.filter((m) => m.department === dept)
          if (!items.length) return null
          return (
            <div key={dept}>
              <div className='mb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase'>
                {dept}
              </div>
              <div className='grid gap-x-4 gap-y-1 sm:grid-cols-2'>
                {items.map((m) => (
                  <label key={m.id} className='flex items-center gap-2 text-sm'>
                    <Checkbox
                      checked={selected.has(m.id)}
                      onCheckedChange={(v) => set(m.id, v === true)}
                      aria-label={`Default widget ${m.title}`}
                    />
                    {m.title}
                  </label>
                ))}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
