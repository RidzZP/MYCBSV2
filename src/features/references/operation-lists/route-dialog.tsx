import { useState } from 'react'
import { format } from 'date-fns'
import { Check, X } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { AirportCombobox } from '../components/airport-combobox'
import { airportLabel } from '../data/airports'
import {
  blockFromFlight,
  nextRouteId,
  type OpListAccess,
  opAircraft,
  type OpListDetail,
  type OpListRoute,
} from '../data/operation-lists'
import { referencesUser, useReferencesStore } from '../data/store'
import { StatusBadge } from './status-badge'

type Mode = 'new' | 'update' | 'view'

type Header = {
  depStation: string
  arrStation: string
  altStation: string
  distance: string
  flightTime: string
  blockTime: string
  opRemarks: string
}

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/

/** Masks typing to HH:mm (legacy jQuery mask '99:99'). */
const maskTime = (v: string) => {
  const d = v.replace(/\D/g, '').slice(0, 4)
  return d.length > 2 ? `${d.slice(0, 2)}:${d.slice(2)}` : d
}

const headerOf = (r?: OpListRoute): Header => ({
  depStation: r?.depStation ?? '',
  arrStation: r?.arrStation ?? '',
  altStation: r?.altStation ?? '',
  distance: r?.distance ? String(r.distance) : '',
  flightTime: r?.flightTime ?? '',
  blockTime: r?.blockTime ?? '',
  opRemarks: r?.opRemarks ?? '',
})

/** Every company aircraft, merged with the route's saved figures. */
const detailsOf = (r?: OpListRoute): OpListDetail[] =>
  opAircraft.map(
    (ac) =>
      r?.details.find((d) => d.acReg === ac.acReg) ?? {
        acReg: ac.acReg,
        tripFuel: 0,
        blockFuel: 0,
        grossPayload: 0,
        remarks: '',
      }
  )

/** Audit text like the legacy GetLastUpdated / GetLastUpdatedDetail. */
function headerChanges(prev: OpListRoute, next: Header) {
  const parts: string[] = []
  const cmp = (label: string, a: string, b: string, word = 'changed from') => {
    if (a !== b) parts.push(`${label} ${word} ${a || '-'} to ${b || '-'}`)
  }
  cmp('departure station', prev.depStation, next.depStation)
  cmp('arrival station', prev.arrStation, next.arrStation)
  cmp('alternate station', prev.altStation, next.altStation)
  cmp('distance', String(prev.distance || ''), next.distance, 'changed')
  cmp('flight time', prev.flightTime, next.flightTime)
  cmp('block time', prev.blockTime, next.blockTime)
  return parts.length ? parts.join(', ') : prev.remarks
}

function detailChanges(prev: OpListDetail | undefined, next: OpListDetail) {
  if (!prev) return ''
  const parts: string[] = []
  if (prev.tripFuel !== next.tripFuel)
    parts.push(`Trip fuel changed from ${prev.tripFuel} To ${next.tripFuel}`)
  if (prev.blockFuel !== next.blockFuel)
    parts.push(`Block fuel changed from ${prev.blockFuel} To ${next.blockFuel}`)
  if (prev.grossPayload !== next.grossPayload)
    parts.push(
      `Gross payload changed from ${prev.grossPayload} To ${next.grossPayload}`
    )
  return parts.length ? parts.join(', ') : prev.remarks
}

export function RouteDialog({
  mode,
  route,
  access,
  onClose,
}: {
  mode: Mode
  route?: OpListRoute
  access: OpListAccess
  onClose: () => void
}) {
  const airports = useReferencesStore((s) => s.airports)
  const update = useReferencesStore((s) => s.update)
  const [header, setHeader] = useState<Header>(() => headerOf(route))
  const [details, setDetails] = useState<OpListDetail[]>(() => detailsOf(route))
  const [fleet, setFleet] = useState<'classic' | 'ng'>('classic')
  const [returnTrip, setReturnTrip] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [approval, setApproval] = useState<'Approved' | 'Rejected' | null>(null)

  const label = (iata: string) => {
    const a = airports.find((x) => x.iata === iata)
    return a ? airportLabel(a) : iata
  }
  const setH = <K extends keyof Header>(k: K, v: Header[K]) =>
    setHeader((h) => ({ ...h, [k]: v }))
  const setD = (
    acReg: string,
    k: 'tripFuel' | 'blockFuel' | 'grossPayload',
    v: string
  ) =>
    setDetails((ds) =>
      ds.map((d) =>
        d.acReg === acReg ? { ...d, [k]: Math.max(0, Number(v) || 0) } : d
      )
    )

  const save = () => {
    const h = header
    if (
      !h.depStation ||
      !h.arrStation ||
      !h.altStation ||
      !h.distance ||
      !h.flightTime ||
      !h.blockTime
    )
      return setError('Please fill all fields.')
    if (!TIME_RE.test(h.flightTime) || !TIME_RE.test(h.blockTime))
      return setError('Flight and block time must be HH:mm.')
    if (h.depStation === h.arrStation)
      return setError('Departure and arrival must differ.')
    setError(null)

    const now = new Date()
    const nextDetails = details.map((d) => ({
      ...d,
      remarks: detailChanges(
        route?.details.find((x) => x.acReg === d.acReg),
        d
      ),
    }))
    const base = {
      depStation: h.depStation,
      arrStation: h.arrStation,
      altStation: h.altStation,
      distance: Number(h.distance),
      flightTime: h.flightTime,
      blockTime: h.blockTime,
      opRemarks: h.opRemarks.trim(),
      status: 'Waiting For Approval' as const,
      updatedAt: now,
      updatedBy: referencesUser.name,
      approvedBy: '',
      details: nextDetails,
    }
    if (route) {
      update((s) => ({
        routes: s.routes.map((r) =>
          r.routeId === route.routeId
            ? { ...r, ...base, remarks: headerChanges(route, h) }
            : r
        ),
      }))
    } else {
      update((s) => ({
        routes: [
          ...s.routes,
          {
            ...base,
            routeId: nextRouteId(),
            remarks: '',
            archived: false,
            requestBy: '',
            requestAt: null,
          },
        ],
      }))
    }
    toast.success('Operation List Updated')

    if (mode === 'new' && returnTrip) {
      // legacy "Return": keep the dialog open with the reversed route
      setHeader({
        ...headerOf(),
        depStation: h.arrStation,
        arrStation: h.depStation,
      })
      setDetails(detailsOf())
      setReturnTrip(false)
      return
    }
    onClose()
  }

  const decide = (status: 'Approved' | 'Rejected') => {
    if (!route) return
    update((s) => ({
      routes: s.routes.map((r) =>
        r.routeId === route.routeId
          ? {
              ...r,
              status,
              // legacy never stored the approver; record it
              approvedBy: status === 'Approved' ? referencesUser.name : '',
            }
          : r
      ),
    }))
    toast.success(`Route ${status.toLowerCase()}`)
    onClose()
  }

  const title =
    mode === 'new'
      ? 'New Operating List'
      : mode === 'update'
        ? 'Update Operating List'
        : 'Operating List'
  const readOnlyArchived = mode === 'update' && route?.archived

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className='max-h-[90vh] overflow-y-auto sm:max-w-3xl'>
        <DialogHeader>
          <DialogTitle className='flex items-center gap-2'>
            {title}
            {route && <StatusBadge status={route.status} />}
          </DialogTitle>
          {mode === 'view' && route?.updatedAt && (
            <DialogDescription>
              Updated by <b>{route.updatedBy}</b> on{' '}
              {format(route.updatedAt, 'dd MMMM yyyy HH:mm')}
              {route.approvedBy && (
                <>
                  , approved by <b>{route.approvedBy}</b>
                </>
              )}
            </DialogDescription>
          )}
        </DialogHeader>

        {mode === 'view' && route ? (
          <ViewRoute route={route} label={label} />
        ) : (
          <div className='flex flex-col gap-4'>
            <div className='grid gap-3 sm:grid-cols-3'>
              <Field label='Departure Station' id='rd-dep'>
                <AirportCombobox
                  id='rd-dep'
                  value={header.depStation}
                  onChange={(v) => setH('depStation', v)}
                />
              </Field>
              <Field label='Arrival Station' id='rd-arr'>
                <AirportCombobox
                  id='rd-arr'
                  value={header.arrStation}
                  onChange={(v) => setH('arrStation', v)}
                />
              </Field>
              <Field label='Alternate Airport' id='rd-alt'>
                <AirportCombobox
                  id='rd-alt'
                  value={header.altStation}
                  onChange={(v) => setH('altStation', v)}
                />
              </Field>
              <Field label='Distance (nm)' id='rd-dist'>
                <Input
                  id='rd-dist'
                  inputMode='numeric'
                  value={header.distance}
                  onChange={(e) =>
                    setH('distance', e.target.value.replace(/\D/g, ''))
                  }
                />
              </Field>
              <Field label='Flight Time' id='rd-flt'>
                <Input
                  id='rd-flt'
                  placeholder='00:00'
                  value={header.flightTime}
                  onChange={(e) => {
                    const v = maskTime(e.target.value)
                    setHeader((hd) => ({
                      ...hd,
                      flightTime: v,
                      // block time = flight time + 15 min (legacy behaviour)
                      blockTime: TIME_RE.test(v)
                        ? blockFromFlight(v)
                        : hd.blockTime,
                    }))
                  }}
                />
              </Field>
              <Field label='Block Time' id='rd-blk'>
                <Input
                  id='rd-blk'
                  placeholder='00:00'
                  value={header.blockTime}
                  onChange={(e) => setH('blockTime', maskTime(e.target.value))}
                />
              </Field>
              <Field
                label='Operation Remarks'
                id='rd-rem'
                className='sm:col-span-3'
              >
                <Textarea
                  id='rd-rem'
                  rows={2}
                  placeholder='Enter your Remarks...'
                  value={header.opRemarks}
                  onChange={(e) => setH('opRemarks', e.target.value)}
                />
              </Field>
            </div>

            <div className='flex flex-col gap-2'>
              <RadioGroup
                value={fleet}
                onValueChange={(v) => setFleet(v as 'classic' | 'ng')}
                className='flex gap-4'
              >
                <label
                  className='flex items-center gap-2 text-sm'
                  htmlFor='rd-classic'
                >
                  <RadioGroupItem id='rd-classic' value='classic' /> Classic
                </label>
                <label
                  className='flex items-center gap-2 text-sm'
                  htmlFor='rd-ng'
                >
                  <RadioGroupItem id='rd-ng' value='ng' /> NG
                </label>
              </RadioGroup>
              <div className='overflow-hidden rounded-md border'>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>AC Registration</TableHead>
                      <TableHead className='text-center'>Trip Fuel</TableHead>
                      <TableHead className='text-center'>Block Fuel</TableHead>
                      <TableHead className='text-center'>
                        Gross Payload
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {opAircraft
                      .filter((a) => a.aircraftType === fleet)
                      .map((a) => {
                        const d = details.find((x) => x.acReg === a.acReg)!
                        return (
                          <TableRow key={a.acReg}>
                            <TableCell className='font-medium'>
                              {a.acReg}{' '}
                              <span className='text-xs text-muted-foreground'>
                                {a.typeName}
                              </span>
                            </TableCell>
                            {(
                              ['tripFuel', 'blockFuel', 'grossPayload'] as const
                            ).map((k) => (
                              <TableCell key={k}>
                                <Input
                                  aria-label={`${a.acReg} ${k}`}
                                  inputMode='numeric'
                                  className='h-8 text-end'
                                  value={d[k] || ''}
                                  placeholder='0'
                                  onChange={(e) =>
                                    setD(a.acReg, k, e.target.value)
                                  }
                                />
                              </TableCell>
                            ))}
                          </TableRow>
                        )
                      })}
                  </TableBody>
                </Table>
              </div>
            </div>

            {mode === 'new' && (
              <label
                className='flex items-center gap-2 text-sm'
                htmlFor='rd-return'
              >
                <Checkbox
                  id='rd-return'
                  checked={returnTrip}
                  onCheckedChange={(v) => setReturnTrip(v === true)}
                />
                Return — after saving, continue with the reverse route
              </label>
            )}
            {error && <p className='text-sm text-destructive'>{error}</p>}
          </div>
        )}

        <DialogFooter>
          {mode === 'view' && access === 2 && route?.status !== 'Approved' && (
            <>
              <Button
                variant='destructive'
                onClick={() => setApproval('Rejected')}
              >
                <X /> Reject
              </Button>
              <Button variant='success' onClick={() => setApproval('Approved')}>
                <Check /> Approve
              </Button>
            </>
          )}
          <Button variant='outline' onClick={onClose}>
            Close
          </Button>
          {mode !== 'view' && !readOnlyArchived && (
            <Button variant='success' onClick={save}>
              Submit
            </Button>
          )}
        </DialogFooter>

        <ConfirmDialog
          open={approval !== null}
          onOpenChange={(o) => !o && setApproval(null)}
          title={approval === 'Approved' ? 'Approve route' : 'Reject route'}
          desc={`Are you sure you want to ${approval === 'Approved' ? 'approve' : 'reject'} this route?`}
          destructive={approval === 'Rejected'}
          confirmText={approval === 'Approved' ? 'Approve' : 'Reject'}
          handleConfirm={() => approval && decide(approval)}
        />
      </DialogContent>
    </Dialog>
  )
}

function Field({
  label,
  id,
  children,
  className,
}: {
  label: string
  id: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <div className={`grid content-start gap-1.5 ${className ?? ''}`}>
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  )
}

function ViewRoute({
  route,
  label,
}: {
  route: OpListRoute
  label: (iata: string) => string
}) {
  // legacy view lists only aircraft that carry figures
  const rows = route.details.filter(
    (d) => d.tripFuel > 0 || d.blockFuel > 0 || d.grossPayload > 0
  )
  const types = [
    ...new Set(
      rows.map((d) => opAircraft.find((a) => a.acReg === d.acReg)?.aircraftType)
    ),
  ]
  const info: [string, string][] = [
    ['Departure Station', label(route.depStation)],
    ['Arrival Station', label(route.arrStation)],
    ['Alternate Airport', route.altStation ? label(route.altStation) : '-'],
    [
      'Distance (nm)',
      route.distance ? route.distance.toLocaleString('en-US') : '-',
    ],
    ['Flight Time', route.flightTime || '-'],
    ['Block Time', route.blockTime || '-'],
  ]
  return (
    <div className='flex flex-col gap-4'>
      <dl className='grid gap-x-6 gap-y-3 text-sm sm:grid-cols-3'>
        {info.map(([k, v]) => (
          <div key={k}>
            <dt className='text-xs text-muted-foreground'>{k}</dt>
            <dd className='font-medium'>{v}</dd>
          </div>
        ))}
        <div className='sm:col-span-3'>
          <dt className='text-xs text-muted-foreground'>Operation Remarks</dt>
          <dd>{route.opRemarks || '-'}</dd>
        </div>
        {route.remarks && (
          <div className='sm:col-span-3'>
            <dt className='text-xs text-muted-foreground'>Last Update</dt>
            <dd>{route.remarks}</dd>
          </div>
        )}
      </dl>
      {rows.length > 0 ? (
        <div className='flex flex-col gap-2'>
          <div className='flex gap-1'>
            {types.map((t) => (
              <Badge key={t} variant='secondary' className='uppercase'>
                {t}
              </Badge>
            ))}
          </div>
          <div className='overflow-hidden rounded-md border'>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>AC Registration</TableHead>
                  <TableHead className='text-end'>Trip Fuel</TableHead>
                  <TableHead className='text-end'>Block Fuel</TableHead>
                  <TableHead className='text-end'>Gross Payload</TableHead>
                  <TableHead>Last Update</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((d) => (
                  <TableRow key={d.acReg}>
                    <TableCell className='font-medium'>{d.acReg}</TableCell>
                    <TableCell className='text-end'>
                      {d.tripFuel.toLocaleString('en-US')}
                    </TableCell>
                    <TableCell className='text-end'>
                      {d.blockFuel.toLocaleString('en-US')}
                    </TableCell>
                    <TableCell className='text-end'>
                      {d.grossPayload.toLocaleString('en-US')}
                    </TableCell>
                    <TableCell className='text-xs whitespace-normal'>
                      {d.remarks}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      ) : (
        <p className='text-sm text-muted-foreground'>
          No aircraft figures recorded yet.
        </p>
      )}
    </div>
  )
}
