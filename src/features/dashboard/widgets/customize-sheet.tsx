import { RotateCcw } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { type WidgetMeta, widgetDepartments } from './meta'

const kindLabel = { kpi: 'Stat', chart: 'Chart', list: 'List' } as const

/** Checkbox picker of the widgets the active card is allowed to show. */
export function CustomizeSheet({
  open,
  onOpenChange,
  available,
  selected,
  onChange,
  onReset,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  available: WidgetMeta[]
  selected: string[]
  onChange: (ids: string[]) => void
  onReset: () => void
}) {
  const sel = new Set(selected)
  const setMany = (ids: string[], on: boolean) => {
    const next = new Set(sel)
    ids.forEach((id) => (on ? next.add(id) : next.delete(id)))
    onChange(available.map((m) => m.id).filter((id) => next.has(id)))
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className='flex w-full flex-col gap-0 sm:max-w-md'>
        <SheetHeader className='border-b'>
          <SheetTitle>Customize Widgets</SheetTitle>
          <SheetDescription>
            {selected.length} of {available.length} widgets shown
          </SheetDescription>
        </SheetHeader>
        <div className='flex-1 overflow-y-auto'>
          {widgetDepartments.map((dept) => {
            const items = available.filter((m) => m.department === dept)
            if (!items.length) return null
            const ids = items.map((m) => m.id)
            const on = ids.filter((id) => sel.has(id)).length
            return (
              <section key={dept} className='border-b last:border-b-0'>
                <label className='flex items-center gap-2 bg-muted/50 px-4 py-2 text-xs font-semibold tracking-wide uppercase'>
                  <Checkbox
                    checked={
                      on === 0
                        ? false
                        : on === ids.length
                          ? true
                          : 'indeterminate'
                    }
                    onCheckedChange={(v) => setMany(ids, v === true)}
                    aria-label={`Select all ${dept}`}
                  />
                  {dept}
                </label>
                <ul className='divide-y'>
                  {items.map((m) => (
                    <li key={m.id}>
                      <label className='flex items-center gap-3 px-4 py-2 text-sm'>
                        <Checkbox
                          checked={sel.has(m.id)}
                          onCheckedChange={(v) => setMany([m.id], v === true)}
                          aria-label={m.title}
                        />
                        <span className='flex-1'>{m.title}</span>
                        <Badge variant='outline' className='font-normal'>
                          {kindLabel[m.kind]}
                        </Badge>
                      </label>
                    </li>
                  ))}
                </ul>
              </section>
            )
          })}
          {available.length === 0 && (
            <p className='p-6 text-center text-sm text-muted-foreground'>
              No widget is available for this card.
            </p>
          )}
        </div>
        <SheetFooter className='flex-row justify-between border-t'>
          <Button variant='outline' onClick={onReset}>
            <RotateCcw /> Reset to default
          </Button>
          <Button onClick={() => onOpenChange(false)}>Done</Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
