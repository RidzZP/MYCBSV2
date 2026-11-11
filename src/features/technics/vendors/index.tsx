import { useMemo, useState } from 'react'
import { Pencil, Plus, Save, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { useSimulatedLoading } from '@/hooks/use-simulated-loading'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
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
import { Textarea } from '@/components/ui/textarea'
import { ConfirmDialog } from '@/components/confirm-dialog'
import {
  CommercialPage as Page,
  TableSkeleton,
} from '@/features/commercial/components/commercial-page'
import { Field } from '../components/field'
import { type Errors, isEmail, useDebouncedValue } from '../components/lib'
import { ActiveBadge, NoAccess } from '../components/ui'
import { newId } from '../data/mock'
import { useTechnicsAccess, useTechnicsStore } from '../data/store'
import { type AtaChapter, type RecordStatus, type Vendor } from '../data/types'

type VendorForm = Omit<Vendor, 'id'>
const emptyVendor: VendorForm = {
  name: '',
  address: '',
  phone: '',
  pic: '',
  email: '',
  isMaintenance: false,
  status: 'ACTIVE',
}

/** SaveVendor / UpdateVendor validation (EnggWmsVendors.aspx.vb). */
function validateVendor(
  v: VendorForm,
  others: Vendor[]
): Errors<keyof VendorForm> {
  const e: Errors<keyof VendorForm> = {}
  const name = v.name.trim()
  if (!name) e.name = 'Vendor Name is required.'
  else if (name.length > 150)
    e.name = 'Vendor Name cannot exceed 150 characters.'
  else if (
    others.some(
      (o) =>
        o.name.toUpperCase() === name.toUpperCase() && o.status === 'ACTIVE'
    )
  )
    e.name = 'Vendor name already exists and is ACTIVE.'
  if (v.address.length > 255)
    e.address = 'Address cannot exceed 255 characters.'
  if (v.phone.length > 30) e.phone = 'Phone cannot exceed 30 characters.'
  if (v.pic.length > 100) e.pic = 'PIC cannot exceed 100 characters.'
  if (v.email.trim() && !isEmail(v.email.trim()))
    e.email = 'Email format is invalid.'
  return e
}

function VendorFields({
  idPrefix,
  value,
  onChange,
  errors,
  withStatus,
}: {
  idPrefix: string
  value: VendorForm
  onChange: (v: VendorForm) => void
  errors: Errors<keyof VendorForm>
  withStatus?: boolean
}) {
  const set = <K extends keyof VendorForm>(k: K, v: VendorForm[K]) =>
    onChange({ ...value, [k]: v })
  return (
    <div className='grid gap-3'>
      <Field
        label='Vendor Name'
        required
        htmlFor={`${idPrefix}-name`}
        error={errors.name}
      >
        <Input
          id={`${idPrefix}-name`}
          maxLength={150}
          placeholder='e.g. BOEING PARTS, HONEYWELL AERO'
          value={value.name}
          onChange={(e) => set('name', e.target.value.toUpperCase())}
        />
      </Field>
      <Field
        label='Address (optional)'
        htmlFor={`${idPrefix}-address`}
        error={errors.address}
      >
        <Textarea
          id={`${idPrefix}-address`}
          maxLength={255}
          rows={2}
          placeholder='Vendor address'
          value={value.address}
          onChange={(e) => set('address', e.target.value)}
        />
      </Field>
      <div className='grid gap-3 sm:grid-cols-2'>
        <Field
          label='Phone (optional)'
          htmlFor={`${idPrefix}-phone`}
          error={errors.phone}
        >
          <Input
            id={`${idPrefix}-phone`}
            type='tel'
            maxLength={30}
            placeholder='e.g. +62 21 555 1234'
            value={value.phone}
            onChange={(e) => set('phone', e.target.value)}
          />
        </Field>
        <Field
          label='PIC (optional)'
          htmlFor={`${idPrefix}-pic`}
          error={errors.pic}
        >
          <Input
            id={`${idPrefix}-pic`}
            maxLength={100}
            placeholder='Person in charge'
            value={value.pic}
            onChange={(e) => set('pic', e.target.value)}
          />
        </Field>
      </div>
      <Field
        label='Email (optional)'
        htmlFor={`${idPrefix}-email`}
        error={errors.email}
      >
        <Input
          id={`${idPrefix}-email`}
          type='email'
          maxLength={150}
          placeholder='vendor@example.com'
          value={value.email}
          onChange={(e) => set('email', e.target.value)}
        />
      </Field>
      <div className='flex flex-wrap items-center gap-6'>
        <label className='flex items-center gap-2 text-sm'>
          <Checkbox
            checked={value.isMaintenance}
            onCheckedChange={(c) => set('isMaintenance', c === true)}
          />
          Is Maintenance
        </label>
        {withStatus && (
          <div className='flex items-center gap-2'>
            <Label className='text-xs'>Status</Label>
            <Select
              value={value.status}
              onValueChange={(v) => set('status', v as RecordStatus)}
            >
              <SelectTrigger className='w-32'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value='ACTIVE'>ACTIVE</SelectItem>
                <SelectItem value='INACTIVE'>INACTIVE</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}
      </div>
    </div>
  )
}

export function Vendors() {
  const loading = useSimulatedLoading('technics-vendors')
  const { can } = useTechnicsAccess()
  const vendors = useTechnicsStore((s) => s.vendors)
  const atas = useTechnicsStore((s) => s.atas)
  const parts = useTechnicsStore((s) => s.masterParts)
  const update = useTechnicsStore((s) => s.update)

  const [newVendor, setNewVendor] = useState<VendorForm>(emptyVendor)
  const [newVendorErrors, setNewVendorErrors] = useState<
    Errors<keyof VendorForm>
  >({})
  const [vendorSearch, setVendorSearch] = useState('')
  const [showInactive, setShowInactive] = useState(false)
  const [editing, setEditing] = useState<Vendor | null>(null)
  const [editErrors, setEditErrors] = useState<Errors<keyof VendorForm>>({})
  const [deactivating, setDeactivating] = useState<Vendor | null>(null)

  const [ata, setAta] = useState({ code: '', description: '' })
  const [ataErrors, setAtaErrors] = useState<Errors<'code' | 'description'>>({})
  const [ataSearch, setAtaSearch] = useState('')
  const [editingAta, setEditingAta] = useState<AtaChapter | null>(null)
  const [deletingAta, setDeletingAta] = useState<AtaChapter | null>(null)

  const dVendor = useDebouncedValue(vendorSearch).toLowerCase()
  const dAta = useDebouncedValue(ataSearch).toLowerCase()

  const vendorRows = useMemo(
    () =>
      vendors
        .filter((v) => showInactive || v.status === 'ACTIVE')
        .filter((v) =>
          [v.name, v.pic, v.email, v.phone, v.address].some((x) =>
            x.toLowerCase().includes(dVendor)
          )
        )
        .sort((a, b) => a.name.localeCompare(b.name)),
    [vendors, showInactive, dVendor]
  )
  const ataRows = useMemo(
    () =>
      atas
        .filter((a) =>
          `${a.code} ${a.description}`.toLowerCase().includes(dAta)
        )
        .sort((a, b) =>
          a.code.localeCompare(b.code, undefined, { numeric: true })
        ),
    [atas, dAta]
  )

  if (!can('TECHNICS.VENDORS_ATA.VIEW'))
    return (
      <Page title='Vendors'>
        <NoAccess feature='Vendors & ATA' />
      </Page>
    )

  const canSaveVendor = can('TECHNICS.VENDORS_ATA.SAVE_VENDOR')
  const canDeleteVendor = can('TECHNICS.VENDORS_ATA.DELETE_VENDOR')
  const canSaveAta = can('TECHNICS.VENDORS_ATA.SAVE_ATA')
  const canDeleteAta = can('TECHNICS.VENDORS_ATA.DELETE_ATA')

  const saveNewVendor = () => {
    // saving an INACTIVE name again re-activates it (legacy SaveVendor)
    const errs = validateVendor(newVendor, vendors)
    setNewVendorErrors(errs)
    if (Object.keys(errs).length) return
    const name = newVendor.name.trim()
    const inactive = vendors.find(
      (v) => v.name.toUpperCase() === name.toUpperCase()
    )
    update((s) => ({
      vendors: inactive
        ? s.vendors.map((v) =>
            v.id === inactive.id
              ? { ...v, ...newVendor, name, status: 'ACTIVE' }
              : v
          )
        : [
            ...s.vendors,
            { ...newVendor, name, id: newId('VD'), status: 'ACTIVE' },
          ],
    }))
    toast.success(
      inactive ? `Vendor ${name} re-activated` : `Vendor ${name} added`
    )
    setNewVendor(emptyVendor)
  }

  const saveEdit = () => {
    if (!editing) return
    const errs = validateVendor(
      editing,
      vendors.filter((v) => v.id !== editing.id)
    )
    setEditErrors(errs)
    if (Object.keys(errs).length) return
    update((s) => ({
      vendors: s.vendors.map((v) =>
        v.id === editing.id ? { ...editing, name: editing.name.trim() } : v
      ),
    }))
    toast.success('Vendor updated')
    setEditing(null)
  }

  const saveAta = () => {
    const code = ata.code.trim().toUpperCase()
    const description = ata.description.trim()
    const errs: Errors<'code' | 'description'> = {}
    if (!code) errs.code = 'ATA Code is required.'
    else if (atas.some((a) => a.code === code))
      errs.code = 'ATA Code already exists.'
    if (!description) errs.description = 'ATA Name is required.'
    setAtaErrors(errs)
    if (Object.keys(errs).length) return
    update((s) => ({ atas: [...s.atas, { code, description }] }))
    toast.success(`ATA ${code} added`)
    setAta({ code: '', description: '' })
  }

  return (
    <Page
      title='Vendors'
      description='Supplier registry and ATA chapters used by the Technics catalog.'
    >
      {loading ? (
        <TableSkeleton rows={8} />
      ) : (
        <div className='grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,0.75fr)]'>
          <div className='flex min-w-0 flex-col gap-4'>
            {canSaveVendor && (
              <Card className='gap-3 py-4'>
                <CardHeader className='px-4'>
                  <CardTitle className='text-base'>Add Vendor</CardTitle>
                </CardHeader>
                <CardContent className='flex flex-col gap-3 px-4'>
                  <VendorFields
                    idPrefix='nv'
                    value={newVendor}
                    onChange={setNewVendor}
                    errors={newVendorErrors}
                  />
                  <Button
                    variant='success'
                    onClick={saveNewVendor}
                    className='self-end'
                  >
                    <Save /> Save Vendor
                  </Button>
                </CardContent>
              </Card>
            )}
            <Card className='gap-3 py-4'>
              <CardHeader className='flex flex-wrap items-center justify-between gap-2 px-4'>
                <CardTitle className='text-base'>Vendors Registry</CardTitle>
                <span className='text-sm text-muted-foreground'>
                  {vendorRows.length} vendors
                </span>
              </CardHeader>
              <CardContent className='flex flex-col gap-3 px-4'>
                <div className='flex flex-wrap items-center gap-3'>
                  <Input
                    placeholder='Search vendor or contact...'
                    value={vendorSearch}
                    onChange={(e) => setVendorSearch(e.target.value)}
                    className='max-w-sm'
                  />
                  <label className='flex items-center gap-2 text-sm'>
                    <Checkbox
                      checked={showInactive}
                      onCheckedChange={(c) => setShowInactive(c === true)}
                    />
                    Show Inactive
                  </label>
                </div>
                <div className='rounded-md border'>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className='w-px text-center'>
                          Action
                        </TableHead>
                        <TableHead className='w-12'>No.</TableHead>

                        <TableHead>Vendor Name</TableHead>
                        <TableHead>Address</TableHead>
                        <TableHead>Phone</TableHead>
                        <TableHead>PIC</TableHead>
                        <TableHead>Email</TableHead>
                        <TableHead>Is Maintenance</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {vendorRows.length === 0 && (
                        <TableRow>
                          <TableCell
                            colSpan={9}
                            className='h-20 text-center text-muted-foreground'
                          >
                            No vendors found.
                          </TableCell>
                        </TableRow>
                      )}
                      {vendorRows.map((v, i) => (
                        <TableRow key={v.id}>
                          <TableCell className='w-px border-e'>
                            <div className='flex gap-1'>
                              {canSaveVendor && (
                                <Button
                                  size='icon'
                                  variant='ghost'
                                  className='size-7 text-orange-500'
                                  aria-label={`Edit ${v.name}`}
                                  onClick={() => {
                                    setEditErrors({})
                                    setEditing(v)
                                  }}
                                >
                                  <Pencil />
                                </Button>
                              )}
                              {canDeleteVendor && v.status === 'ACTIVE' && (
                                <Button
                                  size='icon'
                                  variant='ghost'
                                  className='size-7 text-destructive'
                                  aria-label={`Deactivate ${v.name}`}
                                  onClick={() => setDeactivating(v)}
                                >
                                  <Trash2 />
                                </Button>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>{i + 1}</TableCell>

                          <TableCell className='font-medium'>
                            {v.name}
                          </TableCell>
                          <TableCell
                            className='max-w-56 truncate'
                            title={v.address}
                          >
                            {v.address || '-'}
                          </TableCell>
                          <TableCell>{v.phone || '-'}</TableCell>
                          <TableCell>{v.pic || '-'}</TableCell>
                          <TableCell>{v.email || '-'}</TableCell>
                          <TableCell>
                            {v.isMaintenance ? 'Yes' : 'No'}
                          </TableCell>
                          <TableCell>
                            <ActiveBadge status={v.status} />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className='flex min-w-0 flex-col gap-4'>
            {canSaveAta && (
              <Card className='gap-3 py-4'>
                <CardHeader className='px-4'>
                  <CardTitle className='text-base'>Add ATA Chapter</CardTitle>
                </CardHeader>
                <CardContent className='grid gap-3 px-4 sm:grid-cols-[8rem_1fr_auto] sm:items-start'>
                  <Field
                    label='ATA Code'
                    required
                    htmlFor='ata-code'
                    error={ataErrors.code}
                  >
                    <Input
                      id='ata-code'
                      maxLength={10}
                      placeholder='e.g. 21, 24'
                      value={ata.code}
                      onChange={(e) => setAta({ ...ata, code: e.target.value })}
                    />
                  </Field>
                  <Field
                    label='ATA Name / Description'
                    required
                    htmlFor='ata-name'
                    error={ataErrors.description}
                  >
                    <Input
                      id='ata-name'
                      placeholder='e.g. Air Conditioning'
                      value={ata.description}
                      onChange={(e) =>
                        setAta({ ...ata, description: e.target.value })
                      }
                    />
                  </Field>
                  <Button
                    variant='success'
                    onClick={saveAta}
                    className='sm:mt-5'
                  >
                    <Plus /> Add
                  </Button>
                </CardContent>
              </Card>
            )}
            <Card className='gap-3 py-4'>
              <CardHeader className='px-4'>
                <CardTitle className='text-base'>
                  ATA Chapters Registry
                </CardTitle>
              </CardHeader>
              <CardContent className='flex flex-col gap-3 px-4'>
                <Input
                  placeholder='Search ATA chapter...'
                  value={ataSearch}
                  onChange={(e) => setAtaSearch(e.target.value)}
                />
                <div className='rounded-md border'>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className='w-px text-center'>
                          Action
                        </TableHead>
                        <TableHead className='w-12'>No.</TableHead>

                        <TableHead>ATA Code</TableHead>
                        <TableHead>ATA Name</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {ataRows.length === 0 && (
                        <TableRow>
                          <TableCell
                            colSpan={4}
                            className='h-20 text-center text-muted-foreground'
                          >
                            No ATA chapters found.
                          </TableCell>
                        </TableRow>
                      )}
                      {ataRows.map((a, i) => (
                        <TableRow key={a.code}>
                          <TableCell className='w-px border-e'>
                            <div className='flex gap-1'>
                              {canSaveAta && (
                                <Button
                                  size='icon'
                                  variant='ghost'
                                  className='size-7 text-orange-500'
                                  aria-label={`Edit ATA ${a.code}`}
                                  onClick={() => setEditingAta(a)}
                                >
                                  <Pencil />
                                </Button>
                              )}
                              {canDeleteAta && (
                                <Button
                                  size='icon'
                                  variant='ghost'
                                  className='size-7 text-destructive'
                                  aria-label={`Delete ATA ${a.code}`}
                                  onClick={() => setDeletingAta(a)}
                                >
                                  <Trash2 />
                                </Button>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>{i + 1}</TableCell>

                          <TableCell className='font-medium'>
                            {a.code}
                          </TableCell>
                          <TableCell>{a.description}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      <Dialog
        open={editing !== null}
        onOpenChange={(o) => !o && setEditing(null)}
      >
        <DialogContent className='sm:max-w-lg'>
          <DialogHeader>
            <DialogTitle>Edit Vendor</DialogTitle>
          </DialogHeader>
          {editing && (
            <VendorFields
              idPrefix='ev'
              value={editing}
              onChange={(v) => setEditing({ ...editing, ...v })}
              errors={editErrors}
              withStatus
            />
          )}
          <DialogFooter>
            <Button variant='outline' onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button variant='warning' onClick={saveEdit}>
              <Save /> Update Vendor
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={editingAta !== null}
        onOpenChange={(o) => !o && setEditingAta(null)}
      >
        <DialogContent className='sm:max-w-md'>
          <DialogHeader>
            <DialogTitle>Edit ATA Chapter {editingAta?.code}</DialogTitle>
          </DialogHeader>
          {editingAta && (
            <Field label='ATA Name / Description' required htmlFor='eata-name'>
              <Input
                id='eata-name'
                value={editingAta.description}
                onChange={(e) =>
                  setEditingAta({ ...editingAta, description: e.target.value })
                }
              />
            </Field>
          )}
          <DialogFooter>
            <Button variant='outline' onClick={() => setEditingAta(null)}>
              Cancel
            </Button>
            <Button
              variant='warning'
              onClick={() => {
                if (!editingAta?.description.trim()) {
                  toast.error('ATA Name is required.')
                  return
                }
                update((s) => ({
                  atas: s.atas.map((a) =>
                    a.code === editingAta.code
                      ? {
                          ...editingAta,
                          description: editingAta.description.trim(),
                        }
                      : a
                  ),
                }))
                toast.success(`ATA ${editingAta.code} updated`)
                setEditingAta(null)
              }}
            >
              <Save /> Update
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deactivating !== null}
        onOpenChange={(o) => !o && setDeactivating(null)}
        title='Deactivate vendor'
        desc={`Deactivate ${deactivating?.name}? It will no longer be selectable on inventory forms.`}
        destructive
        confirmText='Deactivate'
        handleConfirm={() => {
          if (!deactivating) return
          update((s) => ({
            vendors: s.vendors.map((v) =>
              v.id === deactivating.id ? { ...v, status: 'INACTIVE' } : v
            ),
          }))
          toast.success(`${deactivating.name} deactivated`)
          setDeactivating(null)
        }}
      />

      <ConfirmDialog
        open={deletingAta !== null}
        onOpenChange={(o) => !o && setDeletingAta(null)}
        title='Delete ATA chapter'
        desc={`Delete ATA ${deletingAta?.code} - ${deletingAta?.description}?`}
        destructive
        confirmText='Delete'
        handleConfirm={() => {
          if (!deletingAta) return
          const used = parts.filter(
            (p) => p.ataCode === deletingAta.code
          ).length
          if (used > 0) {
            toast.error(
              `ATA Chapter cannot be deleted because it is assigned to ${used} catalog definition(s) in Master Parts.`
            )
            setDeletingAta(null)
            return
          }
          update((s) => ({
            atas: s.atas.filter((a) => a.code !== deletingAta.code),
          }))
          toast.success(`ATA ${deletingAta.code} deleted`)
          setDeletingAta(null)
        }}
      />
    </Page>
  )
}
