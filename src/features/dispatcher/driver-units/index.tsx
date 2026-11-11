import { useMemo, useState } from 'react'
import { format } from 'date-fns'
import { Link2, Plus, Unlink, Users } from 'lucide-react'
import { toast } from 'sonner'
import { useSimulatedLoading } from '@/hooks/use-simulated-loading'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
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
import { Textarea } from '@/components/ui/textarea'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { rowActionsGrid } from '@/components/row-actions'
import {
  CommercialPage as Page,
  TableSkeleton,
} from '@/features/commercial/components/commercial-page'
import {
  ErrorList,
  FormField,
  MasterStatusPill,
  Pager,
  SearchInput,
} from '../components/shared'
import { clampPage, useDebounced } from '../components/utils'
import { parseLocal, toLocal } from '../data/logic'
import { currentDispatcher } from '../data/mock'
import { useDispatcherStore } from '../data/store'
import { type DriverUnitAssignment } from '../data/types'

const PAGE_SIZE = 10

/** DispatcherDriverUnits.aspx — active driver ↔ unit assignments. */
export function DriverUnits() {
  const loading = useSimulatedLoading('dispatcher-driver-units')
  const { assignments, drivers, units, update } = useDispatcherStore()
  const [query, setQuery] = useState('')
  const term = useDebounced(query).trim().toLowerCase()
  const [page, setPage] = useState(0)
  const [adding, setAdding] = useState(false)
  const [ending, setEnding] = useState<DriverUnitAssignment | null>(null)

  const rows = useMemo(
    () =>
      assignments
        .filter((a) => a.effectiveTo === null)
        .map((a) => ({
          a,
          driver: drivers.find((d) => d.id === a.driverId),
          unit: units.find((u) => u.id === a.unitId),
        }))
        .filter(
          (r) =>
            !term ||
            [
              r.driver?.driverName,
              r.driver?.driverCode,
              r.unit?.unitCode,
              r.unit?.plateNumber,
              r.unit?.unitType,
            ]
              .join(' ')
              .toLowerCase()
              .includes(term)
        )
        .sort(
          (x, y) =>
            (x.driver?.driverName ?? '').localeCompare(
              y.driver?.driverName ?? ''
            ) || (x.unit?.unitCode ?? '').localeCompare(y.unit?.unitCode ?? '')
        ),
    [assignments, drivers, units, term]
  )
  const current = clampPage(page, rows.length, PAGE_SIZE)
  const pageRows = rows.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE)

  return (
    <Page title='Dispatcher - Driver Unit'>
      <Card className='gap-4 py-4'>
        <CardHeader className='flex flex-row flex-wrap items-center justify-between gap-2 px-4'>
          <CardTitle className='flex items-center gap-2'>
            <Users className='size-5 text-primary' /> Active Driver Unit
            Assignments
          </CardTitle>
          <Button variant='success' onClick={() => setAdding(true)}>
            <Plus /> Assign Driver
          </Button>
        </CardHeader>
        <CardContent className='flex flex-col gap-3 px-4'>
          <SearchInput
            value={query}
            onChange={(v) => {
              setQuery(v)
              setPage(0)
            }}
            placeholder='Search driver, unit code, plate, or unit type...'
          />
          {loading ? (
            <TableSkeleton rows={6} withToolbar={false} />
          ) : (
            <>
              <div className='overflow-hidden rounded-md border'>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className='w-px text-center'>Action</TableHead>
                      <TableHead className='w-14'>No.</TableHead>

                      <TableHead>Driver</TableHead>
                      <TableHead>Unit</TableHead>
                      <TableHead>Unit Type</TableHead>
                      <TableHead>Effective From</TableHead>
                      <TableHead>Assigned By</TableHead>
                      <TableHead>Notes</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pageRows.length === 0 && (
                      <TableRow>
                        <TableCell
                          colSpan={8}
                          className='h-20 text-center text-muted-foreground'
                        >
                          No active driver unit assignment found.
                        </TableCell>
                      </TableRow>
                    )}
                    {pageRows.map(({ a, driver, unit }, i) => (
                      <TableRow key={a.id} data-testid='assignment-row'>
                        <TableCell className='w-px border-e'>
                          <div className={rowActionsGrid}>
                            <Button
                              size='icon'
                              variant='ghost'
                              className='size-8 text-destructive'
                              aria-label='End Assignment'
                              title='End Assignment'
                              onClick={() => setEnding(a)}
                            >
                              <Unlink />
                            </Button>
                          </div>
                        </TableCell>
                        <TableCell>{current * PAGE_SIZE + i + 1}</TableCell>

                        <TableCell>
                          <div className='font-semibold'>
                            {driver?.driverName ?? '-'}
                          </div>
                          <div className='text-xs text-muted-foreground'>
                            {driver?.driverCode}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className='font-semibold'>
                            {unit?.unitCode ?? '-'}
                          </div>
                          <div className='text-xs text-muted-foreground'>
                            {unit?.plateNumber}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className='flex flex-col items-start gap-1'>
                            {unit?.unitType ?? '-'}
                            {unit && <MasterStatusPill status={unit.status} />}
                          </div>
                        </TableCell>
                        <TableCell>
                          {format(
                            parseLocal(a.effectiveFrom),
                            'dd MMM yyyy HH:mm'
                          )}
                        </TableCell>
                        <TableCell>{a.assignedBy || '-'}</TableCell>
                        <TableCell className='max-w-56 whitespace-normal'>
                          {a.notes || '-'}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <Pager
                page={current}
                pageSize={PAGE_SIZE}
                total={rows.length}
                onPageChange={setPage}
              />
            </>
          )}
        </CardContent>
      </Card>

      {adding && (
        <AssignDialog
          onClose={() => setAdding(false)}
          onAssign={(driverId, unitId, notes) => {
            update((s) => ({
              assignments: [
                ...s.assignments,
                {
                  id: crypto.randomUUID(),
                  driverId,
                  unitId,
                  notes,
                  effectiveFrom: toLocal(new Date()),
                  effectiveTo: null,
                  assignedBy: currentDispatcher.name,
                },
              ],
            }))
            toast.success('Driver assigned to unit.')
            setAdding(false)
          }}
        />
      )}

      <ConfirmDialog
        open={ending !== null}
        onOpenChange={(o) => !o && setEnding(null)}
        title='End this assignment?'
        desc='The driver will no longer be linked to this unit.'
        destructive
        confirmText='Continue'
        handleConfirm={() => {
          if (!ending) return
          update((s) => ({
            assignments: s.assignments.map((a) =>
              a.id === ending.id
                ? { ...a, effectiveTo: toLocal(new Date()) }
                : a
            ),
          }))
          toast.success('Assignment ended.')
          setEnding(null)
        }}
      />
    </Page>
  )
}

function AssignDialog({
  onClose,
  onAssign,
}: {
  onClose: () => void
  onAssign: (driverId: string, unitId: string, notes: string) => void
}) {
  const { assignments, drivers, units } = useDispatcherStore()
  const [driverId, setDriverId] = useState('')
  const [unitId, setUnitId] = useState('')
  const [notes, setNotes] = useState('')
  const [errors, setErrors] = useState<string[]>([])

  const activeDrivers = drivers
    .filter((d) => d.isActive)
    .sort((a, b) => a.driverName.localeCompare(b.driverName))
  const availableUnits = units
    .filter((u) => !u.isDeleted && u.status === 'AVAILABLE')
    .sort((a, b) => a.unitCode.localeCompare(b.unitCode))

  const save = () => {
    const errs: string[] = []
    if (!driverId) errs.push('Driver is required.')
    if (!unitId) errs.push('Unit is required.')
    if (
      driverId &&
      unitId &&
      assignments.some(
        (a) =>
          a.driverId === driverId &&
          a.unitId === unitId &&
          a.effectiveTo === null
      )
    )
      errs.push('This driver is already assigned to the selected unit.')
    setErrors(errs)
    if (!errs.length) onAssign(driverId, unitId, notes.trim())
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className='sm:max-w-lg'>
        <DialogHeader>
          <DialogTitle>Assign Driver to Unit</DialogTitle>
        </DialogHeader>
        <div className='grid gap-4'>
          <FormField label='Driver' htmlFor='assign-driver' required>
            <Select value={driverId} onValueChange={setDriverId}>
              <SelectTrigger id='assign-driver' className='w-full'>
                <SelectValue placeholder='Select driver...' />
              </SelectTrigger>
              <SelectContent>
                {activeDrivers.map((d) => (
                  <SelectItem key={d.id} value={d.id}>
                    {d.driverName}
                    {d.driverCode ? ` (${d.driverCode})` : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>
          <FormField label='Available Unit' htmlFor='assign-unit' required>
            <Select value={unitId} onValueChange={setUnitId}>
              <SelectTrigger id='assign-unit' className='w-full'>
                <SelectValue placeholder='Select available unit...' />
              </SelectTrigger>
              <SelectContent>
                {availableUnits.map((u) => (
                  <SelectItem key={u.id} value={u.id}>
                    {u.unitCode} - {u.plateNumber} ({u.unitType})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>
          <FormField label='Notes' htmlFor='assign-notes'>
            <Textarea
              id='assign-notes'
              rows={3}
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </FormField>
        </div>
        <ErrorList errors={errors} />
        <DialogFooter>
          <Button variant='outline' onClick={onClose}>
            Cancel
          </Button>
          <Button variant='success' onClick={save}>
            <Link2 /> Assign
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
