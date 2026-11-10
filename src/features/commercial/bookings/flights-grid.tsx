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
    <div className='overflow-x-auto rounded-md border'>
      <Table className='text-xs'>
        <TableHeader className='bg-[#000084] [&_th]:font-bold [&_th]:text-white'>
          <TableRow className='hover:bg-transparent'>
            <TableHead className='w-10' />
            <TableHead>Tail</TableHead>
            <TableHead>Flight</TableHead>
            <TableHead>Route</TableHead>
            <TableHead>Time</TableHead>
            <TableHead className='text-center'>
              Confirmed /<br />
              Bookings
            </TableHead>
            <TableHead>PAG</TableHead>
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
          {rows.map(({ f, load, cap, allotment }, i) => {
            const selected = flightKey(f) === selectedKey
            return (
              <TableRow
                key={flightKey(f)}
                data-testid='flight-row'
                className={cn(
                  i % 2 ? 'bg-[#DCDCDC]/60' : 'bg-[#EEEEEE]/60',
                  'dark:bg-transparent',
                  selected &&
                    'bg-[#008A8C] font-bold text-white hover:bg-[#008A8C] dark:bg-[#008A8C]'
                )}
              >
                <TableCell>
                  <Button
                    size='icon'
                    variant={selected ? 'secondary' : 'outline'}
                    className='size-7'
                    aria-label={`Select ${f.fltNbr}`}
                    disabled={locked && !selected}
                    onClick={() => onSelect(f)}
                  >
                    <MousePointerClick className='size-4' />
                  </Button>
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
                    load.confirmed < load.total && OVER,
                    selected && 'text-white'
                  )}
                >
                  {load.confirmed} / {load.total}
                </TableCell>
                <TableCell className='min-w-48'>
                  <div className='flex flex-col gap-1 rounded-sm bg-white p-1 text-black'>
                    <AllotmentIcons allotment={allotment} maxPag={cap.maxPag} />
                    <PagUtilization
                      pag={load.pag}
                      maxPAG={cap.maxPag}
                      bookings={{
                        normalWeight: load.normalWeight,
                        normalBookings: load.normalBookings,
                        interlineWeight: load.interlineWeight,
                        interlineBookings: load.interlineBookings,
                      }}
                    />
                  </div>
                </TableCell>
                <TableCell
                  className={cn(
                    'text-center',
                    load.usedPag > cap.maxPag && OVER,
                    selected && 'text-white'
                  )}
                >
                  {load.usedPag.toFixed(1)} / {cap.maxPag}
                </TableCell>
                <TableCell
                  className={cn(
                    'text-center',
                    load.usedWeight > cap.maxWeight && OVER,
                    selected && 'text-white'
                  )}
                >
                  {kgToTonnes(load.usedWeight)} / {kgToTonnes(cap.maxWeight)}
                </TableCell>
                <TableCell
                  className={cn(
                    'text-center',
                    load.usedVolume > cap.maxVolume && OVER,
                    selected && 'text-white'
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

/** Airline legend under the flights grid. */
export function AirlineLegend() {
  return (
    <div className='flex flex-wrap items-center gap-x-4 gap-y-1 text-xs'>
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
