import { useMemo, useState } from 'react'
import { Globe, Lock, Pencil, RotateCcw, Search } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { useSimulatedLoading } from '@/hooks/use-simulated-loading'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { ActiveToggle, RowActions } from '@/components/row-actions'
import {
  type WidgetMeta,
  widgetCatalog,
  widgetDepartments,
} from '@/features/dashboard/widgets/meta'
import { effectivePolicy } from '@/features/dashboard/widgets/policy'
import { TableSkeleton } from '@/features/flight-sked/components/sked-skeleton'
import { cardColors } from '../data/appearance'
import { menuCatalog } from '../data/catalog'
import {
  type WidgetPolicy,
  type Workspace,
  useAccessStore,
} from '../data/store'

const kindLabel = { kpi: 'Stat', chart: 'Chart', list: 'List' } as const

const menuLabel = new Map(
  menuCatalog.flatMap((g) =>
    g.menus.flatMap((m) =>
      m.leaves.map((l) => [
        l.url,
        l.title === m.title ? m.title : `${m.title} › ${l.title}`,
      ])
    )
  )
)

export function WidgetsTab() {
  const workspaces = useAccessStore((s) => s.workspaces)
  const policies = useAccessStore((s) => s.widgetPolicies)
  const setPolicy = useAccessStore((s) => s.setWidgetPolicy)
  const [query, setQuery] = useState('')
  const [dept, setDept] = useState('all')
  const [editing, setEditing] = useState<WidgetMeta | null>(null)
  const loading = useSimulatedLoading(`access-widgets-${query}-${dept}`, 300)

  // Cards that grant all menus always see every widget — not assignable.
  const assignable = workspaces.filter((w) => !w.allMenus)

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return widgetCatalog.filter(
      (m) =>
        (dept === 'all' || m.department === dept) &&
        (!q ||
          m.title.toLowerCase().includes(q) ||
          m.department.toLowerCase().includes(q))
    )
  }, [query, dept])

  const policyOf = (m: WidgetMeta) => effectivePolicy(m, policies, workspaces)

  const toggle = (m: WidgetMeta) => {
    const p = policyOf(m)
    const next: WidgetPolicy = {
      visibility: p.visibility === 'public' ? 'private' : 'public',
      cardIds: p.cardIds,
    }
    setPolicy(m.id, next)
    toast.success(
      `${m.title} is now ${next.visibility === 'public' ? 'public' : 'private'}.`
    )
  }

  return (
    <div className='space-y-3'>
      <div className='flex flex-wrap items-center gap-2'>
        <div className='relative w-full max-w-sm'>
          <Search className='absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground' />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder='Search widget…'
            className='ps-8'
          />
        </div>
        <Select value={dept} onValueChange={setDept}>
          <SelectTrigger className='w-48'>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value='all'>All departments</SelectItem>
            {widgetDepartments.map((d) => (
              <SelectItem key={d} value={d}>
                {d}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className='ms-auto text-xs text-muted-foreground'>
          <Globe className='me-1 inline size-3.5' />
          Public: every card can pick it ·{' '}
          <Lock className='me-1 inline size-3.5' />
          Private: only the selected cards
        </p>
      </div>

      {loading ? (
        <TableSkeleton rows={8} withToolbar={false} />
      ) : (
        <div className='rounded-md border'>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className='w-px border-e text-center'>
                  Action
                </TableHead>
                <TableHead>Widget</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Data Source</TableHead>
                <TableHead>Available To</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className='h-20 text-center text-muted-foreground'
                  >
                    No widget found.
                  </TableCell>
                </TableRow>
              )}
              {rows.map((m) => {
                const p = policyOf(m)
                const cards = assignable.filter((w) => p.cardIds.includes(w.id))
                return (
                  <TableRow key={m.id} data-testid='widget-row'>
                    <TableCell className='w-px border-e'>
                      <RowActions
                        toggle={
                          <ActiveToggle
                            active={p.visibility === 'public'}
                            activeLabel='Public'
                            inactiveLabel='Private'
                            onToggle={() => toggle(m)}
                          />
                        }
                      >
                        <Button
                          size='icon'
                          variant='ghost'
                          className='text-orange-500'
                          aria-label={`Edit ${m.title}`}
                          onClick={() => setEditing(m)}
                        >
                          <Pencil />
                        </Button>
                      </RowActions>
                    </TableCell>
                    <TableCell>
                      <div className='font-medium'>{m.title}</div>
                      <div className='flex items-center gap-1.5 text-xs text-muted-foreground'>
                        {kindLabel[m.kind]}
                        {policies[m.id] && (
                          <Badge
                            variant='outline'
                            className='h-4 px-1 text-[10px]'
                          >
                            custom
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>{m.department}</TableCell>
                    <TableCell className='max-w-56 text-xs whitespace-normal text-muted-foreground'>
                      {m.sourceMenus
                        .map((u) => menuLabel.get(u) ?? u)
                        .join(', ')}
                    </TableCell>
                    <TableCell className='max-w-md whitespace-normal'>
                      {p.visibility === 'public' ? (
                        <Badge className='bg-emerald-600 text-white dark:bg-emerald-700'>
                          <Globe /> All cards
                        </Badge>
                      ) : (
                        <div className='flex flex-wrap gap-1'>
                          {cards.map((w) => (
                            <Badge
                              key={w.id}
                              variant='secondary'
                              className={cn(
                                'font-normal',
                                cardColors[w.color].soft
                              )}
                            >
                              {w.name}
                            </Badge>
                          ))}
                          {cards.length === 0 && (
                            <span className='text-xs text-muted-foreground'>
                              Master cards only
                            </span>
                          )}
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {editing && (
        <PolicyDialog
          meta={editing}
          policy={policyOf(editing)}
          isCustom={!!policies[editing.id]}
          cards={assignable}
          onClose={() => setEditing(null)}
          onSave={(p) => {
            setPolicy(editing.id, p)
            toast.success(`${editing.title} access updated.`)
            setEditing(null)
          }}
          onReset={() => {
            setPolicy(editing.id, null)
            toast.success(`${editing.title} reset to default access.`)
            setEditing(null)
          }}
        />
      )}
    </div>
  )
}

function PolicyDialog({
  meta,
  policy,
  isCustom,
  cards,
  onClose,
  onSave,
  onReset,
}: {
  meta: WidgetMeta
  policy: WidgetPolicy
  isCustom: boolean
  cards: Workspace[]
  onClose: () => void
  onSave: (p: WidgetPolicy) => void
  onReset: () => void
}) {
  const [draft, setDraft] = useState<WidgetPolicy>(policy)
  const isPrivate = draft.visibility === 'private'

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className='sm:max-w-lg'>
        <DialogHeader>
          <DialogTitle>{meta.title}</DialogTitle>
          <DialogDescription>
            {meta.department} · choose who may add this widget to their
            dashboard.
          </DialogDescription>
        </DialogHeader>

        <RadioGroup
          value={draft.visibility}
          onValueChange={(v) =>
            setDraft({ ...draft, visibility: v as WidgetPolicy['visibility'] })
          }
          className='grid gap-2 sm:grid-cols-2'
        >
          {(
            [
              [
                'public',
                Globe,
                'Public',
                'All departments / cards can pick it',
              ],
              ['private', Lock, 'Private', 'Only the cards selected below'],
            ] as const
          ).map(([value, Icon, label, hint]) => (
            <Label
              key={value}
              htmlFor={`vis-${value}`}
              className={cn(
                'flex cursor-pointer items-start gap-3 rounded-md border p-3 font-normal',
                draft.visibility === value && 'border-primary bg-primary/5'
              )}
            >
              <RadioGroupItem
                value={value}
                id={`vis-${value}`}
                className='mt-0.5'
              />
              <span>
                <span className='flex items-center gap-1.5 font-medium'>
                  <Icon className='size-4' /> {label}
                </span>
                <span className='text-xs text-muted-foreground'>{hint}</span>
              </span>
            </Label>
          ))}
        </RadioGroup>

        <div className='space-y-2'>
          <Label>Cards</Label>
          <div
            className={cn(
              'grid max-h-64 gap-2 overflow-y-auto sm:grid-cols-2',
              !isPrivate && 'pointer-events-none opacity-50'
            )}
          >
            {cards.map((c) => (
              <label
                key={c.id}
                className='flex items-center gap-2 rounded-md border p-2 text-sm'
              >
                <Checkbox
                  checked={!isPrivate || draft.cardIds.includes(c.id)}
                  onCheckedChange={(v) =>
                    setDraft({
                      ...draft,
                      cardIds:
                        v === true
                          ? [...draft.cardIds, c.id]
                          : draft.cardIds.filter((x) => x !== c.id),
                    })
                  }
                  aria-label={c.name}
                />
                <span
                  className={cn('size-3 rounded-sm', cardColors[c.color].solid)}
                />
                <span className='truncate'>{c.name}</span>
              </label>
            ))}
          </div>
          <p className='text-xs text-muted-foreground'>
            Cards that grant all menus (e.g. Master) always see every widget.
          </p>
        </div>

        <DialogFooter className='sm:justify-between'>
          <Button variant='outline' onClick={onReset} disabled={!isCustom}>
            <RotateCcw /> Reset to default
          </Button>
          <div className='flex gap-2'>
            <Button variant='outline' onClick={onClose}>
              Cancel
            </Button>
            <Button variant='warning' onClick={() => onSave(draft)}>
              Update Access
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
