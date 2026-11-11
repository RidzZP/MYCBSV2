import { useMemo, useState } from 'react'
import { format } from 'date-fns'
import { Calculator, ChevronDown, ListPlus, Save } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { type FlightSegment } from '@/features/flight-sked/data/schema'
import { awbIssueLabel, formatAwb, validateAwb } from '../data/awb'
import { calculatePag, calculateRevenue, dimsQty, fmt } from '../data/calc'
import {
  bookingStatuses,
  type BookingStatusId,
  bookingTypes,
  cargoAttributes,
  type CargoAttributeKey,
  currencies,
  priorities,
} from '../data/constants'
import { currentUser, nextBookingId } from '../data/mock'
import {
  applyLegs,
  type Booking,
  bookingLegs,
  type BookingRates,
} from '../data/schema'
import { useCommercialStore } from '../data/store'
import { saveBooking } from './actions'
import { CreateCompanyDialog } from './create-company-dialog'
import { CustomerCombobox } from './customer-combobox'
import { DimsEditor } from './dims-editor'
import { FlightLegs } from './flight-legs'
import {
  type BookingDraft,
  emptyDraft,
  isPrevUsed,
  isSkedDate,
  splitAwbs,
} from './helpers'
import { NumberInput } from './number-input'
import { SkedDateInput } from './sked-date-input'

type BookingFormProps = {
  mode: 'new' | 'update'
  /** flight currently selected in the flights grid */
  flight: FlightSegment
  booking?: Booking
  onSaved: (booking: Booking) => void
}

const theme = {
  new: { title: 'Create New Booking', save: 'Save New Booking' },
  update: { title: 'Selected Booking', save: 'Update Booking' },
} as const

type SectionId =
  | 'flight'
  | 'trans'
  | 'cargo'
  | 'dims'
  | 'remarks'
  | 'classes'
  | 'rates'
  | 'status'

/** Accordion section (open state is owned by the form for "Expand all"). */
function Section({
  title,
  open,
  onOpenChange,
  children,
  className,
  testId,
}: {
  title: string
  open: boolean
  onOpenChange: (open: boolean) => void
  children: React.ReactNode
  className?: string
  testId?: string
}) {
  return (
    <Collapsible
      open={open}
      onOpenChange={onOpenChange}
      className={cn('rounded-md border', className)}
      data-testid={testId}
    >
      <CollapsibleTrigger className='flex w-full items-center gap-2 px-3 py-2 text-start text-sm font-semibold hover:bg-muted/50'>
        <ChevronDown
          className={cn(
            'size-4 shrink-0 transition-transform',
            !open && '-rotate-90'
          )}
        />
        {title}
      </CollapsibleTrigger>
      <CollapsibleContent className='border-t p-3'>
        {children}
      </CollapsibleContent>
    </Collapsible>
  )
}

function Field({
  label,
  htmlFor,
  children,
  className,
}: {
  label: string
  htmlFor: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn('grid content-start gap-1', className)}>
      <Label htmlFor={htmlFor} className='text-xs'>
        {label}
      </Label>
      {children}
    </div>
  )
}

/** Panel1 "Create New Bookings" / Panel2 "Selected Booking". */
export function BookingForm({
  mode,
  flight,
  booking,
  onSaved,
}: BookingFormProps) {
  const t = theme[mode]
  const p = mode === 'new' ? 'bk' : 'sb'
  const update = useCommercialStore((s) => s.update)
  const awbs = useCommercialStore((s) => s.awbs)
  const partners = useCommercialStore((s) => s.partners)

  const [draft, setDraft] = useState<BookingDraft>(() =>
    booking
      ? { ...structuredClone(booking), legs: bookingLegs(booking) }
      : emptyDraft(flight)
  )
  const [awbText, setAwbText] = useState(
    booking ? booking.awbNbrs.map(formatAwb).join('\n') : ''
  )
  const [companyDialog, setCompanyDialog] = useState<string | null>(null)
  const [errors, setErrors] = useState<string[]>([])

  const set = <K extends keyof BookingDraft>(key: K, value: BookingDraft[K]) =>
    setDraft((d) => ({ ...d, [key]: value }))
  const setRate = <K extends keyof BookingRates>(
    key: K,
    value: BookingRates[K]
  ) => setDraft((d) => ({ ...d, rates: { ...d.rates, [key]: value } }))

  const qtyMismatch = draft.dims.length > 0 && draft.qty !== dimsQty(draft.dims)

  const awbWarnings = useMemo(
    () =>
      splitAwbs(awbText).flatMap((line) => {
        const msgs: string[] = []
        const issue = validateAwb(line)
        if (issue) msgs.push(awbIssueLabel[issue])
        if (isPrevUsed(awbs, line, booking?.id ?? null))
          msgs.push('Prev.Used — already used by another booking')
        return msgs.map((m) => `${line}: ${m}`)
      }),
    [awbText, awbs, booking?.id]
  )

  const customer = partners.find(
    (x) => !x.deleted && x.companyName === draft.customerName
  )
  const availableAwbs = useMemo(() => {
    const used = new Set(splitAwbs(awbText).map((a) => a.replace(/[\s-]/g, '')))
    return awbs
      .filter(
        (r) =>
          !used.has(r.awb) &&
          ((customer &&
            r.companyId === customer.id &&
            (r.status === 100 || r.status === 6)) ||
            (!r.assigned && r.companyId === null && r.status === 0))
      )
      .slice(0, 30)
  }, [awbs, customer, awbText])

  const calcPag = () => {
    const r = calculatePag({
      dims: draft.dims,
      volume: draft.volume,
      weight: draft.weight,
      pivotWeight: draft.pivotWeight,
      currentPag: draft.estPag,
    })
    setDraft((d) => ({
      ...d,
      volume: r.volume,
      estPag: d.attributes.useBulk ? 0 : r.pag,
      rates: {
        ...d.rates,
        volumeWgt: r.volumeWgt,
        chargeableWgt: r.chargeableWgt,
      },
    }))
  }

  const calcRevenue = () =>
    setRate('estimatedRevenue', calculateRevenue(draft.rates))

  const toggleAttr = (key: CargoAttributeKey, on: boolean) =>
    setDraft((d) => {
      const attributes = { ...d.attributes, [key]: on }
      return {
        ...d,
        attributes,
        otherInstructions: cargoAttributes
          .filter((a) => attributes[a.key])
          .map((a) => a.phrase)
          .join(' '),
        estPag: key === 'useBulk' && on ? 0 : d.estPag,
      }
    })

  const save = () => {
    const errs: string[] = []
    if (!draft.customerName) errs.push('Customer is required.')
    if (draft.weight <= 0) errs.push('Total weight must be greater than 0.')
    if (qtyMismatch)
      errs.push("Total quantity doesn't match with detail quantity.")
    draft.legs.forEach((l, i) => {
      const n = i + 1
      if (!l.fltNbr.trim()) errs.push(`Leg ${n}: flight number is required.`)
      if (!isSkedDate(l.fltDate))
        errs.push(`Leg ${n}: flight date is required.`)
      if (!l.from.trim() || !l.to.trim())
        errs.push(`Leg ${n}: From and To station are required.`)
    })
    setErrors(errs)
    if (errs.length) return

    const chargeableWgt =
      draft.rates.chargeableWgt || Math.max(draft.weight, draft.rates.volumeWgt)
    const rates = { ...draft.rates, chargeableWgt }
    rates.estimatedRevenue = calculateRevenue(rates)

    const now = new Date()
    const legs = draft.legs.map((l) => ({
      fltNbr: l.fltNbr.trim(),
      fltDate: l.fltDate,
      from: l.from.trim().toUpperCase(),
      to: l.to.trim().toUpperCase(),
    }))
    const saved: Booking = {
      ...applyLegs(draft, legs),
      awbNbrs: splitAwbs(awbText).map((a) => a.replace(/[\s-]/g, '')),
      rates,
      id: booking?.id ?? nextBookingId(),
      agentId: booking?.agentId ?? currentUser.agentId,
      bookingGroup: booking?.bookingGroup ?? currentUser.bookingGroup,
      dateCreated: booking?.dateCreated ?? format(now, 'dd-MMM-yy'),
      timeCreated: booking?.timeCreated ?? format(now, 'HH:mm'),
      deleted: false,
    }
    update(saveBooking(saved, currentUser.name))
    toast.success(
      mode === 'new'
        ? `Booking ${saved.id} created on ${saved.fltNbr1} ${saved.fltDate1}`
        : `Booking ${saved.id} updated`
    )
    if (awbWarnings.length)
      toast.warning('Saved with AWB warnings', {
        description: awbWarnings.join('\n'),
      })
    onSaved(saved)
  }

  const onlyNew = mode === 'new'

  // all sections open by default; Trans-shipment only when it has a value
  const [openMap, setOpenMap] = useState<Record<SectionId, boolean>>(() => ({
    flight: true,
    trans: [
      draft.inwardFltNbr,
      draft.inwardFltDate,
      draft.outwardFltNbr,
      draft.outwardFltDate,
    ].some(Boolean),
    cargo: true,
    dims: true,
    remarks: true,
    classes: true,
    rates: true,
    status: true,
  }))
  // "Expand all" intent: checked by default, toggling opens/closes every section
  const [expandAll, setExpandAll] = useState(true)
  const sec = (id: SectionId) => ({
    open: openMap[id],
    onOpenChange: (o: boolean) => setOpenMap((m) => ({ ...m, [id]: o })),
  })
  const setAll = (o: boolean) =>
    setOpenMap(
      (m) =>
        Object.fromEntries(Object.keys(m).map((k) => [k, o])) as Record<
          SectionId,
          boolean
        >
    )

  return (
    <Card className='gap-0 overflow-hidden py-0' data-testid={`${p}-form`}>
      <div className='flex items-center justify-between gap-2 border-b bg-muted/60 px-4 py-2.5'>
        <span className='font-semibold'>
          {t.title}
          {booking && (
            <span className='ms-2 font-normal text-muted-foreground'>
              #{booking.id}
            </span>
          )}
        </span>
        <label
          htmlFor={`${p}-expand-all`}
          className='flex cursor-pointer items-center gap-2 text-sm'
        >
          <Checkbox
            id={`${p}-expand-all`}
            checked={expandAll}
            onCheckedChange={(v) => {
              setExpandAll(v === true)
              setAll(v === true)
            }}
          />
          Expand all
        </label>
      </div>
      <CardContent className='flex flex-col gap-3 p-4'>
        <Section
          title='Flight Details'
          {...sec('flight')}
          testId={`${p}-sec-flight`}
        >
          <FlightLegs
            idPrefix={p}
            legs={draft.legs}
            lockFirst={onlyNew}
            onChange={(legs) => set('legs', legs)}
          />
        </Section>

        <Section title='Trans-shipment' {...sec('trans')}>
          <div className='grid grid-cols-2 gap-3 sm:grid-cols-4'>
            {(
              [
                ['inwardFltNbr', 'Inward Flt Nbr'],
                ['inwardFltDate', 'Inward Flt Date'],
                ['outwardFltNbr', 'Outward Flt Nbr'],
                ['outwardFltDate', 'Outward Flt Date'],
              ] as const
            ).map(([k, label]) => (
              <Field key={k} label={label} htmlFor={`${p}-${k}`}>
                {k.endsWith('Date') ? (
                  <SkedDateInput
                    id={`${p}-${k}`}
                    value={draft[k]}
                    clearable
                    onChange={(v) => set(k, v)}
                  />
                ) : (
                  <Input
                    id={`${p}-${k}`}
                    value={draft[k]}
                    maxLength={10}
                    onChange={(e) => set(k, e.target.value.toUpperCase())}
                  />
                )}
              </Field>
            ))}
          </div>
        </Section>

        <Section title='Cargo Description' {...sec('cargo')}>
          <div className='grid gap-3 sm:grid-cols-2 lg:grid-cols-4'>
            <Field label='Booking Type' htmlFor={`${p}-type`}>
              <Select
                value={String(draft.bookingTypeId)}
                onValueChange={(v) => set('bookingTypeId', Number(v))}
              >
                <SelectTrigger id={`${p}-type`} className='w-full'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {bookingTypes.map((x) => (
                    <SelectItem key={x.id} value={String(x.id)}>
                      {x.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label='Cargo Priority' htmlFor={`${p}-prio`}>
              <Select
                value={String(draft.priorityId)}
                onValueChange={(v) => set('priorityId', Number(v))}
              >
                <SelectTrigger id={`${p}-prio`} className='w-full'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {priorities.map((x) => (
                    <SelectItem key={x.id} value={String(x.id)}>
                      {x.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label='PIC' htmlFor={`${p}-pic`}>
              <Input
                id={`${p}-pic`}
                value={draft.pic}
                onChange={(e) => set('pic', e.target.value)}
              />
            </Field>
            <Field label='Cust *' htmlFor={`${p}-cust`}>
              <CustomerCombobox
                id={`${p}-cust`}
                value={draft.customerName}
                onChange={(v) => set('customerName', v)}
                onCreate={(typed) => setCompanyDialog(typed)}
              />
            </Field>
            <Field
              label='AWB (one per line)'
              htmlFor={`${p}-awb`}
              className='sm:col-span-2'
            >
              <div className='flex gap-2'>
                <Textarea
                  id={`${p}-awb`}
                  value={awbText}
                  rows={3}
                  className='font-mono'
                  placeholder='585-12345675'
                  onChange={(e) => setAwbText(e.target.value)}
                />
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      type='button'
                      variant='outline'
                      size='icon'
                      aria-label='Pick available AWB'
                      title='Pick available AWB'
                    >
                      <ListPlus />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className='w-64 p-2' align='end'>
                    <p className='mb-2 text-xs text-muted-foreground'>
                      Unused AWB of {customer?.companyName ?? 'the customer'}{' '}
                      and the free pool
                    </p>
                    <div className='flex max-h-56 flex-col overflow-auto'>
                      {availableAwbs.length === 0 && (
                        <span className='text-xs'>No AWB available.</span>
                      )}
                      {availableAwbs.map((r) => (
                        <button
                          key={r.awb}
                          type='button'
                          className='rounded px-2 py-1 text-start font-mono text-xs hover:bg-accent'
                          onClick={() =>
                            setAwbText((txt) =>
                              [...splitAwbs(txt), formatAwb(r.awb)].join('\n')
                            )
                          }
                        >
                          {formatAwb(r.awb)}{' '}
                          <span className='text-muted-foreground'>
                            {r.companyId ? '' : '(free)'}
                          </span>
                        </button>
                      ))}
                    </div>
                  </PopoverContent>
                </Popover>
              </div>
              {awbWarnings.length > 0 && (
                <ul
                  className='text-xs text-red-600'
                  data-testid={`${p}-awb-warnings`}
                >
                  {awbWarnings.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              )}
            </Field>
            <Field label='Item' htmlFor={`${p}-item`}>
              <Input
                id={`${p}-item`}
                value={draft.itemDetails}
                onChange={(e) => set('itemDetails', e.target.value)}
              />
            </Field>
            <Field label='Desc' htmlFor={`${p}-desc`}>
              <Input
                id={`${p}-desc`}
                value={draft.itemDescription}
                maxLength={300}
                onChange={(e) => set('itemDescription', e.target.value)}
              />
            </Field>
          </div>
        </Section>

        <Section title='Cargo Dimensions' {...sec('dims')}>
          <div className='flex flex-col gap-3'>
            <div className='grid grid-cols-3 gap-3 sm:w-fit sm:grid-cols-[repeat(3,9rem)]'>
              <Field label='Ttl Wgt (kg) *' htmlFor={`${p}-wgt`}>
                <NumberInput
                  id={`${p}-wgt`}
                  value={draft.weight}
                  onValueChange={(v) => set('weight', v)}
                />
              </Field>
              <Field label='Total Quantity' htmlFor={`${p}-qty`}>
                <NumberInput
                  id={`${p}-qty`}
                  value={draft.qty}
                  onValueChange={(v) => set('qty', Math.trunc(v))}
                  className={cn(qtyMismatch && 'border-red-600 ring-red-600')}
                />
              </Field>
              <Field label='Pivot Weight' htmlFor={`${p}-pivot`}>
                <NumberInput
                  id={`${p}-pivot`}
                  value={draft.pivotWeight}
                  onValueChange={(v) => set('pivotWeight', v)}
                />
              </Field>
            </div>
            <DimsEditor
              idPrefix={p}
              dims={draft.dims}
              onChange={(dims) => set('dims', dims)}
            />
            {qtyMismatch && (
              <p className='text-sm text-[#FF0000]'>
                Total quantity doesn&apos;t match with detail quantity (
                {dimsQty(draft.dims)}).
              </p>
            )}
            <div className='flex flex-wrap items-end gap-3'>
              <Button type='button' variant='outline' onClick={calcPag}>
                <Calculator /> Calculate Volume &amp; Estimated Cargo PAG Size
              </Button>
              <Field
                label='TTL Vol (cbm)'
                htmlFor={`${p}-vol`}
                className='w-32'
              >
                <NumberInput
                  id={`${p}-vol`}
                  value={draft.volume}
                  readOnly={draft.dims.length > 0}
                  onValueChange={(v) => set('volume', v)}
                />
              </Field>
              <Field
                label='Estimated Nbr of PAG'
                htmlFor={`${p}-pag`}
                className='w-36'
              >
                <NumberInput
                  id={`${p}-pag`}
                  value={draft.estPag}
                  onValueChange={(v) => set('estPag', v)}
                />
              </Field>
            </div>
          </div>
        </Section>

        <div className='grid gap-4 lg:grid-cols-2'>
          <Section title='Remarks' {...sec('remarks')}>
            <div className='grid gap-3'>
              <Field label='Instructions to Ground Ops' htmlFor={`${p}-gh`}>
                <Textarea
                  id={`${p}-gh`}
                  rows={2}
                  maxLength={200}
                  value={draft.instructionsToGH}
                  onChange={(e) => set('instructionsToGH', e.target.value)}
                />
              </Field>
              <Field label='Other Remarks' htmlFor={`${p}-other`}>
                <Textarea
                  id={`${p}-other`}
                  rows={2}
                  maxLength={200}
                  value={draft.otherInstructions}
                  onChange={(e) => set('otherInstructions', e.target.value)}
                />
              </Field>
            </div>
          </Section>
          <Section title='Cargo Classifications' {...sec('classes')}>
            <div className='grid grid-cols-2 gap-2 sm:grid-cols-3'>
              {cargoAttributes.map((a) => (
                <label
                  key={a.key}
                  className='flex items-center gap-2 text-sm'
                  htmlFor={`${p}-attr-${a.key}`}
                >
                  <Checkbox
                    id={`${p}-attr-${a.key}`}
                    checked={draft.attributes[a.key]}
                    onCheckedChange={(v) => toggleAttr(a.key, v === true)}
                  />
                  {a.label}
                </label>
              ))}
            </div>
          </Section>
        </div>

        {currentUser.fCommercialRevenue === 1 && (
          <Section title='Cargo Rates' {...sec('rates')}>
            <div className='grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6'>
              <Field label='Total Wgt (kg)' htmlFor={`${p}-r-twgt`}>
                <Input id={`${p}-r-twgt`} value={fmt(draft.weight)} readOnly />
              </Field>
              <Field label='Volume Wgt (kg)' htmlFor={`${p}-r-vwgt`}>
                <Input
                  id={`${p}-r-vwgt`}
                  value={fmt(draft.rates.volumeWgt)}
                  readOnly
                />
              </Field>
              <Field label='Chargeable Wgt (kg)' htmlFor={`${p}-r-cwgt`}>
                <NumberInput
                  id={`${p}-r-cwgt`}
                  value={draft.rates.chargeableWgt}
                  onValueChange={(v) => setRate('chargeableWgt', v)}
                />
              </Field>
              <Field label='Currency' htmlFor={`${p}-r-cur`}>
                <Select
                  value={String(draft.rates.currencyId)}
                  onValueChange={(v) => setRate('currencyId', Number(v))}
                >
                  <SelectTrigger id={`${p}-r-cur`} className='w-full'>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {currencies.map((c) => (
                      <SelectItem key={c.id} value={String(c.id)}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              {(
                [
                  ['rate', 'AirFreight rate /kg'],
                  ['fsc', 'FSC /kg'],
                  ['priority', 'Priority /kg'],
                  ['dgFee', 'DG Fee'],
                  ['awbFee', 'AWB Fee'],
                  ['otherFee', 'Other Fee'],
                ] as const
              ).map(([k, label]) => (
                <Field key={k} label={label} htmlFor={`${p}-r-${k}`}>
                  <NumberInput
                    id={`${p}-r-${k}`}
                    value={draft.rates[k]}
                    onValueChange={(v) => setRate(k, v)}
                  />
                </Field>
              ))}
              <Field
                label='Charges Remarks'
                htmlFor={`${p}-r-rem`}
                className='col-span-2'
              >
                <Input
                  id={`${p}-r-rem`}
                  value={draft.rates.chargesRemarks}
                  maxLength={200}
                  onChange={(e) => setRate('chargesRemarks', e.target.value)}
                />
              </Field>
              <Field
                label='Total Estimated Revenue'
                htmlFor={`${p}-r-rev`}
                className='col-span-2'
              >
                <div className='flex gap-2'>
                  <Input
                    id={`${p}-r-rev`}
                    value={fmt(draft.rates.estimatedRevenue)}
                    readOnly
                    className='font-semibold'
                  />
                  <Button type='button' variant='outline' onClick={calcRevenue}>
                    <Calculator /> Calculate Revenue
                  </Button>
                </div>
              </Field>
            </div>
          </Section>
        )}

        <Section title='Booking Status' {...sec('status')}>
          <div className='grid gap-3 sm:grid-cols-[12rem_1fr]'>
            <Field label='Status' htmlFor={`${p}-status`}>
              <Select
                value={String(draft.statusId)}
                onValueChange={(v) =>
                  set('statusId', Number(v) as BookingStatusId)
                }
              >
                <SelectTrigger id={`${p}-status`} className='w-full'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {bookingStatuses.map((s) => (
                    <SelectItem key={s.id} value={String(s.id)}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label='Status Remarks' htmlFor={`${p}-status-rem`}>
              <Input
                id={`${p}-status-rem`}
                value={draft.statusRemarks}
                maxLength={400}
                onChange={(e) => set('statusRemarks', e.target.value)}
              />
            </Field>
          </div>
          <p className='mt-2 text-xs text-muted-foreground'>
            New Reservation status needs to be Confirmed -3 days before STD.
          </p>
        </Section>

        {errors.length > 0 && (
          <ul className='rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300'>
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        )}

        <div className='flex justify-end'>
          <Button
            type='button'
            variant={mode === 'new' ? 'success' : 'warning'}
            onClick={save}
          >
            <Save /> {t.save}
          </Button>
        </div>
      </CardContent>

      <CreateCompanyDialog
        open={companyDialog !== null}
        onOpenChange={(o) => !o && setCompanyDialog(null)}
        initialName={companyDialog ?? ''}
        onCreated={(name) => set('customerName', name)}
      />
    </Card>
  )
}
