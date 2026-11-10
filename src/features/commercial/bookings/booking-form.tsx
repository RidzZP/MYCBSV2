import { useMemo, useState } from 'react'
import { format } from 'date-fns'
import { Calculator, ListPlus, Save } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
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
import { parseSkedDate } from '@/features/flight-sked/data/flight-segments'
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
import { currentUser, getFlightsByDate, nextBookingId } from '../data/mock'
import { type Booking, type BookingRates } from '../data/schema'
import { useCommercialStore } from '../data/store'
import { saveBooking } from './actions'
import { CreateCompanyDialog } from './create-company-dialog'
import { CustomerCombobox } from './customer-combobox'
import { DimsEditor } from './dims-editor'
import {
  type BookingDraft,
  emptyDraft,
  isPrevUsed,
  isSkedDate,
  splitAwbs,
} from './helpers'
import { NumberInput } from './number-input'
import { SecondFlightPicker } from './second-flight-picker'

type BookingFormProps = {
  mode: 'new' | 'update'
  /** flight currently selected in the flights grid */
  flight: FlightSegment
  booking?: Booking
  onSaved: (booking: Booking) => void
}

const theme = {
  new: {
    title: 'Create New Bookings',
    header: 'bg-[#00FF00] text-black',
    secondTitle: 'Second Flight',
    save: 'Save New Booking',
    saveClass: 'bg-[#33CC33] text-white hover:bg-[#2DB82D]',
  },
  update: {
    title: 'Selected Booking',
    header: 'bg-[#FF9900] text-black',
    secondTitle: 'Onward Flight',
    save: 'UPDATE Booking',
    saveClass: 'bg-[#FF9900] text-black hover:bg-[#E68A00]',
  },
} as const

function Section({
  title,
  children,
  className,
}: {
  title: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <fieldset className={cn('rounded-md border p-3', className)}>
      <legend className='px-1 text-sm font-semibold'>{title}</legend>
      {children}
    </fieldset>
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
    booking ? structuredClone(booking) : emptyDraft(flight)
  )
  const [awbText, setAwbText] = useState(
    booking ? booking.awbNbrs.map(formatAwb).join('\n') : ''
  )
  const [companyDialog, setCompanyDialog] = useState<string | null>(null)
  const [errors, setErrors] = useState<string[]>([])

  const set = <K extends keyof BookingDraft>(key: K, value: BookingDraft[K]) =>
    setDraft((d) => ({ ...d, [key]: value }))
  const setRate = <K extends keyof BookingRates>(key: K, value: BookingRates[K]) =>
    setDraft((d) => ({ ...d, rates: { ...d.rates, [key]: value } }))

  /** Flight 1 segment (update mode may move the booking to another flight). */
  const first = useMemo(() => {
    if (draft.fltNbr1 === flight.fltNbr && draft.fltDate1 === flight.startDate)
      return flight
    if (!isSkedDate(draft.fltDate1)) return null
    return (
      getFlightsByDate(parseSkedDate(draft.fltDate1)).find(
        (f) => f.fltNbr === draft.fltNbr1
      ) ?? null
    )
  }, [draft.fltNbr1, draft.fltDate1, flight])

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

  const pickSecond = (f: FlightSegment | null) => {
    if (!first) return
    setDraft((d) =>
      f
        ? {
            ...d,
            fltNbr2: f.fltNbr,
            fltDate2: f.startDate,
            viaStn: first.stnEnd,
            endStn: f.stnEnd,
          }
        : { ...d, fltNbr2: '', fltDate2: '', viaStn: '', endStn: first.stnEnd }
    )
  }

  const save = () => {
    const errs: string[] = []
    if (!draft.customerName) errs.push('Customer is required.')
    if (draft.weight <= 0) errs.push('Total weight must be greater than 0.')
    if (qtyMismatch)
      errs.push("Total quantity doesn't match with detail quantity.")
    if (!draft.fltNbr1.trim()) errs.push('Flight 1 number is required.')
    if (!isSkedDate(draft.fltDate1))
      errs.push('Flight 1 date must be in dd-MMM-yy format (e.g. 05-Nov-26).')
    if (draft.fltNbr2.trim() && !isSkedDate(draft.fltDate2))
      errs.push('Flight 2 date must be in dd-MMM-yy format.')
    if (!draft.startStn.trim() || !draft.endStn.trim())
      errs.push('Start and End station are required.')
    setErrors(errs)
    if (errs.length) return

    const chargeableWgt =
      draft.rates.chargeableWgt || Math.max(draft.weight, draft.rates.volumeWgt)
    const rates = { ...draft.rates, chargeableWgt }
    rates.estimatedRevenue = calculateRevenue(rates)

    const now = new Date()
    const saved: Booking = {
      ...draft,
      awbNbrs: splitAwbs(awbText).map((a) => a.replace(/[\s-]/g, '')),
      fltNbr1: draft.fltNbr1.trim(),
      fltNbr2: draft.fltNbr2.trim(),
      fltDate2: draft.fltNbr2.trim() ? draft.fltDate2 : '',
      startStn: draft.startStn.trim().toUpperCase(),
      viaStn: draft.viaStn.trim().toUpperCase(),
      endStn: draft.endStn.trim().toUpperCase(),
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

  return (
    <Card className='gap-0 overflow-hidden py-0' data-testid={`${p}-form`}>
      <div className={cn('px-4 py-2 font-bold', t.header)}>{t.title}</div>
      <CardContent className='flex flex-col gap-4 p-4'>
        {/* Flight details (folds the legacy inline edit into update mode) */}
        <Section title='Flight Details'>
          <div className='grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7'>
            <Field label='Flight 1' htmlFor={`${p}-flt1`}>
              <Input
                id={`${p}-flt1`}
                value={draft.fltNbr1}
                readOnly={onlyNew}
                maxLength={15}
                onChange={(e) => set('fltNbr1', e.target.value.toUpperCase())}
              />
            </Field>
            <Field label='Flight 1 Date' htmlFor={`${p}-fltd1`}>
              <Input
                id={`${p}-fltd1`}
                value={draft.fltDate1}
                readOnly={onlyNew}
                maxLength={10}
                placeholder='dd-MMM-yy'
                onChange={(e) => set('fltDate1', e.target.value)}
              />
            </Field>
            <Field label='Flight 2' htmlFor={`${p}-flt2`}>
              <Input
                id={`${p}-flt2`}
                value={draft.fltNbr2}
                readOnly={onlyNew}
                maxLength={15}
                onChange={(e) => set('fltNbr2', e.target.value.toUpperCase())}
              />
            </Field>
            <Field label='Flight 2 Date' htmlFor={`${p}-fltd2`}>
              <Input
                id={`${p}-fltd2`}
                value={draft.fltDate2}
                readOnly={onlyNew}
                maxLength={10}
                placeholder='dd-MMM-yy'
                onChange={(e) => set('fltDate2', e.target.value)}
              />
            </Field>
            {(['startStn', 'viaStn', 'endStn'] as const).map((k) => (
              <Field
                key={k}
                label={{ startStn: 'Start', viaStn: 'VIA', endStn: 'End' }[k]}
                htmlFor={`${p}-${k}`}
              >
                <Input
                  id={`${p}-${k}`}
                  value={draft[k]}
                  readOnly={onlyNew}
                  maxLength={4}
                  onChange={(e) => set(k, e.target.value.toUpperCase())}
                />
              </Field>
            ))}
          </div>
        </Section>

        <Section title='Trans-shipment'>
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
                <Input
                  id={`${p}-${k}`}
                  value={draft[k]}
                  maxLength={10}
                  onChange={(e) => set(k, e.target.value)}
                />
              </Field>
            ))}
          </div>
        </Section>

        <Section title={t.secondTitle}>
          {first ? (
            <SecondFlightPicker
              first={first}
              fltNbr2={draft.fltNbr2}
              fltDate2={draft.fltDate2}
              onPick={pickSecond}
            />
          ) : (
            <p className='text-xs text-muted-foreground'>
              Flight 1 is not in the published schedule — enter Flight 2
              manually above.
            </p>
          )}
        </Section>

        <Section title='Cargo Description'>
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

        <Section title='Cargo Dimensions'>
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
              <Field label='TTL Vol (cbm)' htmlFor={`${p}-vol`} className='w-32'>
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
          <Section title='Remarks'>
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
          <Section title='Cargo Classifications'>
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
          <Section title='Cargo Rates'>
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

        <Section title='Booking Status'>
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
          <Button type='button' className={t.saveClass} onClick={save}>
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
