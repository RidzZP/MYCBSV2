import { useMemo, useState } from 'react'
import { addDays, format, parseISO } from 'date-fns'
import {
  BriefcaseMedical,
  Gamepad2,
  Plane,
  Plus,
  Ticket,
  UserRound,
} from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { FormField, Pill, SearchInput } from '../components/shared'
import { useDebounced } from '../components/utils'
import {
  getSourceFlights,
  ISO_DATE,
  MAX_FLIGHTS_PER_SCHEDULE,
  SOURCE_MAX_RANGE_DAYS,
  timePart,
} from '../data/logic'
import { useDispatcherStore } from '../data/store'
import {
  itemTypeTabLabel,
  type ScheduleFlight,
  type ScheduleItemType,
  scheduleItemTypes,
} from '../data/types'
import { itemCount } from './form-logic'

const typeIcon: Record<
  ScheduleItemType,
  React.ComponentType<{ className?: string }>
> = {
  FLIGHT: Plane,
  COMMERCIAL: Ticket,
  MEDEX: BriefcaseMedical,
  SIMULATOR: Gamepad2,
  STAFF: UserRound,
}

let localKey = 0
const nextKey = () => `item-${Date.now().toString(36)}-${++localKey}`

type ItemPickerProps = {
  selected: ScheduleFlight[]
  editingId: string | null
  onAdd: (flights: ScheduleFlight[], autoCrew: boolean) => void
}

/** "Schedule Details": add MY Indo flights, extra-crew flights or events. */
export function ItemPicker({ selected, editingId, onAdd }: ItemPickerProps) {
  const [type, setType] = useState<ScheduleItemType>('FLIGHT')
  const full = itemCount(selected) >= MAX_FLIGHTS_PER_SCHEDULE

  const add = (flights: ScheduleFlight[], autoCrew: boolean) => {
    if (full) {
      toast.error(
        `A schedule can hold up to ${MAX_FLIGHTS_PER_SCHEDULE} items.`
      )
      return false
    }
    onAdd(flights, autoCrew)
    return true
  }

  return (
    <div className='flex flex-col gap-3'>
      <Tabs value={type} onValueChange={(v) => setType(v as ScheduleItemType)}>
        <TabsList className='h-auto flex-wrap'>
          {scheduleItemTypes.map((t) => {
            const Icon = typeIcon[t]
            return (
              <TabsTrigger key={t} value={t} className='gap-1.5'>
                <Icon className='size-4' /> {itemTypeTabLabel[t]}
              </TabsTrigger>
            )
          })}
        </TabsList>
      </Tabs>
      {type === 'FLIGHT' && (
        <FlightSource
          selected={selected}
          editingId={editingId}
          onAdd={(f) => add([f], true)}
        />
      )}
      {type === 'COMMERCIAL' && (
        <CommercialForm onAdd={(f) => add([f], false)} />
      )}
      {(type === 'MEDEX' || type === 'SIMULATOR' || type === 'STAFF') && (
        <EventForm key={type} type={type} onAdd={(legs) => add(legs, false)} />
      )}
      <p className='text-xs text-muted-foreground'>
        {itemCount(selected)} / {MAX_FLIGHTS_PER_SCHEDULE} items in this
        schedule
      </p>
    </div>
  )
}

function FlightSource({
  selected,
  editingId,
  onAdd,
}: {
  selected: ScheduleFlight[]
  editingId: string | null
  onAdd: (f: ScheduleFlight) => void
}) {
  const schedules = useDispatcherStore((s) => s.schedules)
  const [start, setStart] = useState(() => format(new Date(), ISO_DATE))
  const [end, setEnd] = useState(() => format(addDays(new Date(), 7), ISO_DATE))
  const [query, setQuery] = useState('')
  const term = useDebounced(query).trim().toLowerCase()
  const rangeError =
    end < start
      ? 'End Date must be on or after Start Date.'
      : (parseISO(end).getTime() - parseISO(start).getTime()) / 86400000 >
          SOURCE_MAX_RANGE_DAYS
        ? `Date range for flight source is limited to ${SOURCE_MAX_RANGE_DAYS} days.`
        : ''
  const source = useMemo(
    () => (rangeError ? [] : getSourceFlights(start, end)),
    [start, end, rangeError]
  )
  const scheduledKeys = useMemo(() => {
    const m = new Map<string, number>()
    for (const s of schedules)
      if (!s.deleted && s.id !== editingId)
        for (const f of s.flights)
          m.set(f.key, Math.max(m.get(f.key) ?? 0, s.revisionNumber))
    return m
  }, [schedules, editingId])
  const chosen = new Set(selected.map((f) => f.key))
  const list = source.filter(
    (f) =>
      !chosen.has(f.key) &&
      (!term ||
        [
          f.flightNumber,
          f.aircraftReg,
          `${f.depStn}-${f.arrStn}`,
          f.depStn,
          f.arrStn,
        ]
          .join(' ')
          .toLowerCase()
          .includes(term))
  )

  return (
    <div className='grid gap-3'>
      <div className='grid gap-3 sm:grid-cols-[1fr_auto_auto]'>
        <FormField label='Source Flight Schedule' required>
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder='Filter flight, aircraft, or route...'
          />
        </FormField>
        <FormField label='Start Date' htmlFor='src-start' required>
          <Input
            id='src-start'
            type='date'
            value={start}
            onChange={(e) => setStart(e.target.value)}
          />
        </FormField>
        <FormField label='End Date' htmlFor='src-end' required>
          <Input
            id='src-end'
            type='date'
            value={end}
            onChange={(e) => setEnd(e.target.value)}
          />
        </FormField>
      </div>
      {rangeError && <p className='text-sm text-destructive'>{rangeError}</p>}
      <div className='flex items-center justify-between text-xs text-muted-foreground'>
        <span>Flights departing from or arriving at a serviced station</span>
        <span>{list.length} flight(s)</span>
      </div>
      <div
        className='grid max-h-64 gap-1 overflow-y-auto rounded-md border p-1'
        data-testid='source-flights'
      >
        {list.length === 0 && (
          <p className='p-4 text-center text-sm text-muted-foreground'>
            No flight found.
          </p>
        )}
        {list.map((f) => {
          const rev = scheduledKeys.get(f.key)
          return (
            <button
              key={f.key}
              type='button'
              className='flex flex-wrap items-center gap-x-3 gap-y-1 rounded px-2 py-1.5 text-start text-sm hover:bg-muted'
              onClick={() => onAdd(f)}
              data-testid='source-flight'
            >
              <Plus className='size-4 text-primary' />
              <span className='w-24 font-semibold'>{f.flightNumber}</span>
              <span className='w-20'>{f.aircraftReg}</span>
              <span className='w-24'>
                {f.depStn} → {f.arrStn}
              </span>
              <span className='text-muted-foreground'>
                {format(parseISO(f.departureAt), 'EEE dd MMM')}{' '}
                {timePart(f.departureAt)}–{timePart(f.arrivalAt)}
              </span>
              {rev && <Pill tone='warning'>Scheduled · Rev. {rev}</Pill>}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function CommercialForm({ onAdd }: { onAdd: (f: ScheduleFlight) => void }) {
  const [v, setV] = useState({
    airline: '',
    flightNumber: '',
    depStn: 'CGK',
    arrStn: '',
    etd: '',
    eta: '',
  })
  const set = (k: keyof typeof v, value: string) =>
    setV((x) => ({ ...x, [k]: value }))
  const submit = () => {
    const f = {
      airline: v.airline.trim(),
      flightNumber: v.flightNumber.trim().toUpperCase(),
      depStn: v.depStn.trim().toUpperCase(),
      arrStn: v.arrStn.trim().toUpperCase(),
    }
    if (!f.airline || !f.flightNumber || !f.depStn || !f.arrStn || !v.etd)
      return toast.error(
        'Complete Airline, Flight Number, From, To and ETD for the commercial flight.'
      )
    if (f.depStn === f.arrStn)
      return toast.error('From and To must be different stations.')
    if (f.arrStn === 'SIN' && !v.eta)
      return toast.error('ETA is required for a flight to SIN.')
    if (v.eta && v.eta <= v.etd) return toast.error('ETA must be after ETD.')
    onAdd({
      key: nextKey(),
      sequence: 0,
      flightType: 'COMMERCIAL',
      ...f,
      legType: null,
      legLocation: '',
      aircraftReg: '',
      departureAt: v.etd,
      arrivalAt: v.eta,
    })
    setV({
      airline: v.airline,
      flightNumber: '',
      depStn: 'CGK',
      arrStn: '',
      etd: '',
      eta: '',
    })
  }
  return (
    <div className='grid gap-3 sm:grid-cols-3 lg:grid-cols-6'>
      <FormField label='Airline' htmlFor='cm-airline' required>
        <Input
          id='cm-airline'
          maxLength={60}
          placeholder='e.g. Batik Air'
          value={v.airline}
          onChange={(e) => set('airline', e.target.value)}
        />
      </FormField>
      <FormField label='Flight Number' htmlFor='cm-flt' required>
        <Input
          id='cm-flt'
          maxLength={20}
          placeholder='e.g. ID6570'
          value={v.flightNumber}
          onChange={(e) => set('flightNumber', e.target.value)}
        />
      </FormField>
      <FormField label='From' htmlFor='cm-from' required>
        <Input
          id='cm-from'
          maxLength={10}
          value={v.depStn}
          onChange={(e) => set('depStn', e.target.value)}
        />
      </FormField>
      <FormField label='To' htmlFor='cm-to' required>
        <Input
          id='cm-to'
          maxLength={10}
          placeholder='SUB'
          value={v.arrStn}
          onChange={(e) => set('arrStn', e.target.value)}
        />
      </FormField>
      <FormField label='ETD (Local Time)' htmlFor='cm-etd' required>
        <Input
          id='cm-etd'
          type='datetime-local'
          value={v.etd}
          onChange={(e) => set('etd', e.target.value)}
        />
      </FormField>
      <FormField label='ETA (Local Time)' htmlFor='cm-eta'>
        <Input
          id='cm-eta'
          type='datetime-local'
          value={v.eta}
          onChange={(e) => set('eta', e.target.value)}
        />
      </FormField>
      <div className='sm:col-span-3 lg:col-span-6'>
        <Button type='button' variant='success' onClick={submit}>
          <Plus /> Add to Schedule
        </Button>
      </div>
    </div>
  )
}

function EventForm({
  type,
  onAdd,
}: {
  type: 'MEDEX' | 'SIMULATOR' | 'STAFF'
  onAdd: (legs: ScheduleFlight[]) => void
}) {
  const [v, setV] = useState({
    date: format(addDays(new Date(), 1), ISO_DATE),
    location: '',
    trip: 'BOTH',
    pickup: '07:00',
    ret: '16:00',
  })
  const set = (k: keyof typeof v, value: string) =>
    setV((x) => ({ ...x, [k]: value }))
  const hasPickup = v.trip !== 'RETURN'
  const hasReturn = v.trip !== 'PICKUP'
  const submit = () => {
    const missing = (
      [
        [v.date, 'Date'],
        [v.location.trim(), 'Location'],
        [!hasPickup || v.pickup, 'Pickup Time (WIB)'],
        [!hasReturn || v.ret, 'Return / Standby Time (WIB)'],
      ] as const
    ).find((x) => !x[0])
    if (missing) return toast.error(`${missing[1]} is required.`)
    if (hasPickup && hasReturn && v.ret <= v.pickup)
      return toast.error('Return Time must be after Pickup Time.')
    const key = nextKey()
    const leg = (
      legType: 'PICKUP' | 'RETURN',
      time: string
    ): ScheduleFlight => ({
      key: `${key}:${legType === 'PICKUP' ? 'P' : 'R'}`,
      sequence: 0,
      flightType: type,
      airline: '',
      legType,
      legLocation: v.location.trim().toUpperCase(),
      flightNumber: '',
      aircraftReg: '',
      depStn: '',
      arrStn: '',
      departureAt: `${v.date}T${time}`,
      arrivalAt: '',
    })
    onAdd([
      ...(hasPickup ? [leg('PICKUP', v.pickup)] : []),
      ...(hasReturn ? [leg('RETURN', v.ret)] : []),
    ])
    setV((x) => ({ ...x, location: '' }))
  }
  return (
    <div className='grid gap-3 sm:grid-cols-3 lg:grid-cols-5'>
      <FormField label='Date' htmlFor='ev-date' required>
        <Input
          id='ev-date'
          type='date'
          value={v.date}
          onChange={(e) => set('date', e.target.value)}
        />
      </FormField>
      <FormField label='Location' htmlFor='ev-loc' required>
        <Input
          id='ev-loc'
          maxLength={100}
          placeholder='e.g. NAMTC'
          value={v.location}
          onChange={(e) => set('location', e.target.value)}
        />
      </FormField>
      <FormField label='Trip' htmlFor='ev-trip' required>
        <Select value={v.trip} onValueChange={(x) => set('trip', x)}>
          <SelectTrigger id='ev-trip' className='w-full'>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value='BOTH'>Antar &amp; Pulang</SelectItem>
            <SelectItem value='PICKUP'>Antar saja</SelectItem>
            <SelectItem value='RETURN'>Pulang saja</SelectItem>
          </SelectContent>
        </Select>
      </FormField>
      {hasPickup && (
        <FormField label='Pickup Time (WIB)' htmlFor='ev-pickup' required>
          <Input
            id='ev-pickup'
            type='time'
            value={v.pickup}
            onChange={(e) => set('pickup', e.target.value)}
          />
        </FormField>
      )}
      {hasReturn && (
        <FormField
          label='Return / Standby Time (WIB)'
          htmlFor='ev-return'
          required
        >
          <Input
            id='ev-return'
            type='time'
            value={v.ret}
            onChange={(e) => set('ret', e.target.value)}
          />
        </FormField>
      )}
      <div className={cn('sm:col-span-3 lg:col-span-5')}>
        <Button type='button' variant='success' onClick={submit}>
          <Plus /> Add to Schedule
        </Button>
      </div>
    </div>
  )
}
