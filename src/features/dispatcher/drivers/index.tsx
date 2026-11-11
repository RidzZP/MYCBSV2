import { useMemo, useState } from 'react'
import { format, parseISO } from 'date-fns'
import { IdCard, Pencil, Plus, Save, Trash2 } from 'lucide-react'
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
import { generateDriverCode, licenseState, normalizePhone } from '../data/logic'
import { useDispatcherStore } from '../data/store'
import { type Driver } from '../data/types'

const PAGE_SIZE = 10

type DriverForm = {
  driverName: string
  driverCode: string
  whatsAppNumber: string
  licenseNumber: string
  licenseType: string
  licenseExpiryDate: string
  emergencyContact: string
  isActive: boolean
}

const emptyForm: DriverForm = {
  driverName: '',
  driverCode: '',
  whatsAppNumber: '',
  licenseNumber: '',
  licenseType: '',
  licenseExpiryDate: '',
  emergencyContact: '',
  isActive: true,
}

/** DispatcherMasters.aspx?tab=drivers — Drivers Registry. */
export function MasterDrivers() {
  const loading = useSimulatedLoading('dispatcher-drivers')
  const drivers = useDispatcherStore((s) => s.drivers)
  const update = useDispatcherStore((s) => s.update)
  const [query, setQuery] = useState('')
  const term = useDebounced(query).trim().toLowerCase()
  const [page, setPage] = useState(0)
  const [editing, setEditing] = useState<Driver | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Driver | null>(null)

  const rows = useMemo(
    () =>
      drivers
        .filter((d) => d.isActive)
        .filter(
          (d) =>
            !term ||
            [d.driverName, d.driverCode, d.whatsAppNumber, d.licenseNumber]
              .join(' ')
              .toLowerCase()
              .includes(term)
        )
        .sort((a, b) => a.driverName.localeCompare(b.driverName)),
    [drivers, term]
  )
  const current = clampPage(page, rows.length, PAGE_SIZE)
  const pageRows = rows.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE)

  return (
    <Page title='Dispatcher - Master Drivers'>
      <Card className='gap-4 py-4'>
        <CardHeader className='flex flex-row flex-wrap items-center justify-between gap-2 px-4'>
          <CardTitle className='flex items-center gap-2'>
            <IdCard className='size-5 text-primary' /> Drivers Registry
          </CardTitle>
          <Button variant='success' onClick={() => setEditing('new')}>
            <Plus /> Add Driver
          </Button>
        </CardHeader>
        <CardContent className='flex flex-col gap-3 px-4'>
          <SearchInput
            value={query}
            onChange={(v) => {
              setQuery(v)
              setPage(0)
            }}
            placeholder='Search driver, code, phone, or license...'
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
                      <TableHead>Driver Code</TableHead>
                      <TableHead>WhatsApp</TableHead>
                      <TableHead>License</TableHead>
                      <TableHead>License Expiry</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pageRows.length === 0 && (
                      <TableRow>
                        <TableCell
                          colSpan={8}
                          className='h-20 text-center text-muted-foreground'
                        >
                          No driver data found.
                        </TableCell>
                      </TableRow>
                    )}
                    {pageRows.map((d, i) => {
                      const lic = licenseState(d)
                      return (
                        <TableRow key={d.id} data-testid='driver-row'>
                          <TableCell className='w-px border-e'>
                            <div className={rowActionsGrid}>
                              <Button
                                size='icon'
                                variant='ghost'
                                className='size-8 text-orange-500'
                                aria-label='Edit Driver'
                                onClick={() => setEditing(d)}
                              >
                                <Pencil />
                              </Button>
                              <Button
                                size='icon'
                                variant='ghost'
                                className='size-8 text-destructive'
                                aria-label='Deactivate Driver'
                                onClick={() => setDeleting(d)}
                              >
                                <Trash2 />
                              </Button>
                            </div>
                          </TableCell>
                          <TableCell>{current * PAGE_SIZE + i + 1}</TableCell>

                          <TableCell className='font-semibold'>
                            {d.driverName}
                          </TableCell>
                          <TableCell>{d.driverCode || '-'}</TableCell>
                          <TableCell>{d.whatsAppNumber || '-'}</TableCell>
                          <TableCell>
                            {[d.licenseType, d.licenseNumber]
                              .filter(Boolean)
                              .join(' / ') || '-'}
                          </TableCell>
                          <TableCell
                            className={
                              lic?.level === 'danger'
                                ? 'font-semibold text-red-600'
                                : lic?.level === 'warning'
                                  ? 'font-semibold text-amber-600'
                                  : undefined
                            }
                            title={lic?.text}
                          >
                            {d.licenseExpiryDate
                              ? format(
                                  parseISO(d.licenseExpiryDate),
                                  'dd MMM yyyy'
                                )
                              : '-'}
                          </TableCell>
                          <TableCell>
                            <MasterStatusPill
                              status={d.isActive ? 'ACTIVE' : 'INACTIVE'}
                            />
                          </TableCell>
                        </TableRow>
                      )
                    })}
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
        <DriverDialog
          driver={editing === 'new' ? null : editing}
          drivers={drivers}
          onClose={() => setEditing(null)}
          onSave={(driver) => {
            update((s) => ({
              drivers: s.drivers.some((d) => d.id === driver.id)
                ? s.drivers.map((d) => (d.id === driver.id ? driver : d))
                : [...s.drivers, driver],
            }))
            toast.success('Driver saved successfully.')
            setEditing(null)
          }}
        />
      )}

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title='Deactivate this driver?'
        desc={
          deleting
            ? `${deleting.driverName} will no longer be listed for pickups.`
            : ''
        }
        destructive
        confirmText='Continue'
        handleConfirm={() => {
          if (!deleting) return
          update((s) => ({
            drivers: s.drivers.map((d) =>
              d.id === deleting.id ? { ...d, isActive: false } : d
            ),
          }))
          toast.success('Driver deactivated.')
          setDeleting(null)
        }}
      />
    </Page>
  )
}

function DriverDialog({
  driver,
  drivers,
  onClose,
  onSave,
}: {
  driver: Driver | null
  drivers: Driver[]
  onClose: () => void
  onSave: (driver: Driver) => void
}) {
  const [form, setForm] = useState<DriverForm>(() =>
    driver ? { ...driver } : emptyForm
  )
  const [errors, setErrors] = useState<string[]>([])
  const set = <K extends keyof DriverForm>(k: K, v: DriverForm[K]) =>
    setForm((f) => ({ ...f, [k]: v }))

  const save = () => {
    const errs: string[] = []
    const name = form.driverName.trim()
    if (!name) errs.push('Driver Name is required.')
    let phone = form.whatsAppNumber.trim()
    if (phone) {
      phone = normalizePhone(phone)
      if (!phone)
        errs.push(
          'WhatsApp Number is invalid (10-15 digits, e.g. 62812xxxxxxx).'
        )
    }
    let code = form.driverCode.trim().toUpperCase()
    const others = drivers.filter((d) => d.id !== driver?.id)
    if (code && others.some((d) => d.driverCode.toUpperCase() === code))
      errs.push('Driver Code is already used.')
    if (code.length > 20)
      errs.push(
        'Driver Code is used as login ID and may not exceed 20 characters.'
      )
    setErrors(errs)
    if (errs.length) return
    if (!code)
      code = generateDriverCode(
        name,
        others.map((d) => d.driverCode)
      )
    onSave({
      id: driver?.id ?? crypto.randomUUID(),
      staffId: driver?.staffId ?? 600 + drivers.length,
      driverName: name,
      driverCode: code,
      whatsAppNumber: phone,
      licenseNumber: form.licenseNumber.trim(),
      licenseType: form.licenseType.trim(),
      licenseExpiryDate: form.licenseExpiryDate,
      emergencyContact: form.emergencyContact.trim(),
      isActive: form.isActive,
    })
  }

  const text = (
    k: Exclude<keyof DriverForm, 'isActive'>,
    label: string,
    max: number,
    props?: { placeholder?: string; required?: boolean; type?: string }
  ) => (
    <FormField label={label} htmlFor={`drv-${k}`} required={props?.required}>
      <Input
        id={`drv-${k}`}
        type={props?.type}
        maxLength={max}
        placeholder={props?.placeholder}
        value={form[k]}
        onChange={(e) => set(k, e.target.value)}
      />
    </FormField>
  )

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className='sm:max-w-2xl'>
        <DialogHeader>
          <DialogTitle>{driver ? 'Edit Driver' : 'Add Driver'}</DialogTitle>
        </DialogHeader>
        <div className='grid gap-4 sm:grid-cols-2'>
          {text('driverName', 'Driver Name', 50, { required: true })}
          {text('driverCode', 'Driver Code', 20, {
            placeholder: 'Auto: DRV-NAME',
          })}
          {text('whatsAppNumber', 'WhatsApp Number', 30, {
            placeholder: '62812xxxxxxx',
          })}
          {text('emergencyContact', 'Emergency Contact', 30)}
          {text('licenseNumber', 'License Number', 50)}
          {text('licenseType', 'License Type', 20, { placeholder: 'B1 Umum' })}
          {text('licenseExpiryDate', 'License Expiry Date', 10, {
            type: 'date',
          })}
          <FormField label='Status' htmlFor='drv-active' required>
            <Select
              value={form.isActive ? 'true' : 'false'}
              onValueChange={(v) => set('isActive', v === 'true')}
            >
              <SelectTrigger id='drv-active' className='w-full'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value='true'>ACTIVE</SelectItem>
                <SelectItem value='false'>INACTIVE</SelectItem>
              </SelectContent>
            </Select>
          </FormField>
        </div>
        <ErrorList errors={errors} />
        <DialogFooter>
          <Button variant='outline' onClick={onClose}>
            Cancel
          </Button>
          <Button variant='success' onClick={save}>
            <Save /> Save Driver
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
