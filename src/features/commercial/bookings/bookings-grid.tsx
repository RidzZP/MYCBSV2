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
import { formatAwb } from '../data/awb'
import { dimsVolumeWeight, fmt } from '../data/calc'
import {
  bookingStatuses,
  bookingTypes,
  cargoAttributes,
  groupCellStyle,
  priorities,
  TENTATIVE_COLOR,
} from '../data/constants'
import { staffById } from '../data/mock'
import { type Booking } from '../data/schema'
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
        <TableHeader className='bg-[#000084] [&_th]:font-bold [&_th]:text-white'>
          <TableRow className='hover:bg-transparent'>
            <TableHead className='w-20' />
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
          {bookings.map((b, i) => {
            const own = canModify(b)
            const agent = staffById(b.agentId)
            const tentative = b.statusId === 1
            const selected = b.id === selectedId
            return (
              <TableRow
                key={b.id}
                data-testid='booking-row'
                className={cn(
                  'align-top',
                  i % 2 ? 'bg-[#DCDCDC]/60' : 'bg-[#EEEEEE]/60',
                  'dark:bg-transparent',
                  selected && 'outline-2 -outline-offset-2 outline-[#008A8C]'
                )}
                style={tentative ? { color: TENTATIVE_COLOR } : undefined}
              >
                <TableCell>
                  <div className='grid grid-cols-2 gap-0.5'>
                    {own && (
                      <>
                        <Act label='Select' onClick={() => onSelect(b)}>
                          <Crosshair />
                        </Act>
                        <Act label='Edit' onClick={() => onEdit(b)}>
                          <Pencil />
                        </Act>
                        <Act
                          label='Delete'
                          className='text-red-600'
                          onClick={() => onDelete(b)}
                        >
                          <Trash2 />
                        </Act>
                      </>
                    )}
                    {b.statusId !== 3 && (
                      <Act
                        label='Confirm'
                        className='text-green-600'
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
                  <pre className='min-h-10 w-32 rounded-sm bg-[#CCCCCC] p-1 font-mono text-[11px] whitespace-pre-wrap text-[#666666]'>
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
                  <b>Flt 1:</b> {b.fltNbr1} {b.fltDate1}
                  <br />
                  <b>Flt 2:</b> {b.fltNbr2 || '-'} {b.fltDate2}
                </TableCell>
                <TableCell>
                  {b.startStn}
                  <br />
                  {b.viaStn || '-'}
                  <br />
                  {b.endStn}
                </TableCell>
                <TableCell className='min-w-44'>
                  {b.dims.length > 0 && (
                    <table className='mb-1 w-full border text-center text-[11px]'>
                      <thead className='bg-muted'>
                        <tr>
                          <th>Qty</th>
                          <th>L</th>
                          <th>W</th>
                          <th>H</th>
                        </tr>
                      </thead>
                      <tbody>
                        {b.dims.map((d) => (
                          <tr key={d.id}>
                            <td>{d.qty}</td>
                            <td>{d.l}</td>
                            <td>{d.w}</td>
                            <td>{d.h}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                  TTL W(kg): {fmt(b.weight)}
                  <br />
                  TTL Vol(cbm): {fmt(b.volume)}
                  <br />
                  TTL Vol Wgt: {fmt(dimsVolumeWeight(b.dims))}
                </TableCell>
                <TableCell
                  className='text-center font-semibold whitespace-nowrap'
                  style={groupCellStyle(b.bookingGroup)}
                >
                  #PAG : {b.estPag}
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
