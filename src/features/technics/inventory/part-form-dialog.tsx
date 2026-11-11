import { useMemo, useState } from 'react'
import { Info, Save } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
import { Separator } from '@/components/ui/separator'
import { Textarea } from '@/components/ui/textarea'
import { Field } from '../components/field'
import { type Errors } from '../components/lib'
import { MultiPicker, SearchSelect } from '../components/ui'
import {
  aircraftRegs,
  companies,
  DEFAULT_COMPANY_ID,
  newId,
} from '../data/mock'
import { useTechnicsAccess, useTechnicsStore } from '../data/store'
import {
  type CalibUom,
  type Part,
  type TypeCode,
  typeCodes,
} from '../data/types'
import { savePart, todayIso } from './lib'
import { LocationFields } from './location-fields'

const blankPart = (type: TypeCode): Part => ({
  id: '',
  partNbr: '',
  serialNbr: type === 'CON' ? '-' : '',
  type,
  qty: 1,
  poNbr: '',
  cost: 0,
  stationId: '',
  mainLocationId: '',
  subLocationId: '',
  companyId: DEFAULT_COMPANY_ID,
  vendorId: '',
  stateId: '',
  subStateId: '',
  expiryDate: '',
  calibUom: 'DAYS',
  calibInterval: 0,
  lastCalibrated: '',
  liveAcReg: '',
  liveDate: '',
  liveBy: '',
  usedToAircraft: '',
  usedDate: '',
  usedBy: '',
  remarks: '',
  unused: false,
  deactivation: null,
  pendingRelocate: null,
  updatedAt: '',
})

function Section({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <div className='flex flex-col gap-3'>
      <div className='flex items-center gap-2'>
        <span className='text-sm font-semibold'>{title}</span>
        <Separator className='flex-1' />
      </div>
      {children}
    </div>
  )
}

/** modalPartForm — add / edit / view an inventory record. */
export function PartFormDialog({
  type,
  part,
  readOnly,
  onClose,
}: {
  type: TypeCode
  /** null = add new */
  part: Part | null
  readOnly: boolean
  onClose: () => void
}) {
  const { canUseStation } = useTechnicsAccess()
  const masterParts = useTechnicsStore((s) => s.masterParts)
  const states = useTechnicsStore((s) => s.states)
  const subStates = useTechnicsStore((s) => s.subStates)
  const vendors = useTechnicsStore((s) => s.vendors)
  const stations = useTechnicsStore((s) => s.stations)
  const parts = useTechnicsStore((s) => s.parts)
  const staff = useTechnicsStore((s) => s.staff)
  const update = useTechnicsStore((s) => s.update)

  const isNew = !part
  const master = part
    ? masterParts.find((m) => m.partNbr === part.partNbr)
    : undefined
  const [form, setForm] = useState<Part>(() =>
    part ? { ...part } : blankPart(type)
  )
  const [description, setDescription] = useState(master?.name ?? '')
  const [minQty, setMinQty] = useState(master?.minQty ?? 0)
  const [aircraft, setAircraft] = useState<string[]>(master?.aircraft ?? [])
  const [errors, setErrors] = useState<Errors>({})
  const set = <K extends keyof Part>(k: K, v: Part[K]) =>
    setForm((f) => ({ ...f, [k]: v }))

  const catalog = useMemo(
    () => masterParts.filter((m) => m.status === 'ACTIVE' && m.type === type),
    [masterParts, type]
  )
  // ROT status list hides Installed: installation goes through Install to Aircraft
  const typeStates = states.filter(
    (s) =>
      s.types.includes(type) &&
      !(type === 'ROT' && s.code === 'INS' && form.stateId !== s.id)
  )
  const conditions = subStates.filter(
    (s) => s.stateId === form.stateId && s.types.includes(type)
  )
  const actionStations = stations.filter(
    (s) =>
      s.status === 'ACTIVE' && (canUseStation(s.id) || s.id === part?.stationId)
  )
  const typeLabel = typeCodes.find((t) => t.code === type)!.short

  const pickPartNbr = (pn: string) => {
    const m = masterParts.find((x) => x.partNbr === pn)
    set('partNbr', pn)
    if (m) {
      setDescription(m.name)
      setMinQty(m.minQty)
      setAircraft(m.aircraft)
    }
  }

  const save = () => {
    const pn = form.partNbr.trim().toUpperCase()
    const e: Errors = {}
    if (!pn) e.partNbr = 'Part Number is required.'
    if (!description.trim()) e.description = 'Part Description is required.'
    if (type === 'CON') {
      if (!Number.isInteger(form.qty) || form.qty < 1)
        e.qty = 'Stock Quantity must be at least 1.'
      if (!Number.isInteger(minQty) || minQty < 0)
        e.minQty = 'Minimum stock cannot be negative.'
    } else {
      const serial = form.serialNbr.trim().toUpperCase()
      if (!serial || serial === '-') e.serialNbr = 'Serial Number is required.'
      else if (
        parts.some(
          (p) =>
            !p.unused &&
            p.id !== form.id &&
            p.partNbr === pn &&
            p.serialNbr.toUpperCase() === serial
        )
      )
        e.serialNbr =
          'Duplicate Part Number and Serial Number in active inventory.'
    }
    if (!form.stationId) e.stationId = 'Station is required.'
    if (!form.mainLocationId) e.mainLocationId = 'Main Location is required.'
    if (!form.companyId) e.companyId = 'Airlines Assignee is required.'
    if (!form.stateId) e.stateId = 'Status is required.'
    if (type === 'TLS' && form.liveAcReg && !form.liveDate)
      e.liveDate = 'Issued date is required.'
    if (form.cost < 0) e.cost = 'Cost cannot be negative.'
    setErrors(e)
    if (Object.keys(e).length) return

    const saved: Part = {
      ...form,
      id: form.id || newId('PT'),
      partNbr: pn,
      serialNbr: type === 'CON' ? '-' : form.serialNbr.trim().toUpperCase(),
      qty: type === 'CON' ? form.qty : 1,
    }
    // keep the catalog in sync (new PN, description, min stock, applicability)
    const existing = masterParts.find((m) => m.partNbr === pn)
    update((s) => ({
      masterParts: existing
        ? s.masterParts.map((m) =>
            m.partNbr === pn
              ? {
                  ...m,
                  name: description.trim().toUpperCase(),
                  minQty: type === 'CON' ? minQty : m.minQty,
                  aircraft,
                  status: 'ACTIVE',
                }
              : m
          )
        : [
            ...s.masterParts,
            {
              partNbr: pn,
              name: description.trim().toUpperCase(),
              minQty: type === 'CON' ? minQty : 0,
              remarks: '',
              type,
              aircraft,
              ataCode: '',
              status: 'ACTIVE',
              createdAt: todayIso(),
            },
          ],
      ...savePart(saved, isNew)(s),
    }))
    toast.success(isNew ? `${pn} added to inventory` : `${pn} updated`)
    onClose()
  }

  const title = readOnly
    ? `${typeLabel} Detail`
    : isNew
      ? `Add New ${typeLabel} Part`
      : `Edit ${typeLabel} Specifications`

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className='max-h-[90vh] overflow-y-auto sm:max-w-3xl'>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {!isNew && (
            <DialogDescription className='flex items-center gap-1.5'>
              <Info className='size-4' />
              Part Number and Description are editable in the Master Parts List.
            </DialogDescription>
          )}
        </DialogHeader>
        <fieldset disabled={readOnly} className='flex flex-col gap-5'>
          <Section title='Core Specifications'>
            <div className='grid gap-3 sm:grid-cols-2'>
              <Field
                label='Part Number'
                required
                htmlFor='pf-pn'
                error={errors.partNbr}
              >
                {isNew ? (
                  <div className='flex flex-col gap-1.5'>
                    <SearchSelect
                      id='pf-pn'
                      value={
                        catalog.some((c) => c.partNbr === form.partNbr)
                          ? form.partNbr
                          : ''
                      }
                      onChange={pickPartNbr}
                      placeholder='Pick from catalog…'
                      options={catalog.map((m) => ({
                        value: m.partNbr,
                        label: m.partNbr,
                        hint: m.name,
                      }))}
                    />
                    <Input
                      aria-label='New part number'
                      placeholder='…or type a new P/N, e.g. 066-01127-1301'
                      value={form.partNbr}
                      onChange={(e) =>
                        pickPartNbr(e.target.value.toUpperCase())
                      }
                    />
                  </div>
                ) : (
                  <Input id='pf-pn' value={form.partNbr} disabled />
                )}
              </Field>
              <Field
                label='Part Description'
                required
                htmlFor='pf-desc'
                error={errors.description}
              >
                <Input
                  id='pf-desc'
                  placeholder='e.g. RADOME, FLAP ACTUATOR'
                  value={description}
                  disabled={!isNew}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </Field>
              {type === 'CON' ? (
                <>
                  <Field
                    label='Stock Quantity'
                    required
                    htmlFor='pf-qty'
                    error={errors.qty}
                  >
                    <Input
                      id='pf-qty'
                      type='number'
                      min={1}
                      step={1}
                      value={Number.isNaN(form.qty) ? '' : form.qty}
                      onChange={(e) =>
                        set(
                          'qty',
                          e.target.value === ''
                            ? NaN
                            : Math.trunc(Number(e.target.value))
                        )
                      }
                    />
                  </Field>
                  <Field
                    label='Minimum Stock Alert'
                    htmlFor='pf-min'
                    error={errors.minQty}
                    hint='When total station stock falls at or below this value, a low stock alert is shown.'
                  >
                    <Input
                      id='pf-min'
                      type='number'
                      min={0}
                      step={1}
                      value={Number.isNaN(minQty) ? '' : minQty}
                      onChange={(e) =>
                        setMinQty(
                          e.target.value === ''
                            ? NaN
                            : Math.trunc(Number(e.target.value))
                        )
                      }
                    />
                  </Field>
                </>
              ) : (
                <Field
                  label='Serial Number'
                  required
                  htmlFor='pf-sn'
                  error={errors.serialNbr}
                >
                  <Input
                    id='pf-sn'
                    placeholder={
                      type === 'TLS' ? 'e.g. TL-001 or Serial' : 'e.g. 11380'
                    }
                    value={form.serialNbr}
                    onChange={(e) =>
                      set('serialNbr', e.target.value.toUpperCase())
                    }
                  />
                </Field>
              )}
              <Field label='PO Number' htmlFor='pf-po'>
                <Input
                  id='pf-po'
                  placeholder='Purchase Order Number...'
                  value={form.poNbr}
                  onChange={(e) => set('poNbr', e.target.value.toUpperCase())}
                />
              </Field>
              <Field label='Cost Value' htmlFor='pf-cost' error={errors.cost}>
                <Input
                  id='pf-cost'
                  type='number'
                  min={0}
                  value={form.cost}
                  onChange={(e) => set('cost', Number(e.target.value) || 0)}
                />
              </Field>
              <Field label='Aircraft Applicability' className='sm:col-span-2'>
                <MultiPicker
                  values={aircraft}
                  onChange={setAircraft}
                  options={aircraftRegs.map((r) => ({ value: r, label: r }))}
                  placeholder='-- Search & Select Aircraft Applicability --'
                  emptyText='No aircraft applicability selected.'
                  bulk
                />
              </Field>
            </div>
          </Section>

          <Section title='Storage Location & Supplier'>
            <LocationFields
              idPrefix='pf'
              value={form}
              stations={actionStations}
              lockStation={!isNew}
              errors={errors}
              onChange={(loc) => setForm((f) => ({ ...f, ...loc }))}
            />
            {!isNew && (
              <p className='-mt-1 text-xs text-muted-foreground'>
                Use Relocate to move the part to another station.
              </p>
            )}
            <div className='grid gap-3 sm:grid-cols-2'>
              <Field
                label='Airlines Assignee'
                required
                error={errors.companyId}
              >
                <Select
                  value={form.companyId}
                  onValueChange={(v) => set('companyId', v)}
                >
                  <SelectTrigger className='w-full'>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {companies.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label='Vendor Supplier'>
                <SearchSelect
                  value={form.vendorId}
                  onChange={(v) => set('vendorId', v)}
                  allLabel='(none)'
                  options={vendors
                    .filter(
                      (v) => v.status === 'ACTIVE' || v.id === form.vendorId
                    )
                    .map((v) => ({ value: v.id, label: v.name }))}
                />
              </Field>
            </div>
          </Section>

          <Section title='Status & Condition'>
            <div className='grid gap-3 sm:grid-cols-3'>
              <Field label='Status' required error={errors.stateId}>
                <SearchSelect
                  value={form.stateId}
                  placeholder='-- Select Status --'
                  onChange={(v) =>
                    setForm((f) => ({ ...f, stateId: v, subStateId: '' }))
                  }
                  options={typeStates.map((s) => ({
                    value: s.id,
                    label: s.code,
                    hint: s.name,
                  }))}
                />
              </Field>
              <Field label='Condition'>
                <SearchSelect
                  value={form.subStateId}
                  onChange={(v) => set('subStateId', v)}
                  allLabel='(none)'
                  disabled={!form.stateId}
                  options={conditions.map((s) => ({
                    value: s.id,
                    label: s.code,
                    hint: s.name,
                  }))}
                />
              </Field>
              {type !== 'TLS' && (
                <Field label='Expired Date' htmlFor='pf-exp'>
                  <Input
                    id='pf-exp'
                    type='date'
                    value={form.expiryDate}
                    onChange={(e) => set('expiryDate', e.target.value)}
                  />
                </Field>
              )}
            </div>
          </Section>

          {type === 'TLS' && (
            <>
              <Section title='Calibration Tracking & Validity'>
                <div className='grid gap-3 sm:grid-cols-3'>
                  <Field label='Calibration UOM'>
                    <Select
                      value={form.calibUom}
                      onValueChange={(v) => set('calibUom', v as CalibUom)}
                    >
                      <SelectTrigger className='w-full'>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {(['DAYS', 'WEEKS', 'MONTHS', 'YEARS'] as const).map(
                          (u) => (
                            <SelectItem key={u} value={u}>
                              {u.charAt(0) + u.slice(1).toLowerCase()}
                            </SelectItem>
                          )
                        )}
                      </SelectContent>
                    </Select>
                  </Field>
                  <Field label='Calibration Interval' htmlFor='pf-cal-int'>
                    <Input
                      id='pf-cal-int'
                      type='number'
                      min={1}
                      step={1}
                      placeholder='e.g. 10'
                      value={form.calibInterval || ''}
                      onChange={(e) =>
                        set(
                          'calibInterval',
                          Math.max(0, Math.trunc(Number(e.target.value)))
                        )
                      }
                    />
                  </Field>
                  <Field label='Last Calibrated Date' htmlFor='pf-cal-last'>
                    <Input
                      id='pf-cal-last'
                      type='date'
                      value={form.lastCalibrated}
                      onChange={(e) => set('lastCalibrated', e.target.value)}
                    />
                  </Field>
                </div>
              </Section>
              <Section title='Aircraft Issued'>
                <div className='grid gap-3 sm:grid-cols-3'>
                  <Field label='Aircraft Registration'>
                    <SearchSelect
                      value={form.liveAcReg}
                      onChange={(v) => set('liveAcReg', v)}
                      allLabel='(not issued)'
                      options={aircraftRegs.map((r) => ({
                        value: r,
                        label: r,
                      }))}
                    />
                  </Field>
                  <Field
                    label='Issued Date'
                    htmlFor='pf-live-date'
                    error={errors.liveDate}
                  >
                    <Input
                      id='pf-live-date'
                      type='date'
                      value={form.liveDate}
                      onChange={(e) => set('liveDate', e.target.value)}
                    />
                  </Field>
                  <Field label='Issued By Staff / Engineer'>
                    <SearchSelect
                      value={form.liveBy}
                      onChange={(v) => set('liveBy', v)}
                      allLabel='(none)'
                      options={staff.map((s) => ({
                        value: s.name,
                        label: s.name,
                        hint: s.designation,
                      }))}
                    />
                  </Field>
                </div>
              </Section>
            </>
          )}

          <Field label='Remarks' htmlFor='pf-remarks'>
            <Textarea
              id='pf-remarks'
              rows={3}
              placeholder='Write any remarks here...'
              value={form.remarks}
              onChange={(e) => set('remarks', e.target.value)}
            />
          </Field>
        </fieldset>
        <DialogFooter>
          <Button variant='outline' onClick={onClose}>
            {readOnly ? 'Close' : 'Cancel'}
          </Button>
          {!readOnly && (
            <Button variant='success' onClick={save}>
              <Save /> Save Part
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
