import { useMemo } from 'react'
import { Plus, Trash2 } from 'lucide-react'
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
import { type FlightLeg } from '../data/schema'
import { useCommercialStore } from '../data/store'
import {
  activeBookingsOn,
  capacityOf,
  connectingFlights,
  flightKey,
  legOfSegment,
  loadOf,
  segmentOfLeg,
} from './helpers'
import { SkedDateInput } from './sked-date-input'

export const MAX_LEGS = 6

type FlightLegsProps = {
  idPrefix: string
  legs: FlightLeg[]
  onChange: (legs: FlightLeg[]) => void
  /** New booking: leg 1 is the flight selected in the grid. */
  lockFirst?: boolean
}

/**
 * Flight Details: one row per sector with an "Add Flight" button.
 * Replaces the legacy fixed Flight 1 / Flight 2 + Second Flight grid.
 */
export function FlightLegs({
  idPrefix,
  legs,
  onChange,
  lockFirst,
}: FlightLegsProps) {
  /**
   * Updates a leg and keeps the chain connected: when a leg's destination
   * changes, the next leg's origin follows if it was empty or still pointed
   * at the old destination.
   */
  const setLeg = (i: number, patch: Partial<FlightLeg>) =>
    onChange(
      legs.map((l, j) => {
        if (j === i) return { ...l, ...patch }
        const prev = legs[i]
        if (
          j === i + 1 &&
          patch.to !== undefined &&
          (!l.from || l.from === prev.to)
        )
          return {
            ...l,
            from: patch.to,
            fltDate: l.fltDate || patch.fltDate || prev.fltDate,
          }
        return l
      })
    )

  const addLeg = () => {
    const prev = legs[legs.length - 1]
    onChange([
      ...legs,
      {
        fltNbr: '',
        fltDate: prev?.fltDate ?? '',
        from: prev?.to ?? '',
        to: '',
      },
    ])
  }

  const removeLeg = (i: number) => onChange(legs.filter((_, j) => j !== i))

  const route = [legs[0]?.from, ...legs.map((l) => l.to)]
    .filter(Boolean)
    .join(' → ')

  return (
    <div className='flex flex-col gap-2'>
      {/* column labels (desktop) */}
      <div className='hidden grid-cols-[1.5rem_8rem_9.5rem_5rem_5rem_minmax(0,1fr)_2.25rem] gap-2 px-1 text-xs text-muted-foreground md:grid'>
        <span />
        <span>Flight No</span>
        <span>Date</span>
        <span>From</span>
        <span>To</span>
        <span>{legs.length > 1 ? 'Connecting flight' : ''}</span>
        <span />
      </div>

      {legs.map((leg, i) => (
        <LegRow
          key={i}
          idPrefix={`${idPrefix}-leg${i + 1}`}
          index={i}
          leg={leg}
          prev={legs[i - 1]}
          locked={lockFirst && i === 0}
          onChange={(patch) => setLeg(i, patch)}
          onRemove={i > 0 ? () => removeLeg(i) : undefined}
        />
      ))}

      <div className='flex flex-wrap items-center justify-between gap-2 pt-1'>
        <Button
          type='button'
          variant='success'
          size='sm'
          onClick={addLeg}
          disabled={legs.length >= MAX_LEGS}
        >
          <Plus /> Add Flight
        </Button>
        {route && (
          <span className='text-xs text-muted-foreground'>
            Route: <b className='text-foreground'>{route}</b> · {legs.length}{' '}
            sector{legs.length > 1 ? 's' : ''}
          </span>
        )}
      </div>
    </div>
  )
}

function LegRow({
  idPrefix,
  index,
  leg,
  prev,
  locked,
  onChange,
  onRemove,
}: {
  idPrefix: string
  index: number
  leg: FlightLeg
  prev?: FlightLeg
  locked?: boolean
  onChange: (patch: Partial<FlightLeg>) => void
  onRemove?: () => void
}) {
  const bookings = useCommercialStore((s) => s.bookings)
  const segment = useMemo(() => segmentOfLeg(leg), [leg])
  const prevSegment = useMemo(() => (prev ? segmentOfLeg(prev) : null), [prev])
  const options = useMemo(
    () =>
      prevSegment
        ? connectingFlights(prevSegment).map((f) => {
            const load = loadOf(activeBookingsOn(bookings, f))
            return { f, load, cap: capacityOf(f) }
          })
        : [],
    [prevSegment, bookings]
  )
  const selectedOption = segment ? flightKey(segment) : ''

  return (
    <div className='grid grid-cols-2 items-start gap-2 rounded-md border p-2 md:grid-cols-[1.5rem_8rem_9.5rem_5rem_5rem_minmax(0,1fr)_2.25rem] md:border-0 md:p-0'>
      <span className='flex h-9 items-center text-sm font-semibold text-muted-foreground md:justify-center'>
        {index + 1}.
      </span>
      <Input
        id={`${idPrefix}-flt`}
        aria-label={`Leg ${index + 1} flight number`}
        placeholder='2Y 101'
        value={leg.fltNbr}
        readOnly={locked}
        maxLength={15}
        onChange={(e) => onChange({ fltNbr: e.target.value.toUpperCase() })}
      />
      <SkedDateInput
        id={`${idPrefix}-date`}
        value={leg.fltDate}
        disabled={locked}
        onChange={(fltDate) => onChange({ fltDate })}
      />
      <Input
        id={`${idPrefix}-from`}
        aria-label={`Leg ${index + 1} from`}
        placeholder='CGK'
        value={leg.from}
        readOnly={locked}
        maxLength={4}
        onChange={(e) => onChange({ from: e.target.value.toUpperCase() })}
      />
      <Input
        id={`${idPrefix}-to`}
        aria-label={`Leg ${index + 1} to`}
        placeholder='SUB'
        value={leg.to}
        readOnly={locked}
        maxLength={4}
        onChange={(e) => onChange({ to: e.target.value.toUpperCase() })}
      />

      <div className='col-span-2 flex min-w-0 flex-col gap-1 md:col-span-1'>
        {index > 0 && options.length > 0 && (
          <Select
            value={selectedOption}
            onValueChange={(key) => {
              const hit = options.find((o) => flightKey(o.f) === key)
              if (hit) onChange(legOfSegment(hit.f))
            }}
          >
            <SelectTrigger
              id={`${idPrefix}-connect`}
              className='w-full'
              aria-label={`Leg ${index + 1} connecting flight`}
            >
              <SelectValue
                placeholder={`Pick connecting flight from ${prevSegment?.stnEnd}`}
              />
            </SelectTrigger>
            <SelectContent>
              {options.map(({ f, load, cap }) => (
                <SelectItem key={flightKey(f)} value={flightKey(f)}>
                  <span className='font-medium'>{f.fltNbr}</span>
                  <span className='text-muted-foreground'>
                    {f.stnStart}→{f.stnEnd} · {f.startDate} {f.timeStart}
                  </span>
                  <span
                    className={cn(
                      'text-muted-foreground',
                      load.usedPag > cap.maxPag && 'text-red-600'
                    )}
                  >
                    PAG {load.usedPag.toFixed(1)}/{cap.maxPag}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      <div className='col-span-2 flex justify-end md:col-span-1'>
        {onRemove && (
          <Button
            type='button'
            size='icon'
            variant='ghost'
            className='text-destructive'
            aria-label={`Remove leg ${index + 1}`}
            onClick={onRemove}
          >
            <Trash2 />
          </Button>
        )}
      </div>
    </div>
  )
}
