import { useMemo } from 'react'
import { MousePointerClick } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { rowActionsGrid } from '@/components/row-actions'
import { PagUtilization } from '@/features/flight-sked/components/pag-utilization'
import { type FlightSegment } from '@/features/flight-sked/data/schema'
import { bookingGroups } from '../data/constants'
import { type Allotment } from '../data/schema'
import { useCommercialStore } from '../data/store'
import {
  activeBookingsOn,
  capacityOf,
  findAllotment,
  flightKey,
  kgToTonnes,
  loadOf,
} from './helpers'

const OVER = 'font-semibold text-red-600'

const fmtKg = (kg: number) => `${Math.round(kg).toLocaleString('en-US')} kg`

/** Top row: allotted PAG per airline as circles, padded with empty circles. */
export function AllotmentIcons({
  allotment,
  maxPag,
}: {
  allotment?: Allotment
  maxPag: number
}) {
  const items = bookingGroups.flatMap((g) =>
    Array.from({ length: allotment?.qty[g.code] ?? 0 }, (_, i) => ({
      key: `${g.code}-${i}`,
      color: g.color,
      name: `${g.name} allotment · ${allotment?.qty[g.code]} PAG`,
    }))
  )
  const empty = Math.max(0, maxPag - items.length)
  return (
    <div className='flex flex-wrap gap-0.5'>
      {items.map((it) => (
        <Tooltip key={it.key}>
          <TooltipTrigger asChild>
            <span
              className='inline-block size-3.5 rounded-full border border-black/20'
              style={{ backgroundColor: it.color }}
            />
          </TooltipTrigger>
          <TooltipContent>{it.name}</TooltipContent>
        </Tooltip>
      ))}
      {Array.from({ length: empty }, (_, i) => (
        <span
          key={`e-${i}`}
          className='inline-block size-3.5 rounded-full border border-neutral-400 bg-white'
        />
      ))}
    </div>
  )
}

type FlightsGridProps = {
  flights: FlightSegment[]
  selectedKey: string | null
  locked: boolean
  onSelect: (flight: FlightSegment) => void
}

/** gvBKFlts — LIVE flights of the selected date with their loads. */
export function FlightsGrid({
  flights,
  selectedKey,
  locked,
  onSelect,
}: FlightsGridProps) {
  const bookings = useCommercialStore((s) => s.bookings)
  const allotments = useCommercialStore((s) => s.allotments)

  const rows = useMemo(
    () =>
      flights.map((f) => ({
        f,
        load: loadOf(activeBookingsOn(bookings, f)),
        cap: capacityOf(f),
        allotment: findAllotment(allotments, f),
      })),
    [flights, bookings, allotments]
  )

  if (!rows.length)
    return (
      <p className='py-6 text-center text-sm text-muted-foreground'>
        No published flights on this date.
      </p>
    )

  return (
    // fixed-height scroll area with a sticky header keeps the page short
    <div className='max-h-[34rem] overflow-auto rounded-md border [&_[data-slot=table-container]]:overflow-visible'>
      <Table className='text-xs'>
        <TableHeader className='sticky top-0 z-10'>
          <TableRow>
            <TableHead className='w-px text-center'>Action</TableHead>
            <TableHead>Tail</TableHead>
            <TableHead>Flight</TableHead>
            <TableHead>Route</TableHead>
            <TableHead>Time</TableHead>
            <TableHead className='text-center'>
              Confirmed /<br />
              Bookings
            </TableHead>
            <TableHead>PAG</TableHead>
            <TableHead>Normal / Interline</TableHead>
            <TableHead className='text-center'>
              PAG Allocation
              <br />
              Used / Max
            </TableHead>
            <TableHead className='text-center'>
              Weight Allocation (t)
              <br />
              Used / Max
            </TableHead>
            <TableHead className='text-center'>
              Volume Allocation (cbm)
              <br />
              Used / Max
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map(({ f, load, cap, allotment }) => {
            const selected = flightKey(f) === selectedKey
            return (
              <TableRow
                key={flightKey(f)}
                data-testid='flight-row'
                data-state={selected ? 'selected' : undefined}
                className={cn(selected && 'font-semibold')}
              >
                <TableCell className='w-px border-e'>
                  <div className={rowActionsGrid}>
                    <Button
                      size='icon'
                      variant={selected ? 'default' : 'outline'}
                      className='size-7'
                      aria-label={`Select ${f.fltNbr}`}
                      disabled={locked && !selected}
                      onClick={() => onSelect(f)}
                    >
                      <MousePointerClick className='size-4' />
                    </Button>
                  </div>
                </TableCell>
                <TableCell className='font-medium'>{f.tailNbr}</TableCell>
                <TableCell className='font-semibold whitespace-nowrap'>
                  {f.fltNbr}
                </TableCell>
                <TableCell>
                  {f.stnStart}
                  <br />
                  {f.stnEnd}
                </TableCell>
                <TableCell>
                  {f.timeStart}
                  <br />
                  {f.timeEnd}
                </TableCell>
                <TableCell
                  className={cn(
                    'text-center',
                    load.confirmed < load.total && OVER
                  )}
                >
                  {load.confirmed} / {load.total}
                </TableCell>
                <TableCell className='min-w-48'>
                  <div className='flex w-fit flex-col gap-1 rounded-sm bg-white p-1 text-black'>
                    <AllotmentIcons allotment={allotment} maxPag={cap.maxPag} />
                    <PagUtilization pag={load.pag} maxPAG={cap.maxPag} />
                  </div>
                </TableCell>
                <TableCell className='text-[11px] leading-tight whitespace-nowrap'>
                  <div>
                    <span className='text-muted-foreground'>Normal</span>{' '}
                    {fmtKg(load.normalWeight)} · {load.normalBookings} bkg
                  </div>
                  <div>
                    <span className='text-muted-foreground'>Interline</span>{' '}
                    {fmtKg(load.interlineWeight)} · {load.interlineBookings} bkg
                  </div>
                </TableCell>
                <TableCell
                  className={cn(
                    'text-center',
                    load.usedPag > cap.maxPag && OVER
                  )}
                >
                  {load.usedPag.toFixed(1)} / {cap.maxPag}
                </TableCell>
                <TableCell
                  className={cn(
                    'text-center',
                    load.usedWeight > cap.maxWeight && OVER
                  )}
                >
                  {kgToTonnes(load.usedWeight)} / {kgToTonnes(cap.maxWeight)}
                </TableCell>
                <TableCell
                  className={cn(
                    'text-center',
                    load.usedVolume > cap.maxVolume && OVER
                  )}
                >
                  {load.usedVolume.toFixed(1)} / {cap.maxVolume}
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}

/** Airline / PAG legend. */
export function AirlineLegend({ vertical }: { vertical?: boolean }) {
  return (
    <div
      className={cn(
        'flex gap-x-4 gap-y-1.5 text-xs',
        vertical ? 'flex-col' : 'flex-wrap items-center'
      )}
    >
      {bookingGroups.map((g) => (
        <span key={g.id} className='flex items-center gap-1.5'>
          <span
            className='inline-block size-3.5 rounded-[2px] border border-black/20'
            style={{ backgroundColor: g.color }}
          />
          {g.name}
        </span>
      ))}
      <span className='flex items-center gap-1.5 text-muted-foreground'>
        <span className='inline-block size-3.5 rounded-full border border-neutral-400 bg-white' />
        Allotment (top row)
      </span>
      <span className='flex items-center gap-1.5 text-muted-foreground'>
        <span className='inline-block size-3.5 rounded-[2px] border border-red-600 bg-white' />
        Free PAG (booked row)
      </span>
    </div>
  )
}
