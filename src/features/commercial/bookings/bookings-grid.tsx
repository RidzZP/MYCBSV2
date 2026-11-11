import { Check, Crosshair, Pencil, Trash2 } from 'lucide-react'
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
import { formatAwb } from '../data/awb'
import { dimsVolumeWeight, fmt } from '../data/calc'
import {
  bookingStatuses,
  bookingTypes,
  cargoAttributes,
  groupById,
  priorities,
  TENTATIVE_COLOR,
} from '../data/constants'
import { staffById } from '../data/mock'
import { type Booking, bookingLegs } from '../data/schema'
import { canModify } from './helpers'

type BookingsGridProps = {
  bookings: Booking[]
  selectedId: number | null
  onSelect: (b: Booking) => void
  onEdit: (b: Booking) => void
  onDelete: (b: Booking) => void
  onConfirm: (b: Booking) => void
}

const nameOf = <T extends { id: number; name: string }>(
  list: readonly T[],
  id: number
) => list.find((x) => x.id === id)?.name ?? String(id)

function Act({
  label,
  onClick,
  children,
  className,
}: {
  label: string
  onClick: () => void
  children: React.ReactNode
  className?: string
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          size='icon'
          variant='ghost'
          className={cn('size-7', className)}
          aria-label={label}
          onClick={onClick}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

/** gvBKBookings — bookings on the selected flight. */
export function BookingsGrid({
  bookings,
  selectedId,
  onSelect,
  onEdit,
  onDelete,
  onConfirm,
}: BookingsGridProps) {
  if (!bookings.length)
    return (
      <p className='py-6 text-center text-sm text-muted-foreground'>
        No bookings on this flight yet.
      </p>
    )

  return (
    <div className='overflow-x-auto rounded-md border'>
      <Table className='text-xs'>
        <TableHeader>
          <TableRow>
            <TableHead className='w-px text-center'>Action</TableHead>
            <TableHead>ID</TableHead>
            <TableHead>Agent</TableHead>
            <TableHead>AWB</TableHead>
            <TableHead>Cargo Details</TableHead>
            <TableHead>Cargo Desc</TableHead>
            <TableHead>Flight Details</TableHead>
            <TableHead>Stations</TableHead>
            <TableHead>Sizing</TableHead>
            <TableHead>Nbr PAG</TableHead>
            <TableHead>Cargo Attributes</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {bookings.map((b) => {
            const own = canModify(b)
            const agent = staffById(b.agentId)
            const tentative = b.statusId === 1
            const selected = b.id === selectedId
            return (
              <TableRow
                key={b.id}
                data-testid='booking-row'
                data-state={selected ? 'selected' : undefined}
                className='align-top'
                style={tentative ? { color: TENTATIVE_COLOR } : undefined}
              >
                <TableCell className='w-px border-e'>
                  <div className={rowActionsGrid}>
                    {own && (
                      <>
                        <Act
                          label='Select'
                          className='text-sky-600 dark:text-sky-400'
                          onClick={() => onSelect(b)}
                        >
                          <Crosshair />
                        </Act>
                        <Act
                          label='Edit'
                          className='text-orange-500'
                          onClick={() => onEdit(b)}
                        >
                          <Pencil />
                        </Act>
                        <Act
                          label='Delete'
                          className='text-destructive'
                          onClick={() => onDelete(b)}
                        >
                          <Trash2 />
                        </Act>
                      </>
                    )}
                    {b.statusId !== 3 && (
                      <Act
                        label='Confirm'
                        className='text-emerald-600 dark:text-emerald-400'
                        onClick={() => onConfirm(b)}
                      >
                        <Check />
                      </Act>
                    )}
                  </div>
                </TableCell>
                <TableCell>{b.id}</TableCell>
                <TableCell>
                  {b.agentId}
                  <br />
                  {agent?.loginId ?? '-'}
                </TableCell>
                <TableCell>
                  <pre className='min-h-10 w-32 rounded-sm bg-muted p-1 font-mono text-[11px] whitespace-pre-wrap text-muted-foreground'>
                    {b.awbNbrs.map(formatAwb).join('\n')}
                  </pre>
                </TableCell>
                <TableCell className='min-w-40'>
                  <b>Status:</b> {nameOf(bookingStatuses, b.statusId)}
                  <br />
                  <b>Cust:</b> {b.customerName}
                  <br />
                  <b>Item:</b> {b.itemDetails}
                </TableCell>
                <TableCell>
                  <b>Type:</b> {nameOf(bookingTypes, b.bookingTypeId)}
                  <br />
                  <b>Priority:</b> {nameOf(priorities, b.priorityId)}
                </TableCell>
                <TableCell className='whitespace-nowrap'>
                  {bookingLegs(b).map((l, n) => (
                    <div key={n}>
                      <b>Flt {n + 1}:</b> {l.fltNbr} {l.fltDate}
                    </div>
                  ))}
                </TableCell>
                <TableCell className='whitespace-nowrap'>
                  {[bookingLegs(b)[0]?.from, ...bookingLegs(b).map((l) => l.to)]
                    .filter(Boolean)
                    .join(' → ')}
                </TableCell>
                <TableCell className='min-w-44'>
                  {b.dims.length > 0 && (
                    <div className='mb-1 rounded-sm border'>
                      <Table className='text-center text-[11px] [&_td]:h-auto [&_td]:px-1 [&_td]:py-0.5 [&_th]:h-6 [&_th]:px-1 [&_th]:text-center'>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Qty</TableHead>
                            <TableHead>L</TableHead>
                            <TableHead>W</TableHead>
                            <TableHead>H</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {b.dims.map((d) => (
                            <TableRow key={d.id}>
                              <TableCell>{d.qty}</TableCell>
                              <TableCell>{d.l}</TableCell>
                              <TableCell>{d.w}</TableCell>
                              <TableCell>{d.h}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                  TTL W(kg): {fmt(b.weight)}
                  <br />
                  TTL Vol(cbm): {fmt(b.volume)}
                  <br />
                  TTL Vol Wgt: {fmt(dimsVolumeWeight(b.dims))}
                </TableCell>
                <TableCell className='text-center whitespace-nowrap'>
                  <span
                    className='inline-block rounded px-1.5 py-0.5 font-semibold'
                    style={{
                      backgroundColor: groupById(b.bookingGroup)?.color,
                      color: b.bookingGroup === 2 ? '#fff' : '#000',
                    }}
                    title={groupById(b.bookingGroup)?.name}
                  >
                    #PAG : {b.estPag}
                  </span>
                </TableCell>
                <TableCell>
                  <div className='grid grid-cols-3 gap-x-2 gap-y-0.5'>
                    {cargoAttributes.map((a) => (
                      <span
                        key={a.key}
                        className={cn(
                          'flex items-center gap-1',
                          !b.attributes[a.key] && 'opacity-40'
                        )}
                      >
                        <span
                          className={cn(
                            'inline-flex size-3 items-center justify-center rounded-[2px] border border-current',
                            b.attributes[a.key] && 'bg-current'
                          )}
                        >
                          {b.attributes[a.key] && (
                            <Check className='size-2.5 text-white' />
                          )}
                        </span>
                        {a.short}
                      </span>
                    ))}
                  </div>
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}
