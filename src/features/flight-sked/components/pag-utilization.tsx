import { cn } from '@/lib/utils'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { bookingCustomers, DEFAULT_MAX_PAG } from '../data/constants'
import { type BookingSummary, type PagUsage } from '../data/schema'

type PagUtilizationProps = {
  pag: PagUsage
  maxPAG: number
  /** Day Sked (PAG) shows the Normal / Interline booking summary. */
  bookings?: BookingSummary
}

const kg = (n: number) =>
  n.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })

/**
 * Port of `PAGLiteralDraw` (Helpers/GlobalVariables.vb).
 * - each customer with < 1 PAG is drawn as a thin bar
 * - otherwise it is rounded half-up into full boxes
 * - remaining positions up to MaxPAG (default 8) are empty red boxes
 */
export function PagUtilization({ pag, maxPAG, bookings }: PagUtilizationProps) {
  const max = maxPAG || DEFAULT_MAX_PAG
  const items: {
    key: string
    color: string
    name: string
    partial: boolean
  }[] = []

  for (const c of bookingCustomers) {
    const value = pag[c.code]
    if (!value) continue
    if (value < 1) {
      items.push({
        key: `${c.code}-p`,
        color: c.color,
        name: `${c.name} · ${value} PAG`,
        partial: true,
      })
      continue
    }
    const boxes = Math.trunc(value + 0.5)
    for (let i = 0; i < boxes; i++) {
      items.push({
        key: `${c.code}-${i}`,
        color: c.color,
        name: `${c.name} · ${value} PAG`,
        partial: false,
      })
    }
  }
  const empty = Math.max(0, max - items.length)

  return (
    <div className='flex flex-col items-start gap-1 py-1 text-start'>
      <div className='flex flex-wrap items-end gap-0.5'>
        {items.map((item) => (
          <Tooltip key={item.key}>
            <TooltipTrigger asChild>
              <span
                className={cn(
                  'inline-block rounded-[2px]',
                  item.partial ? 'h-1 w-5' : 'size-3.5'
                )}
                style={{ backgroundColor: item.color }}
              />
            </TooltipTrigger>
            <TooltipContent>{item.name}</TooltipContent>
          </Tooltip>
        ))}
        {Array.from({ length: empty }, (_, i) => (
          <span
            key={`empty-${i}`}
            className='inline-block size-3.5 rounded-[2px] border border-red-600 bg-white'
          />
        ))}
      </div>
      {bookings && (
        <div className='text-[11px] leading-tight'>
          <b>Normal</b>
          <br />
          Wgt {kg(bookings.normalWeight)}kg
          <br />
          Bkgs {bookings.normalBookings}
          <br />
          <b>Interline</b>
          <br />
          Wgt {kg(bookings.interlineWeight)}kg
          <br />
          Bkgs {bookings.interlineBookings}
        </div>
      )}
    </div>
  )
}
