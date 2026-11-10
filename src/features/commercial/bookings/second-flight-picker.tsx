import { useMemo } from 'react'
import { MousePointerClick, X } from 'lucide-react'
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
import { type FlightSegment } from '@/features/flight-sked/data/schema'
import { useCommercialStore } from '../data/store'
import {
  activeBookingsOn,
  capacityOf,
  connectingFlights,
  flightKey,
  kgToTonnes,
  loadOf,
} from './helpers'

type SecondFlightPickerProps = {
  first: FlightSegment
  fltNbr2: string
  fltDate2: string
  onPick: (flight: FlightSegment | null) => void
}

/** gvBKSecondFlt — onward flights from flight-1's destination (≤ 2 days). */
export function SecondFlightPicker({
  first,
  fltNbr2,
  fltDate2,
  onPick,
}: SecondFlightPickerProps) {
  const bookings = useCommercialStore((s) => s.bookings)
  const flights = useMemo(() => connectingFlights(first), [first])

  return (
    <div className='flex flex-col gap-2'>
      <div className='flex flex-wrap items-center gap-2 text-sm'>
        <span className='text-muted-foreground'>
          Connecting flights from <b>{first.stnEnd}</b> within 2 days of
          arrival
        </span>
        {fltNbr2 && (
          <Button
            type='button'
            size='sm'
            variant='outline'
            onClick={() => onPick(null)}
          >
            <X /> Remove 2nd Flt
          </Button>
        )}
      </div>
      {flights.length === 0 ? (
        <p className='text-xs text-muted-foreground'>
          No connecting flights.
        </p>
      ) : (
        <div className='max-h-64 overflow-auto rounded-md border'>
          <Table className='text-xs'>
            <TableHeader className='sticky top-0 bg-[#000084] [&_th]:font-bold [&_th]:text-white'>
              <TableRow className='hover:bg-transparent'>
                <TableHead className='w-10' />
                <TableHead>Connecting Flt</TableHead>
                <TableHead>Destination</TableHead>
                <TableHead>Flt Date</TableHead>
                <TableHead>Time Start</TableHead>
                <TableHead>Time End</TableHead>
                <TableHead>PAG</TableHead>
                <TableHead>Used / Max PAG</TableHead>
                <TableHead>Used Wgt (t)</TableHead>
                <TableHead>Used Vol</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {flights.map((f) => {
                const load = loadOf(activeBookingsOn(bookings, f))
                const { maxPag } = capacityOf(f)
                const used = Math.min(maxPag, Math.round(load.usedPag))
                const selected =
                  f.fltNbr === fltNbr2 && f.startDate === fltDate2
                return (
                  <TableRow
                    key={flightKey(f)}
                    className={cn(
                      selected &&
                        'bg-[#008A8C] font-bold text-white hover:bg-[#008A8C]'
                    )}
                  >
                    <TableCell>
                      <Button
                        type='button'
                        size='icon'
                        variant='outline'
                        className='size-7'
                        aria-label={`Select connecting ${f.fltNbr}`}
                        onClick={() => onPick(f)}
                      >
                        <MousePointerClick className='size-4' />
                      </Button>
                    </TableCell>
                    <TableCell className='whitespace-nowrap'>{f.fltNbr}</TableCell>
                    <TableCell>{f.stnEnd}</TableCell>
                    <TableCell>{f.startDate}</TableCell>
                    <TableCell>{f.timeStart}</TableCell>
                    <TableCell>{f.timeEnd}</TableCell>
                    <TableCell>
                      <div className='flex flex-wrap gap-0.5'>
                        {Array.from({ length: maxPag }, (_, i) => (
                          <span
                            key={i}
                            className={cn(
                              'inline-block size-3 rounded-[2px] border',
                              i < used
                                ? 'border-green-700 bg-green-500'
                                : 'border-red-600 bg-white'
                            )}
                          />
                        ))}
                      </div>
                    </TableCell>
                    <TableCell
                      className={cn(
                        load.usedPag > maxPag && 'font-semibold text-red-600'
                      )}
                    >
                      {load.usedPag.toFixed(1)} / {maxPag}
                    </TableCell>
                    <TableCell>{kgToTonnes(load.usedWeight)}</TableCell>
                    <TableCell>{load.usedVolume.toFixed(1)}</TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}
