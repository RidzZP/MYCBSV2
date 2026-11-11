import { useMemo, useState } from 'react'
import { format } from 'date-fns'
import { AlertTriangle, Plus, Search, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { useScrollAfterLoad } from '@/hooks/use-scroll-after-load'
import { useSimulatedLoading } from '@/hooks/use-simulated-loading'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { rowActionsGrid } from '@/components/row-actions'
import { parseSkedDate } from '@/features/flight-sked/data/flight-segments'
import { CommercialPage, TableSkeleton } from '../components/commercial-page'
import {
  awbCheckDigit,
  awbIssueLabel,
  formatAwb,
  normalizeAwb,
  validateAwb,
} from '../data/awb'
import { AWB_PREFIX, discrepancyCodes, fsuCodes } from '../data/constants'
import { currentUser, getFlightsByDate, nextHistoryId } from '../data/mock'
import { type AwbStatusEntry } from '../data/schema'
import { useCommercialStore } from '../data/store'

const DIS = 14

/**
 * Resolve the search box to one 11-digit AWB.
 * - serial with 7 digits  -> prefix + serial + computed check digit
 * - serial with 8 digits  -> prefix + serial (check digit as typed)
 * - a full 11-digit AWB pasted in the serial box overrides the prefix
 */
function resolveAwb(prefix: string, serial: string): string {
  const s = normalizeAwb(serial)
  if (/^\d{11}$/.test(s)) return s
  const p = normalizeAwb(prefix)
  if (!/^\d{3}$/.test(p)) return 'Prefix must be 3 digits (e.g. 585).'
  if (/^\d{7}$/.test(s)) return `${p}${s}${awbCheckDigit(Number(s))}`
  if (/^\d{8}$/.test(s)) return `${p}${s}`
  return 'Enter the 7-digit serial (or 8 digits incl. check digit).'
}

type NewStatus = {
  fsuId: string
  discrepancyCode: string
  fltNbr: string
  fltDateTime: string
  origin: string
  destination: string
  pcsWgt: string
}

const emptyStatus: NewStatus = {
  fsuId: '',
  discrepancyCode: '',
  fltNbr: '',
  fltDateTime: '',
  origin: '',
  destination: '',
  pcsWgt: '',
}

export function AwbStatus() {
  const [prefix, setPrefix] = useState(AWB_PREFIX)
  const [serial, setSerial] = useState('')
  const [searchError, setSearchError] = useState<string | null>(null)
  const [awb, setAwb] = useState<string | null>(null)

  const loading = useSimulatedLoading(awb ?? 'none')
  const { ref: resultRef, requestScroll } = useScrollAfterLoad(loading)

  const bookings = useCommercialStore((s) => s.bookings)
  const history = useCommercialStore((s) => s.awbHistory)
  const update = useCommercialStore((s) => s.update)
  const canWrite = !!currentUser.fCommercialRW

  const find = (e: React.FormEvent) => {
    e.preventDefault()
    const result = resolveAwb(prefix, serial)
    if (!/^\d{11}$/.test(result)) {
      setSearchError(result)
      return
    }
    setSearchError(null)
    setAwb(result)
    requestScroll()
  }

  // Grid A: bookings carrying this AWB whose flight is in the published sked
  const bookedRows = useMemo(() => {
    if (!awb) return []
    return bookings
      .filter(
        (b) => !b.deleted && b.awbNbrs.some((a) => normalizeAwb(a) === awb)
      )
      .flatMap((b) => {
        const seg = getFlightsByDate(parseSkedDate(b.fltDate1)).find(
          (s) => s.fltNbr === b.fltNbr1
        )
        if (!seg) return []
        return [
          {
            id: b.id,
            flight: b.fltNbr1,
            dateTime: `LTC: ${b.fltDate1}/${seg.timeStart}`,
            origin: b.startStn,
            destination: b.endStn,
            pcsWgt: `T${b.qty}K${b.weight}`,
          },
        ]
      })
  }, [awb, bookings])

  const statusRows = useMemo(
    () =>
      awb
        ? history
            .filter((h) => normalizeAwb(h.awb) === awb)
            .sort((a, b) => a.id - b.id)
        : [],
    [awb, history]
  )

  const [form, setForm] = useState<NewStatus>(emptyStatus)
  const [formError, setFormError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<AwbStatusEntry | null>(null)
  const setField = <K extends keyof NewStatus>(k: K, v: NewStatus[K]) =>
    setForm((f) => ({ ...f, [k]: v }))
  const isDis = Number(form.fsuId) === DIS

  const addStatus = () => {
    if (!awb) return
    if (!form.fsuId) return setFormError('Status is required.')
    if (isDis && !form.discrepancyCode)
      return setFormError('Discrepancy code is required for DIS.')
    if (!form.fltNbr.trim()) return setFormError('Flight is required.')
    const fsu = fsuCodes.find((c) => c.id === Number(form.fsuId))!
    setFormError(null)
    update((s) => ({
      awbHistory: [
        ...s.awbHistory,
        {
          id: nextHistoryId(),
          awb,
          fsuId: fsu.id,
          fsuCode: fsu.code,
          // legacy posted the hidden dropdown's first value for non-DIS rows
          discrepancyCode: isDis ? form.discrepancyCode : '',
          fltNbr: form.fltNbr.trim().toUpperCase(),
          fltDateTime: form.fltDateTime.trim(),
          origin: form.origin.trim().toUpperCase(),
          destination: form.destination.trim().toUpperCase(),
          pcsWgt: form.pcsWgt.trim(),
          description: 'Manually updated by staff',
          updatedOn: format(new Date(), 'dd-MMM-yy HH:mm:ss'),
          updatedBy: currentUser.name,
        },
      ],
    }))
    setForm(emptyStatus)
    toast.success(`${fsu.code} added to ${formatAwb(awb)}.`)
  }

  const confirmDelete = () => {
    if (!deleting) return
    update((s) => ({
      awbHistory: s.awbHistory.filter((h) => h.id !== deleting.id),
    }))
    toast.success(`${deleting.fsuCode} removed.`)
    setDeleting(null)
  }

  const awbIssue = awb ? validateAwb(awb) : null

  return (
    <CommercialPage
      title='Update AWB Flt Status'
      description='Find and update AWB status for public viewing.'
    >
      <div className='grid items-start gap-4 lg:grid-cols-[1fr_minmax(260px,320px)]'>
        <div className='flex min-w-0 flex-col gap-4'>
          <Card className='gap-3 py-4'>
            <CardHeader className='px-4'>
              <CardTitle className='text-sm'>
                Enter AWB Number (eg. 585-1234567)
              </CardTitle>
            </CardHeader>
            <CardContent className='px-4'>
              <form onSubmit={find} className='flex flex-wrap items-end gap-2'>
                <div className='grid gap-1.5'>
                  <Label htmlFor='awb-prefix' className='text-xs'>
                    Prefix
                  </Label>
                  <Input
                    id='awb-prefix'
                    value={prefix}
                    maxLength={3}
                    inputMode='numeric'
                    className='w-20 font-mono'
                    onChange={(e) => setPrefix(e.target.value)}
                  />
                </div>
                <span className='pb-2'>-</span>
                <div className='grid gap-1.5'>
                  <Label htmlFor='awb-serial' className='text-xs'>
                    Serial
                  </Label>
                  <Input
                    id='awb-serial'
                    value={serial}
                    maxLength={14}
                    inputMode='numeric'
                    placeholder='1234567'
                    className='w-44 font-mono'
                    onChange={(e) => setSerial(e.target.value)}
                  />
                </div>
                <Button type='submit'>
                  <Search /> Find Now
                </Button>
              </form>
              {searchError && (
                <p className='mt-2 text-sm text-destructive'>{searchError}</p>
              )}
            </CardContent>
          </Card>

          <div ref={resultRef} className='flex scroll-mt-20 flex-col gap-4'>
            {awb &&
              (loading ? (
                <>
                  <TableSkeleton rows={2} withToolbar={false} />
                  <TableSkeleton rows={4} withToolbar={false} />
                </>
              ) : (
                <>
                  <Card className='gap-3 py-4'>
                    <CardHeader className='px-4'>
                      <CardTitle className='flex flex-wrap items-center gap-2'>
                        AWB{' '}
                        <span className='font-mono' data-testid='awb-result'>
                          {formatAwb(awb)}
                        </span>
                        {awbIssue && (
                          <Badge
                            variant='outline'
                            className='border-amber-500 text-amber-600'
                          >
                            <AlertTriangle /> {awbIssueLabel[awbIssue]}
                          </Badge>
                        )}
                      </CardTitle>
                      <CardDescription>
                        Booking (BKD) — from bookings on published flights.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className='px-4'>
                      <HistoryTable
                        testId='bkd-table'
                        empty='No booking on a published flight for this AWB.'
                        rows={bookedRows.map((r) => ({
                          key: `bkd-${r.id}`,
                          status: 'BKD',
                          discrepancy: '',
                          ...r,
                        }))}
                      />
                    </CardContent>
                  </Card>

                  <Card className='gap-3 py-4'>
                    <CardHeader className='px-4'>
                      <CardTitle>Status History</CardTitle>
                      <CardDescription>
                        FSU messages and manual updates.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className='flex flex-col gap-4 px-4'>
                      <HistoryTable
                        testId='status-table'
                        empty='No status recorded for this AWB yet.'
                        rows={statusRows.map((h) => ({
                          key: `h-${h.id}`,
                          status: h.fsuCode,
                          discrepancy: h.discrepancyCode,
                          flight: h.fltNbr,
                          dateTime: h.fltDateTime,
                          origin: h.origin,
                          destination: h.destination,
                          pcsWgt: h.pcsWgt,
                          note: `${h.description} · ${h.updatedBy} · ${h.updatedOn}`,
                          onDelete: canWrite ? () => setDeleting(h) : undefined,
                        }))}
                      />

                      {canWrite && (
                        <div className='rounded-md border p-3'>
                          <p className='mb-3 text-sm font-semibold'>
                            Add Status
                          </p>
                          <div className='grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7'>
                            <div className='grid gap-1.5'>
                              <Label className='text-xs'>
                                Status{' '}
                                <span className='text-destructive'>*</span>
                              </Label>
                              <Select
                                value={form.fsuId}
                                onValueChange={(v) =>
                                  setForm((f) => ({
                                    ...f,
                                    fsuId: v,
                                    discrepancyCode:
                                      Number(v) === DIS
                                        ? f.discrepancyCode
                                        : '',
                                  }))
                                }
                              >
                                <SelectTrigger
                                  className='w-full'
                                  aria-label='Status'
                                >
                                  <SelectValue placeholder='Select' />
                                </SelectTrigger>
                                <SelectContent>
                                  {fsuCodes.map((c) => (
                                    <SelectItem key={c.id} value={String(c.id)}>
                                      {c.code} — {c.name}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                            {isDis && (
                              <div className='grid gap-1.5'>
                                <Label className='text-xs'>
                                  Discrepancy{' '}
                                  <span className='text-destructive'>*</span>
                                </Label>
                                <Select
                                  value={form.discrepancyCode}
                                  onValueChange={(v) =>
                                    setField('discrepancyCode', v)
                                  }
                                >
                                  <SelectTrigger
                                    className='w-full'
                                    aria-label='Discrepancy'
                                  >
                                    <SelectValue placeholder='Select' />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {discrepancyCodes.map((c) => (
                                      <SelectItem key={c.code} value={c.code}>
                                        {c.code} — {c.name}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </div>
                            )}
                            {(
                              [
                                ['fltNbr', 'Flight *', '2Y 101'],
                                ['fltDateTime', 'Date/Time', '10-Nov-26 08:30'],
                                ['origin', 'Origin', 'CGK'],
                                ['destination', 'Destination', 'SUB'],
                                ['pcsWgt', 'Pcs/Wgt', 'T5K120'],
                              ] as const
                            ).map(([key, label, ph]) => (
                              <div key={key} className='grid gap-1.5'>
                                <Label
                                  htmlFor={`st-${key}`}
                                  className='text-xs'
                                >
                                  {label}
                                </Label>
                                <Input
                                  id={`st-${key}`}
                                  placeholder={ph}
                                  value={form[key]}
                                  maxLength={
                                    key === 'origin' || key === 'destination'
                                      ? 4
                                      : 30
                                  }
                                  onChange={(e) =>
                                    setField(key, e.target.value)
                                  }
                                />
                              </div>
                            ))}
                          </div>
                          <div className='mt-3 flex items-center gap-3'>
                            <Button
                              variant='success'
                              size='sm'
                              onClick={addStatus}
                            >
                              <Plus /> Insert
                            </Button>
                            {formError && (
                              <span className='text-sm text-destructive'>
                                {formError}
                              </span>
                            )}
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </>
              ))}
          </div>
        </div>

        <StatusLegend />
      </div>

      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title='Delete status?'
        desc={
          <>
            Remove <b>{deleting?.fsuCode}</b>
            {deleting?.fltNbr ? ` (${deleting.fltNbr})` : ''} from AWB{' '}
            <b>{awb ? formatAwb(awb) : ''}</b>?
          </>
        }
        confirmText='Delete'
        destructive
        handleConfirm={confirmDelete}
      />
    </CommercialPage>
  )
}

type HistoryRow = {
  key: string
  status: string
  discrepancy: string
  flight: string
  dateTime: string
  origin: string
  destination: string
  pcsWgt: string
  note?: string
  onDelete?: () => void
}

function HistoryTable({
  rows,
  empty,
  testId,
}: {
  rows: HistoryRow[]
  empty: string
  testId: string
}) {
  const withActions = rows.some((r) => r.onDelete)
  return (
    <div className='overflow-auto rounded-md border'>
      <Table data-testid={testId}>
        <TableHeader>
          <TableRow>
            {withActions && (
              <TableHead className='w-px text-center'>Action</TableHead>
            )}
            <TableHead>Status</TableHead>
            <TableHead>Discrepancy</TableHead>
            <TableHead>Flight</TableHead>
            <TableHead>Date/Time</TableHead>
            <TableHead>Origin</TableHead>
            <TableHead>Destination</TableHead>
            <TableHead>Main Pcs/Wgt</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 && (
            <TableRow>
              <TableCell
                colSpan={8}
                className='h-16 text-center text-muted-foreground'
              >
                {empty}
              </TableCell>
            </TableRow>
          )}
          {rows.map((r) => (
            <TableRow key={r.key} title={r.note}>
              {withActions && (
                <TableCell className='w-px border-e'>
                  <div className={rowActionsGrid}>
                    {r.onDelete && (
                      <Button
                        size='icon'
                        variant='ghost'
                        className='size-7 text-destructive'
                        aria-label='Delete status'
                        onClick={r.onDelete}
                      >
                        <Trash2 />
                      </Button>
                    )}
                  </div>
                </TableCell>
              )}
              <TableCell>
                <Badge variant='secondary' className='font-mono'>
                  {r.status}
                </Badge>
              </TableCell>
              <TableCell className='font-mono'>{r.discrepancy}</TableCell>
              <TableCell>{r.flight}</TableCell>
              <TableCell className='whitespace-nowrap'>{r.dateTime}</TableCell>
              <TableCell>{r.origin}</TableCell>
              <TableCell>{r.destination}</TableCell>
              <TableCell className='font-mono'>{r.pcsWgt}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

function StatusLegend() {
  return (
    <Card className='gap-3 py-4 lg:sticky lg:top-20'>
      <CardHeader className='px-4'>
        <CardTitle className='text-sm'>Legend</CardTitle>
      </CardHeader>
      <CardContent className='grid gap-3 px-4 text-xs'>
        <div className='grid grid-cols-[3rem_1fr] gap-x-2 gap-y-1'>
          <span className='font-mono font-semibold'>BKD</span>
          <span>Booked</span>
          {fsuCodes.map((c) => (
            <FragmentRow key={c.code} code={c.code} name={c.name} />
          ))}
        </div>
        <div>
          <p className='mb-1 font-semibold text-muted-foreground'>
            Discrepancy codes (DIS)
          </p>
          <div className='grid grid-cols-[3rem_1fr] gap-x-2 gap-y-1'>
            {discrepancyCodes.map((c) => (
              <FragmentRow key={c.code} code={c.code} name={c.name} />
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function FragmentRow({ code, name }: { code: string; name: string }) {
  return (
    <>
      <span className='font-mono font-semibold'>{code}</span>
      <span>{name}</span>
    </>
  )
}
