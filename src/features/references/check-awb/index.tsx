import { useMemo, useState } from 'react'
import { Building2, Search } from 'lucide-react'
import { useScrollAfterLoad } from '@/hooks/use-scroll-after-load'
import { useSimulatedLoading } from '@/hooks/use-simulated-loading'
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  CommercialPage,
  TableSkeleton,
} from '@/features/commercial/components/commercial-page'
import {
  awbCheckDigit,
  formatAwb,
  normalizeAwb,
} from '@/features/commercial/data/awb'
import { AWB_PREFIX } from '@/features/commercial/data/constants'
import { getFlightsByDate } from '@/features/commercial/data/mock'
import { useCommercialStore } from '@/features/commercial/data/store'
import { parseSkedDate } from '@/features/flight-sked/data/flight-segments'

/** Legend exactly as published on PrivateCheckAWB.aspx. */
const legend: [string, string][] = [
  ['BKD', 'Confirmed Booked on a specific flight'],
  ['RCS', 'Received from shipper or agent'],
  ['FFM', 'Manifested on a specific flight'],
  ['MAN', 'Manifested on a specific flight'],
  ['DEP', 'Departed on a specific flight'],
  ['RCT', 'Received from another airline'],
  ['RCF', 'Received for a given flight'],
  ['NFD', 'Arrived at destination and consignee or agent has been informed'],
  ['AWD', 'Arrival documents delivered to the consignee or agent'],
  ['DLV', 'Delivered to consignee or agent'],
  ['DIS', 'Consignment with discrepancy'],
]

/**
 * Resolves prefix + serial to one 11-digit AWB.
 * Legacy matched the serial with LIKE '%serial%' and ignored the prefix;
 * here the prefix is honoured and the check digit is computed when omitted.
 */
function resolveAwb(prefix: string, serial: string): string {
  const s = normalizeAwb(serial)
  if (/^\d{11}$/.test(s)) return s
  const p = normalizeAwb(prefix)
  if (!/^\d{3}$/.test(p)) return 'Prefix must be 3 digits (e.g. 585).'
  if (/^\d{7}$/.test(s)) return `${p}${s}${awbCheckDigit(Number(s))}`
  if (/^\d{8}$/.test(s)) return `${p}${s}`
  return 'Enter the 7-digit AWB serial (e.g. 585-1234567).'
}

type Row = {
  key: string
  code: string
  flight: string
  dateTime: string
  origin: string
  destination: string
  pcsWgt: string
}

/** PrivateCheckAWB.aspx — internal AWB status lookup (read only). */
export function CheckAwb() {
  const [prefix, setPrefix] = useState(AWB_PREFIX)
  const [serial, setSerial] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [awb, setAwb] = useState<string | null>(null)
  const loading = useSimulatedLoading(awb ?? 'none')
  const { ref: resultRef, requestScroll } = useScrollAfterLoad(loading)

  const bookings = useCommercialStore((s) => s.bookings)
  const history = useCommercialStore((s) => s.awbHistory)
  const awbs = useCommercialStore((s) => s.awbs)

  const find = (e: React.FormEvent) => {
    e.preventDefault()
    const r = resolveAwb(prefix, serial)
    if (!/^\d{11}$/.test(r)) return setError(r)
    setError(null)
    setAwb(r)
    requestScroll()
  }

  const company = awb ? awbs.find((r) => r.awb === awb)?.companyName : ''

  // booked flights (BKD) of published segments
  const booked = useMemo<Row[]>(() => {
    if (!awb) return []
    return bookings
      .filter(
        (b) => !b.deleted && b.awbNbrs.some((a) => normalizeAwb(a) === awb)
      )
      .flatMap((b) => {
        const seg = getFlightsByDate(parseSkedDate(b.fltDate1)).find(
          (s) => s.fltNbr === b.fltNbr1
        )
        return seg
          ? [
              {
                key: `b${b.id}`,
                code: 'BKD',
                flight: b.fltNbr1,
                dateTime: `LTC: ${b.fltDate1}/${seg.timeStart}`,
                origin: seg.stnStart,
                destination: seg.stnEnd,
                pcsWgt: `T${b.qty}K${b.weight}`,
              },
            ]
          : []
      })
  }, [awb, bookings])

  // FSU messages ordered by process step then id (legacy ORDER BY)
  const statuses = useMemo<Row[]>(
    () =>
      awb
        ? history
            .filter((h) => normalizeAwb(h.awb) === awb)
            .sort((a, b) => a.fsuId - b.fsuId || a.id - b.id)
            .map((h) => ({
              key: `h${h.id}`,
              code: h.discrepancyCode
                ? `${h.fsuCode} / ${h.discrepancyCode}`
                : h.fsuCode,
              flight: h.fltNbr,
              dateTime: h.fltDateTime,
              origin: h.origin,
              destination: h.destination,
              pcsWgt: h.pcsWgt,
            }))
        : [],
    [awb, history]
  )

  return (
    <CommercialPage title='Check AWB Status'>
      <Card className='py-6'>
        <CardContent className='px-4'>
          <form
            onSubmit={find}
            className='mx-auto flex max-w-md flex-col items-center gap-3 text-center'
          >
            <Label className='text-base font-semibold'>Enter AWB Number</Label>
            <span className='text-sm text-muted-foreground'>
              e.g. <b className='text-foreground'>585-1234567</b>
            </span>
            <div className='flex items-center gap-2'>
              <Input
                aria-label='AWB prefix'
                value={prefix}
                maxLength={3}
                onChange={(e) => setPrefix(e.target.value)}
                className='h-11 w-20 text-center text-lg'
              />
              <span className='text-muted-foreground'>-</span>
              <Input
                aria-label='AWB serial'
                value={serial}
                autoComplete='off'
                onChange={(e) => setSerial(e.target.value)}
                placeholder='1234567'
                className='h-11 w-44 text-lg'
              />
            </div>
            {error && <p className='text-sm text-destructive'>{error}</p>}
            <Button type='submit' size='lg'>
              <Search /> Find Now
            </Button>
          </form>
        </CardContent>
      </Card>

      {awb && (
        <div ref={resultRef} className='flex scroll-mt-20 flex-col gap-4'>
          <Card className='py-4'>
            <CardHeader className='px-4'>
              <CardTitle className='font-mono'>{formatAwb(awb)}</CardTitle>
              <CardDescription className='flex items-center gap-1.5'>
                <Building2 className='size-4' />
                <span data-testid='awb-company'>
                  {loading ? '…' : company || 'Company not registered'}
                </span>
              </CardDescription>
            </CardHeader>
            <CardContent className='flex flex-col gap-4 px-4'>
              {loading ? (
                <TableSkeleton rows={4} withToolbar={false} />
              ) : booked.length === 0 && statuses.length === 0 ? (
                <p
                  className='py-6 text-center text-sm text-muted-foreground'
                  data-testid='awb-empty'
                >
                  No booking or status found for this AWB.
                </p>
              ) : (
                <>
                  <StatusTable
                    title='Booking'
                    dateLabel='Date/Time'
                    rows={booked}
                    testId='awb-booked'
                  />
                  <StatusTable
                    title='Status History'
                    dateLabel='Msg Recv Date/Time'
                    rows={statuses}
                    testId='awb-history'
                  />
                </>
              )}
            </CardContent>
          </Card>
          <Legend />
        </div>
      )}
    </CommercialPage>
  )
}

function StatusTable({
  title,
  dateLabel,
  rows,
  testId,
}: {
  title: string
  dateLabel: string
  rows: Row[]
  testId: string
}) {
  return (
    <div className='flex flex-col gap-2'>
      <h3 className='text-sm font-semibold'>{title}</h3>
      <div className='overflow-hidden rounded-md border'>
        <Table data-testid={testId}>
          <TableHeader>
            <TableRow>
              <TableHead>Status</TableHead>
              <TableHead>Flight</TableHead>
              <TableHead>{dateLabel}</TableHead>
              <TableHead>Origin</TableHead>
              <TableHead>Destination</TableHead>
              <TableHead>Main Pcs/Wgt</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className='h-14 text-center text-muted-foreground'
                >
                  No records.
                </TableCell>
              </TableRow>
            ) : (
              rows.map((r) => (
                <TableRow key={r.key}>
                  <TableCell className='font-semibold'>{r.code}</TableCell>
                  <TableCell>{r.flight}</TableCell>
                  <TableCell>{r.dateTime}</TableCell>
                  <TableCell>{r.origin}</TableCell>
                  <TableCell>{r.destination}</TableCell>
                  <TableCell>{r.pcsWgt}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}

function Legend() {
  return (
    <Card className='gap-3 py-4'>
      <CardHeader className='px-4'>
        <CardTitle className='text-sm'>Legend</CardTitle>
      </CardHeader>
      <CardContent className='px-4'>
        <div className='overflow-hidden rounded-md border sm:max-w-xl'>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className='w-20'>Codes</TableHead>
                <TableHead>Consignment Status Description</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {legend.map(([code, desc]) => (
                <TableRow key={code}>
                  <TableCell className='font-semibold'>{code}</TableCell>
                  <TableCell className='whitespace-normal'>{desc}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  )
}
