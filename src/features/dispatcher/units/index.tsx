import { useMemo, useState } from 'react'
import { Pencil, Plus, Save, Trash2, Truck } from 'lucide-react'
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
import { Input } from '@/components/ui/input'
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
import { useDispatcherStore } from '../data/store'
import {
  ownershipTypes,
  type Unit,
  unitStatuses,
  unitTypes,
} from '../data/types'

const PAGE_SIZE = 10

type UnitForm = {
  unitCode: string
  plateNumber: string
  unitType: Unit['unitType']
  ownershipType: Unit['ownershipType']
  brand: string
  model: string
  productionYear: string
  passengerCapacity: string
  status: Unit['status']
  notes: string
}

const emptyForm: UnitForm = {
  unitCode: '',
  plateNumber: '',
  unitType: 'CAR',
  ownershipType: 'COMPANY',
  brand: '',
  model: '',
  productionYear: '',
  passengerCapacity: '',
  status: 'AVAILABLE',
  notes: '',
}

/** DispatcherMasters.aspx?tab=units — Units Registry. */
export function MasterUnits() {
  const loading = useSimulatedLoading('dispatcher-units')
  const units = useDispatcherStore((s) => s.units)
  const update = useDispatcherStore((s) => s.update)
  const [query, setQuery] = useState('')
  const term = useDebounced(query).trim().toLowerCase()
  const [page, setPage] = useState(0)
  const [editing, setEditing] = useState<Unit | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Unit | null>(null)

  const rows = useMemo(
    () =>
      units
        .filter((u) => !u.isDeleted)
        .filter(
          (u) =>
            !term ||
            [u.unitCode, u.plateNumber, u.brand, u.model, u.unitType]
              .join(' ')
              .toLowerCase()
              .includes(term)
        )
        .sort((a, b) => a.unitCode.localeCompare(b.unitCode)),
    [units, term]
  )
  const current = clampPage(page, rows.length, PAGE_SIZE)
  const pageRows = rows.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE)

  return (
    <Page title='Dispatcher - Master Units'>
      <Card className='gap-4 py-4'>
        <CardHeader className='flex flex-row flex-wrap items-center justify-between gap-2 px-4'>
          <CardTitle className='flex items-center gap-2'>
            <Truck className='size-5 text-primary' /> Units Registry
          </CardTitle>
          <Button variant='success' onClick={() => setEditing('new')}>
            <Plus /> Add Unit
          </Button>
        </CardHeader>
        <CardContent className='flex flex-col gap-3 px-4'>
          <SearchInput
            value={query}
            onChange={(v) => {
              setQuery(v)
              setPage(0)
            }}
            placeholder='Search unit code, plate, brand, or model...'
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

                      <TableHead>Unit Code</TableHead>
                      <TableHead>Plate Number</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Brand / Model</TableHead>
                      <TableHead>Capacity</TableHead>
                      <TableHead>Ownership</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pageRows.length === 0 && (
                      <TableRow>
                        <TableCell
                          colSpan={9}
                          className='h-20 text-center text-muted-foreground'
                        >
                          No unit data found.
                        </TableCell>
                      </TableRow>
                    )}
                    {pageRows.map((u, i) => (
                      <TableRow key={u.id} data-testid='unit-row'>
                        <TableCell className='w-px border-e'>
                          <div className={rowActionsGrid}>
                            <Button
                              size='icon'
                              variant='ghost'
                              className='size-8 text-orange-500'
                              aria-label='Edit Unit'
                              onClick={() => setEditing(u)}
                            >
                              <Pencil />
                            </Button>
                            <Button
                              size='icon'
                              variant='ghost'
                              className='size-8 text-destructive'
                              aria-label='Deactivate Unit'
                              onClick={() => setDeleting(u)}
                            >
                              <Trash2 />
                            </Button>
                          </div>
                        </TableCell>
                        <TableCell>{current * PAGE_SIZE + i + 1}</TableCell>

                        <TableCell className='font-semibold'>
                          {u.unitCode}
                        </TableCell>
                        <TableCell>{u.plateNumber}</TableCell>
                        <TableCell>{u.unitType}</TableCell>
                        <TableCell>
                          {[u.brand, u.model].filter(Boolean).join(' / ') ||
                            '-'}
                        </TableCell>
                        <TableCell>{u.passengerCapacity ?? '-'}</TableCell>
                        <TableCell>{u.ownershipType}</TableCell>
                        <TableCell>
                          <MasterStatusPill status={u.status} />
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

      {editing && (
        <UnitDialog
          unit={editing === 'new' ? null : editing}
          units={units}
          onClose={() => setEditing(null)}
          onSave={(unit) => {
            update((s) => ({
              units: s.units.some((u) => u.id === unit.id)
                ? s.units.map((u) => (u.id === unit.id ? unit : u))
                : [...s.units, unit],
            }))
            toast.success('Unit saved successfully.')
            setEditing(null)
          }}
        />
      )}

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title='Deactivate this unit?'
        desc={
          deleting
            ? `${deleting.unitCode} (${deleting.plateNumber}) will be set to INACTIVE and hidden from the registry.`
            : ''
        }
        destructive
        confirmText='Continue'
        handleConfirm={() => {
          if (!deleting) return
          update((s) => ({
            units: s.units.map((u) =>
              u.id === deleting.id
                ? { ...u, status: 'INACTIVE', isDeleted: true }
                : u
            ),
          }))
          toast.success('Unit deactivated.')
          setDeleting(null)
        }}
      />
    </Page>
  )
}

function UnitDialog({
  unit,
  units,
  onClose,
  onSave,
}: {
  unit: Unit | null
  units: Unit[]
  onClose: () => void
  onSave: (unit: Unit) => void
}) {
  const [form, setForm] = useState<UnitForm>(() =>
    unit
      ? {
          ...unit,
          productionYear: unit.productionYear
            ? String(unit.productionYear)
            : '',
          passengerCapacity: unit.passengerCapacity
            ? String(unit.passengerCapacity)
            : '',
        }
      : emptyForm
  )
  const [errors, setErrors] = useState<string[]>([])
  const set = <K extends keyof UnitForm>(k: K, v: UnitForm[K]) =>
    setForm((f) => ({ ...f, [k]: v }))

  const save = () => {
    const errs: string[] = []
    const code = form.unitCode.trim().toUpperCase()
    const plate = form.plateNumber.trim().toUpperCase()
    if (!code || !plate) errs.push('Unit Code and Plate Number are required.')
    if (
      code &&
      units.some(
        (u) => u.id !== unit?.id && !u.isDeleted && u.unitCode === code
      )
    )
      errs.push('Unit Code is already used by another unit.')
    const year = form.productionYear.trim() ? Number(form.productionYear) : null
    if (
      year !== null &&
      (!Number.isInteger(year) || year < 1900 || year > 2200)
    )
      errs.push('Production Year must be between 1900 and 2200.')
    const cap = form.passengerCapacity.trim()
      ? Number(form.passengerCapacity)
      : null
    if (cap !== null && (!Number.isInteger(cap) || cap < 1 || cap > 255))
      errs.push('Passenger Capacity must be between 1 and 255.')
    setErrors(errs)
    if (errs.length) return
    onSave({
      id: unit?.id ?? crypto.randomUUID(),
      unitCode: code,
      plateNumber: plate,
      unitType: form.unitType,
      ownershipType: form.ownershipType,
      brand: form.brand.trim(),
      model: form.model.trim(),
      productionYear: year,
      passengerCapacity: cap,
      status: form.status,
      notes: form.notes.trim(),
      isDeleted: form.status === 'INACTIVE',
    })
  }

  const select = <K extends 'unitType' | 'ownershipType' | 'status'>(
    k: K,
    options: readonly string[],
    id: string
  ) => (
    <Select value={form[k]} onValueChange={(v) => set(k, v as UnitForm[K])}>
      <SelectTrigger id={id} className='w-full'>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o} value={o}>
            {o.replace('_', ' ')}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className='sm:max-w-2xl'>
        <DialogHeader>
          <DialogTitle>{unit ? 'Edit Unit' : 'Add Unit'}</DialogTitle>
        </DialogHeader>
        <div className='grid gap-4 sm:grid-cols-2'>
          <FormField label='Unit Code' htmlFor='unit-code' required>
            <Input
              id='unit-code'
              maxLength={30}
              placeholder='e.g. UNIT-01'
              value={form.unitCode}
              onChange={(e) => set('unitCode', e.target.value)}
            />
          </FormField>
          <FormField label='Plate Number' htmlFor='unit-plate' required>
            <Input
              id='unit-plate'
              maxLength={20}
              placeholder='e.g. B 1234 ABC'
              value={form.plateNumber}
              onChange={(e) => set('plateNumber', e.target.value)}
            />
          </FormField>
          <FormField label='Unit Type' htmlFor='unit-type' required>
            {select('unitType', unitTypes, 'unit-type')}
          </FormField>
          <FormField label='Ownership' htmlFor='unit-own' required>
            {select('ownershipType', ownershipTypes, 'unit-own')}
          </FormField>
          <FormField label='Brand' htmlFor='unit-brand'>
            <Input
              id='unit-brand'
              maxLength={50}
              value={form.brand}
              onChange={(e) => set('brand', e.target.value)}
            />
          </FormField>
          <FormField label='Model' htmlFor='unit-model'>
            <Input
              id='unit-model'
              maxLength={50}
              value={form.model}
              onChange={(e) => set('model', e.target.value)}
            />
          </FormField>
          <FormField label='Production Year' htmlFor='unit-year'>
            <Input
              id='unit-year'
              type='number'
              min={1900}
              max={2200}
              value={form.productionYear}
              onChange={(e) => set('productionYear', e.target.value)}
            />
          </FormField>
          <FormField label='Passenger Capacity' htmlFor='unit-cap'>
            <Input
              id='unit-cap'
              type='number'
              min={1}
              max={255}
              value={form.passengerCapacity}
              onChange={(e) => set('passengerCapacity', e.target.value)}
            />
          </FormField>
          <FormField label='Status' htmlFor='unit-status' required>
            {select('status', unitStatuses, 'unit-status')}
          </FormField>
          <FormField
            label='Notes'
            htmlFor='unit-notes'
            className='sm:col-span-2'
          >
            <Textarea
              id='unit-notes'
              rows={3}
              maxLength={500}
              value={form.notes}
              onChange={(e) => set('notes', e.target.value)}
            />
          </FormField>
        </div>
        <ErrorList errors={errors} />
        <DialogFooter>
          <Button variant='outline' onClick={onClose}>
            Cancel
          </Button>
          <Button variant='success' onClick={save}>
            <Save /> Save Unit
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
