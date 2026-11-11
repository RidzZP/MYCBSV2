import { format, parseISO } from 'date-fns'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Pill } from '../components/shared'
import {
  flightTitle,
  longDay,
  pickupLabel,
  shortDateTime,
  sortCrews,
  timePart,
} from '../data/logic'
import { useDispatcherStore } from '../data/store'
import { crewKeyOf, itemTypeLabel, type Schedule } from '../data/types'
import { StatusPill } from './status'

/** Read-only detail: flights, crew per flight and who picks each crew up. */
export function ScheduleViewDialog({
  schedule: s,
  onClose,
}: {
  schedule: Schedule
  onClose: () => void
}) {
  const { schedules, drivers, units } = useDispatcherStore()
  const revisions = schedules
    .filter((x) => x.sourceKey === s.sourceKey)
    .sort((a, b) => b.revisionNumber - a.revisionNumber)
  const active = s.pickups.filter((p) => p.status !== 'CANCELLED')

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className='max-h-[92vh] overflow-y-auto sm:max-w-5xl'>
        <DialogHeader>
          <DialogTitle className='flex flex-wrap items-center gap-2'>
            Schedule Detail · {longDay(s.scheduleDate)} · Rev.{' '}
            {s.revisionNumber}
            <StatusPill status={s.status} />
          </DialogTitle>
          <DialogDescription>
            Created {shortDateTime(s.createdAt)} by {s.createdBy}
            {s.updatedAt
              ? ` · Updated ${shortDateTime(s.updatedAt)} by ${s.updatedBy}`
              : ''}
          </DialogDescription>
        </DialogHeader>

        <div className='grid gap-4'>
          {s.flights.map((f) => {
            const crews = sortCrews(
              s.crews.filter((c) => c.flightKey === f.key)
            )
            return (
              <div key={f.key} className='rounded-md border'>
                <div className='flex flex-wrap items-center gap-2 border-b bg-muted/40 px-3 py-2 text-sm'>
                  <Pill tone='info'>{itemTypeLabel[f.flightType]}</Pill>
                  <span className='font-semibold'>{flightTitle(f)}</span>
                  <span className='text-muted-foreground'>
                    {format(parseISO(f.departureAt), 'EEE dd MMM')}{' '}
                    {timePart(f.departureAt)}
                    {f.arrivalAt ? `–${timePart(f.arrivalAt)}` : ''}
                    {f.aircraftReg ? ` · ${f.aircraftReg}` : ''}
                    {f.airline && f.flightType === 'COMMERCIAL'
                      ? ` · ${f.airline}`
                      : ''}
                  </span>
                </div>
                <Table className='text-sm'>
                  <TableHeader>
                    <TableRow>
                      <TableHead className='w-20'>Pos.</TableHead>
                      <TableHead>Crew</TableHead>
                      <TableHead>WhatsApp</TableHead>
                      <TableHead>Driver / Pickup</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {crews.map((c) => {
                      const p = active.find((x) =>
                        x.crewKeys.includes(crewKeyOf(c))
                      )
                      return (
                        <TableRow key={crewKeyOf(c)}>
                          <TableCell className='font-semibold'>
                            {c.position}
                          </TableCell>
                          <TableCell>
                            {c.salutation ? `${c.salutation} ` : ''}
                            {c.name}
                            {c.isExtra && (
                              <Pill tone='warning' className='ms-1'>
                                EXTRA
                              </Pill>
                            )}
                          </TableCell>
                          <TableCell>{c.whatsApp || '-'}</TableCell>
                          <TableCell>
                            {p ? (
                              `${pickupLabel(p, drivers, units)} · ${timePart(p.pickupAt)}–${timePart(p.finishAt)}`
                            ) : (
                              <span className='text-destructive'>
                                Not assigned
                              </span>
                            )}
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>
            )
          })}

          <div className='grid gap-4 md:grid-cols-2'>
            <div>
              <h4 className='mb-2 text-sm font-semibold'>Revisions</h4>
              <ul className='grid gap-1 text-sm'>
                {revisions.map((r) => (
                  <li key={r.id} className='flex flex-wrap items-center gap-2'>
                    <b>Rev. {r.revisionNumber}</b>
                    <StatusPill status={r.deleted ? 'DELETED' : r.status} />
                    <span className='text-muted-foreground'>
                      {shortDateTime(r.createdAt)} by {r.createdBy}
                      {r.deleted
                        ? ` · deleted ${shortDateTime(r.deletedAt)} by ${r.deletedBy}`
                        : ''}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className='mb-2 text-sm font-semibold'>History</h4>
              <ul className='grid gap-1 text-sm'>
                {s.history.map((h, i) => (
                  <li key={i}>
                    <span className='text-muted-foreground'>
                      {shortDateTime(h.at)}
                    </span>{' '}
                    · {h.summary} ·{' '}
                    <span className='text-muted-foreground'>{h.by}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant='outline' onClick={onClose}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
