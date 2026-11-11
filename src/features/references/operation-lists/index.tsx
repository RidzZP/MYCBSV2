import { useMemo, useState } from 'react'
import { Eye, Pencil, Plus, Search, Send, X } from 'lucide-react'
import { toast } from 'sonner'
import { useScrollAfterLoad } from '@/hooks/use-scroll-after-load'
import { useSimulatedLoading } from '@/hooks/use-simulated-loading'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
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
import { ConfirmDialog } from '@/components/confirm-dialog'
import { rowActionsGrid } from '@/components/row-actions'
import {
  CommercialPage,
  TableSkeleton,
} from '@/features/commercial/components/commercial-page'
import { AirportCombobox } from '../components/airport-combobox'
import {
  fmtDateTime,
  nextRouteId,
  type OpListRoute,
  type OpListStatus,
  opListStatuses,
} from '../data/operation-lists'
import { referencesUser, useReferencesStore } from '../data/store'
import { RouteDialog } from './route-dialog'
import { StatusBadge } from './status-badge'

const ALL = '__all__'

type Filters = {
  dep: string
  arr: string
  status: string
  archived: boolean
}
const emptyFilters: Filters = { dep: '', arr: '', status: ALL, archived: false }

type DialogState =
  | { mode: 'new' }
  | { mode: 'update' | 'view'; route: OpListRoute }
  | null

/** OperationLists.aspx — operating list per route with approval flow. */
export function OperationLists() {
  const access = referencesUser.fOperationList
  const routes = useReferencesStore((s) => s.routes)
  const update = useReferencesStore((s) => s.update)

  const [draft, setDraft] = useState<Filters>(emptyFilters)
  const [filters, setFilters] = useState<Filters>(emptyFilters)
  const [nonce, setNonce] = useState(0)
  const loading = useSimulatedLoading(`${JSON.stringify(filters)}|${nonce}`)
  const { ref: listRef, requestScroll } = useScrollAfterLoad(loading)
  const [dialog, setDialog] = useState<DialogState>(null)
  const [requesting, setRequesting] = useState(false)

  const apply = (next: Filters) => {
    setFilters(next)
    setNonce((n) => n + 1)
    requestScroll()
  }

  const rows = useMemo(
    () =>
      routes
        .filter(
          (r) =>
            (!filters.dep || r.depStation === filters.dep) &&
            (!filters.arr || r.arrStation === filters.arr) &&
            r.archived === filters.archived &&
            // view-only users only see Approved and Requested routes
            (access === 1
              ? r.status === 'Approved' || r.status === 'Requested'
              : filters.status === ALL || r.status === filters.status)
        )
        .sort(
          (a, b) =>
            (b.updatedAt?.getTime() ?? b.requestAt?.getTime() ?? 0) -
              (a.updatedAt?.getTime() ?? a.requestAt?.getTime() ?? 0) ||
            a.depStation.localeCompare(b.depStation) ||
            a.arrStation.localeCompare(b.arrStation)
        ),
    [routes, filters, access]
  )

  const requestOl = () => {
    update((s) => ({
      routes: [
        ...s.routes,
        {
          routeId: nextRouteId(),
          depStation: filters.dep,
          arrStation: filters.arr,
          altStation: '',
          distance: 0,
          flightTime: '',
          blockTime: '',
          opRemarks: '',
          remarks: '',
          status: 'Requested' as OpListStatus,
          archived: false,
          updatedAt: null,
          updatedBy: '',
          approvedBy: '',
          requestBy: referencesUser.name,
          requestAt: new Date(),
          details: [],
        },
      ],
    }))
    toast.success('OL request created successfully.')
    setRequesting(false)
  }

  return (
    <CommercialPage title='Operating Lists'>
      <Card className='gap-4 py-4'>
        <CardHeader className='flex flex-wrap items-center justify-between gap-2 px-4'>
          <CardTitle>Search</CardTitle>
          {access === 3 && (
            <Button
              variant='success'
              onClick={() => setDialog({ mode: 'new' })}
            >
              <Plus /> Add New Operating List
            </Button>
          )}
        </CardHeader>
        <CardContent className='px-4'>
          <form
            className='grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_12rem_9rem_auto]'
            onSubmit={(e) => {
              e.preventDefault()
              apply(draft)
            }}
          >
            <div className='grid gap-1.5'>
              <Label htmlFor='ol-dep'>Departure Station</Label>
              <AirportCombobox
                id='ol-dep'
                value={draft.dep}
                placeholder='Departure Station'
                onChange={(dep) => setDraft((d) => ({ ...d, dep }))}
              />
            </div>
            <div className='grid gap-1.5'>
              <Label htmlFor='ol-arr'>Arrival Station</Label>
              <AirportCombobox
                id='ol-arr'
                value={draft.arr}
                placeholder='Arrival Station'
                onChange={(arr) => setDraft((d) => ({ ...d, arr }))}
              />
            </div>
            {access !== 1 && (
              <div className='grid gap-1.5'>
                <Label htmlFor='ol-status'>Status</Label>
                <Select
                  value={draft.status}
                  onValueChange={(status) => apply({ ...draft, status })}
                >
                  <SelectTrigger id='ol-status' className='w-full'>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL}>All Status</SelectItem>
                    {opListStatuses.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className='grid gap-1.5'>
              <Label htmlFor='ol-archived'>List</Label>
              <Select
                value={draft.archived ? 'archived' : 'current'}
                onValueChange={(v) =>
                  apply({ ...draft, archived: v === 'archived' })
                }
              >
                <SelectTrigger id='ol-archived' className='w-full'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value='current'>Current</SelectItem>
                  <SelectItem value='archived'>Archived</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className='flex gap-2'>
              <Button type='submit'>
                <Search /> Search
              </Button>
              <Button
                type='button'
                variant='outline'
                onClick={() => {
                  setDraft(emptyFilters)
                  apply(emptyFilters)
                }}
              >
                <X /> Clear Search
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card ref={listRef} className='scroll-mt-20 gap-3 py-4'>
        <CardHeader className='flex flex-row items-center justify-between px-4'>
          <CardTitle>Operating Lists</CardTitle>
          <Badge variant='secondary' data-testid='ol-total'>
            {rows.length} route{rows.length === 1 ? '' : 's'}
          </Badge>
        </CardHeader>
        <CardContent className='px-4'>
          {loading ? (
            <TableSkeleton rows={6} withToolbar={false} />
          ) : rows.length === 0 ? (
            <div className='flex flex-col items-center gap-3 py-8 text-sm text-muted-foreground'>
              <p>No operating list found.</p>
              <Button
                variant='outline'
                onClick={() => {
                  if (!filters.dep)
                    return toast.error('Please enter a departure station.')
                  setRequesting(true)
                }}
              >
                <Send /> Request Operating List
              </Button>
            </div>
          ) : (
            <div className='overflow-hidden rounded-md border'>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className='w-px text-center'>Action</TableHead>
                    <TableHead>Route</TableHead>
                    <TableHead className='text-end'>Distance (nm)</TableHead>
                    <TableHead>Alternate Airport</TableHead>
                    <TableHead>Flight Time</TableHead>
                    <TableHead>Block Time</TableHead>
                    <TableHead>Requester</TableHead>
                    <TableHead>Remarks</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((r) => (
                    <TableRow key={r.routeId} data-testid='ol-route'>
                      <TableCell className='w-px border-e'>
                        <div className={rowActionsGrid}>
                          {access === 3 && (
                            <Button
                              size='icon'
                              variant='ghost'
                              className='size-7 text-orange-500'
                              aria-label='Update'
                              onClick={() =>
                                setDialog({ mode: 'update', route: r })
                              }
                            >
                              <Pencil />
                            </Button>
                          )}
                          {access >= 1 && (
                            <Button
                              size='icon'
                              variant='ghost'
                              className='size-7 text-sky-600 dark:text-sky-400'
                              aria-label='View'
                              onClick={() =>
                                setDialog({ mode: 'view', route: r })
                              }
                            >
                              <Eye />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className='font-semibold'>
                        {r.depStation} – {r.arrStation}
                      </TableCell>
                      <TableCell className='text-end'>
                        {r.distance ? r.distance.toLocaleString('en-US') : ''}
                      </TableCell>
                      <TableCell>{r.altStation}</TableCell>
                      <TableCell>{r.flightTime}</TableCell>
                      <TableCell>{r.blockTime}</TableCell>
                      <TableCell className='text-xs'>
                        {r.requestBy}
                        {r.requestAt && (
                          <div className='text-muted-foreground'>
                            {fmtDateTime(r.requestAt)}
                          </div>
                        )}
                      </TableCell>
                      <TableCell
                        className='max-w-56 truncate'
                        title={r.opRemarks}
                      >
                        {r.opRemarks}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={r.status} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {dialog && (
        <RouteDialog
          key={
            dialog.mode === 'new'
              ? 'new'
              : `${dialog.mode}-${dialog.route.routeId}`
          }
          mode={dialog.mode}
          route={dialog.mode === 'new' ? undefined : dialog.route}
          access={access}
          onClose={() => setDialog(null)}
        />
      )}

      <ConfirmDialog
        open={requesting}
        onOpenChange={setRequesting}
        title='Are you sure?'
        desc={`Do you want to request the operating list for ${filters.dep} - ${filters.arr || 'any'}?`}
        confirmText='Yes, request it!'
        handleConfirm={requestOl}
      />
    </CommercialPage>
  )
}
