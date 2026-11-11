import { useEffect, useMemo, useState } from 'react'
import { format } from 'date-fns'
import {
  CheckCircle2,
  Circle,
  Eraser,
  FileText,
  RotateCw,
  Send,
  TriangleAlert,
  XCircle,
} from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { useSimulatedLoading } from '@/hooks/use-simulated-loading'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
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
import { FlightOpsPage, TableSkeleton } from '../components/flight-ops-page'
import { type FltMovementLeg } from '../data/schema'
import { useFlightOpsStore } from '../data/store'
import { MvtConfirmDialog } from './confirm-dialog'
import {
  type MvtType,
  arrDelayHhmm,
  colonToHhmm,
  diffHhmm,
  firstMvtError,
  flightStatusCodes,
  headerDateIso,
  hhmmToColon,
  hhmmToHours,
  mvtKeysTemplate,
  mvtLines,
  mvtPlaceholder,
  mvtSpecs,
  mvtTitles,
  parseArr,
  parseDep,
  validateMvt,
} from './mvt'

const PAGE_SIZE = 25
const normFlt = (v: string) => v.replace(/\s+/g, '').toUpperCase()
const normReg = (v: string) => v.replace(/-/g, '').toUpperCase()

function useUtcClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000)
    return () => clearInterval(t)
  }, [])
  return now
}
const utcLabel = (d: Date) =>
  `${d.getUTCDate().toString().padStart(2, '0')} ${format(
    new Date(d.getUTCFullYear(), d.getUTCMonth(), 1),
    'MMM yyyy'
  )} ${d.getUTCHours().toString().padStart(2, '0')}:${d
    .getUTCMinutes()
    .toString()
    .padStart(2, '0')}`

type Pending = {
  type: 'dep' | 'arr'
  text: string
  values: Record<string, string>
  leg: FltMovementLeg | null
  flightLabel: string
}

export function FltMovementText() {
  const now = useUtcClock()
  const { legs, mvtLogs, updateLeg, addLeg, addMvtLog, setMvtLogStatus } =
    useFlightOpsStore()

  const [type, setType] = useState<MvtType>('dep')
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)

  const [pending, setPending] = useState<Pending | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [candidates, setCandidates] = useState<FltMovementLeg[]>([])
  const [pick, setPick] = useState('')
  const [notFound, setNotFound] = useState(false)

  const [page, setPage] = useState(0)
  const logsLoading = useSimulatedLoading(`mvt-logs-${page}`)
  const pageCount = Math.max(1, Math.ceil(mvtLogs.length / PAGE_SIZE))
  const pagedLogs = mvtLogs.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)

  const lineStatus = useMemo(() => validateMvt(type, text), [type, text])
  const typedLines = mvtLines(text)
  const hasText = text.trim().length > 0

  const switchType = (t: MvtType) => {
    setType(t)
    setText('')
    setError(null)
  }

  const resetComposer = () => {
    setText('')
    setError(null)
    setPending(null)
    setConfirmOpen(false)
    setCandidates([])
    setNotFound(false)
  }

  const send = (t: MvtType, message: string) => {
    const max = mvtSpecs[t].length
    addMvtLog({
      at: new Date().toISOString(),
      type: t,
      message: mvtLines(message).slice(0, max).join('\n').trim(),
      status: 'Success',
    })
    setPage(0)
  }

  /* ---------- build the confirmation values (handleInputMvt) ---------- */

  const openConfirm = (p: Omit<Pending, 'values' | 'flightLabel'>) => {
    let values: Record<string, string>
    if (p.type === 'dep') {
      const d = parseDep(p.text)
      values = {
        cpt1: d.cpt1,
        cpt2: d.cpt2,
        fo1: d.fo1,
        fo2: d.fo2,
        eob: d.eob,
        foo: d.foo,
        obs: d.obs,
        ec1: d.ec1,
        ec2: d.ec2,
        ec3: d.ec3,
        ec4: d.ec4,
        dep: d.stn,
        std: d.sd,
        rtd: '',
        atd: d.ad,
        blockoff: d.ad,
        eet: d.eet,
        eta: d.ea,
        ddl: d.delayTime,
        ddlcode: d.delayCode,
        bfuom: d.bfUom,
        bf: d.bf,
        fu1: d.fu1,
        fu2: d.fu2,
        docket1: d.docket1,
        docket2: d.docket2,
        acstat: '',
        acstatremarks: d.remarks,
        opsstat: flightStatusCodes[d.fs] ?? d.fs,
        cargostat: d.lod ? `${d.lod} KGS` : '',
        fustn: d.stn,
        ddlarr: '',
      }
    } else {
      const a = parseArr(p.text)
      const leg = p.leg
      const blockOff = colonToHhmm(leg?.blockOff)
      const rf = Number(a.rf)
      values = {
        arr: a.stn,
        sta: colonToHhmm(leg?.sta),
        ata: a.aa,
        blockon: a.aa,
        acstand: a.stand,
        takeoff: a.ab,
        landing: a.ld,
        remainfuel: a.rf,
        arracstat: a.acStatus,
        arracstatremarks: a.remarks,
        arropsstat: a.opsStatus,
        arrcargostat: '',
        tripfuel:
          leg?.blockFuel != null && !Number.isNaN(rf)
            ? String(leg.blockFuel - rf)
            : '',
        flthours: diffHhmm(a.ab, a.ld),
        blohours: blockOff ? diffHhmm(blockOff, a.aa) : '0',
        ddlhours: leg ? arrDelayHhmm(a.aa, colonToHhmm(leg.sta)) : '',
      }
    }
    const h = mvtLines(p.text)[2] ?? ''
    setPending({ ...p, values, flightLabel: h })
    setConfirmOpen(true)
  }

  /* ---------------- Submit (btnFltMvt) ---------------- */

  const handleSubmit = () => {
    if (!hasText) {
      setError('Movement text is empty — fill in the template first.')
      return
    }
    const err = firstMvtError(type, text)
    if (err) {
      setError(err)
      return
    }
    setError(null)

    if (type === 'dla') {
      send('dla', text)
      toast.success('Delay movement message sent.')
      resetComposer()
      return
    }

    const header = type === 'dep' ? parseDep(text) : parseArr(text)
    const iso = headerDateIso(header.fltDate)

    if (type === 'dep') {
      const d = parseDep(text)
      const std = new Date(`${iso}T${hhmmToColon(d.sd)}:00Z`)
      if (
        Number.isNaN(std.getTime()) ||
        std.getTime() - now.getTime() > 3 * 3600_000
      ) {
        setError(
          `Today is ${utcLabel(now)} UTC — STD date cannot exceed the current UTC date. STD must be in UTC, not local time.`
        )
        return
      }
    }

    const matches = legs.filter(
      (l) =>
        normFlt(l.fltNbr) === header.fltNbr &&
        l.date === iso &&
        (type === 'dep' ? l.depStn === header.stn : l.arrStn === header.stn)
    )
    const base = { type, text } as const
    if (matches.length > 1) {
      setCandidates(matches)
      setPick('')
      setPending({ ...base, leg: null, values: {}, flightLabel: '' })
    } else if (matches.length === 1) {
      openConfirm({ ...base, leg: matches[0] })
    } else if (type === 'dep') {
      setPending({ ...base, leg: null, values: {}, flightLabel: '' })
      setNotFound(true)
    } else {
      openConfirm({ ...base, leg: null })
    }
  }

  /* ---------------- Save changes (submitMvt) ---------------- */

  const handleSave = () => {
    if (!pending) return
    const v = pending.values
    const leg = pending.leg
    if (leg?.isLocked) {
      toast.error('Failed to update flight data — ODR is locked.')
      return
    }
    if (pending.type === 'dep') {
      const d = parseDep(pending.text)
      const patch: Partial<FltMovementLeg> = {
        tailNbr: d.reg,
        std: hhmmToColon(v.std),
        atd: hhmmToColon(v.atd),
        blockOff: hhmmToColon(v.blockoff || v.atd),
        sta: leg?.sta ?? hhmmToColon(v.eta),
        delayCode: v.ddlcode,
        depDelayHrs: (hhmmToHours(v.ddl) ?? 0) * 60,
        blockFuel: Number(v.bf) || undefined,
        fuelUplifted: (Number(v.fu1) || 0) + (Number(v.fu2) || 0),
        depStnFuelUplifted: v.fustn,
        cpt1: v.cpt1,
        cpt2: v.cpt2,
        fo1: v.fo1,
        fo2: v.fo2,
        eob: v.eob,
        obs1: v.obs,
        status: 'DEPARTED',
      }
      if (leg) updateLeg(leg.id, patch)
      else {
        addLeg({
          id: Math.max(0, ...legs.map((l) => l.id)) + 1,
          fltNbr: d.fltNbr,
          tailNbr: d.reg,
          date: headerDateIso(d.fltDate),
          legNbr: 1,
          depStn: d.stn,
          arrStn: d.arrStn,
          std: hhmmToColon(v.std),
          sta: hhmmToColon(v.eta),
          ...patch,
          status: 'DEPARTED',
        })
      }
    } else if (leg) {
      updateLeg(leg.id, {
        takeOff: hhmmToColon(v.takeoff),
        landing: hhmmToColon(v.landing),
        ata: hhmmToColon(v.ata),
        blockOn: hhmmToColon(v.blockon || v.ata),
        remainFuel: Number(v.remainfuel) || undefined,
        tripFuel: Number(v.tripfuel) || undefined,
        actualFltHrs: hhmmToHours(v.flthours),
        actualBlockHrs: hhmmToHours(v.blohours),
        arrDelayHrs: (hhmmToHours(v.ddlhours) ?? 0) * 60,
        status: 'ARRIVED',
      })
    }
    send(pending.type, pending.text)
    toast.success(
      `${mvtTitles[pending.type]}: flight data updated and message sent.`
    )
    resetComposer()
  }

  const handleResend = (id: number) => {
    setMvtLogStatus(id, 'Success', new Date().toISOString())
    toast.success('Movement message resent.')
  }

  return (
    <FlightOpsPage
      title='Flt Mvmt Text Format'
      actions={
        <Badge variant='outline' className='h-8 px-3 font-mono text-sm'>
          UTC {utcLabel(now)}
        </Badge>
      }
    >
      <div className='space-y-4'>
        <Card className='gap-0 py-0'>
          <CardHeader className='flex flex-row flex-wrap items-center justify-between gap-3 border-b bg-muted/60 px-4 py-3'>
            <CardTitle className='text-sm font-semibold'>
              Flight Movement Text — {mvtTitles[type].replace(' Movement', '')}
            </CardTitle>
            <div className='flex flex-wrap gap-2'>
              {(['dep', 'arr', 'dla'] as const).map((t) => (
                <Button
                  key={t}
                  size='sm'
                  variant={type === t ? 'default' : 'outline'}
                  onClick={() => switchType(t)}
                  data-testid={`mvt-type-${t}`}
                >
                  {mvtTitles[t]}
                </Button>
              ))}
            </div>
          </CardHeader>
          <CardContent className='grid gap-4 p-4 lg:grid-cols-[minmax(0,1fr)_20rem]'>
            <div className='space-y-3'>
              <Textarea
                aria-label='Movement text'
                value={text}
                onChange={(e) => {
                  setText(e.target.value.toUpperCase())
                  setError(null)
                }}
                placeholder={mvtPlaceholder(type)}
                rows={Math.min(mvtSpecs[type].length + 1, 28)}
                spellCheck={false}
                className='font-mono text-sm leading-6 placeholder:text-muted-foreground/60'
              />
              {error && (
                <Alert variant='destructive'>
                  <TriangleAlert />
                  <AlertTitle>Format error</AlertTitle>
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
              <div className='flex flex-wrap gap-2'>
                <Button variant='success' onClick={handleSubmit}>
                  <Send /> Submit
                </Button>
                <Button
                  variant='outline'
                  onClick={() => {
                    setText(mvtKeysTemplate(type))
                    setError(null)
                  }}
                >
                  <FileText /> Insert Template
                </Button>
                <Button
                  variant='outline'
                  onClick={() => {
                    setText('')
                    setError(null)
                  }}
                >
                  <Eraser /> Clear
                </Button>
              </div>
            </div>

            {/* Line guide with live validation */}
            <div className='rounded-md border'>
              <div className='border-b bg-table-header px-3 py-2 text-xs font-semibold'>
                Line Format ({mvtSpecs[type].length} lines)
              </div>
              <ol className='max-h-[34rem] divide-y overflow-y-auto text-xs'>
                {mvtSpecs[type].map((s, i) => {
                  const typed = (typedLines[i] ?? '').length > 0
                  const ok = lineStatus[i] === null
                  return (
                    <li
                      key={i}
                      className='flex items-center gap-2 px-3 py-1.5 even:bg-table-stripe'
                    >
                      <span className='w-5 shrink-0 text-end text-muted-foreground tabular-nums'>
                        {i + 1}.
                      </span>
                      <span className='min-w-0 flex-1 truncate font-mono'>
                        <span className='font-semibold'>{s.key}</span>
                        {s.hint && (
                          <span className='text-muted-foreground'>
                            {s.key ? ' ' : ''}
                            {s.hint}
                          </span>
                        )}
                      </span>
                      {!hasText ? (
                        <Circle className='size-3.5 shrink-0 text-muted-foreground/40' />
                      ) : ok ? (
                        <CheckCircle2 className='size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400' />
                      ) : (
                        <XCircle
                          className={cn(
                            'size-3.5 shrink-0',
                            typed
                              ? 'text-destructive'
                              : 'text-muted-foreground/60'
                          )}
                        />
                      )}
                    </li>
                  )
                })}
              </ol>
            </div>
          </CardContent>
        </Card>

        {/* Messages Status (gvData) */}
        <Card className='gap-0 py-0'>
          <CardHeader className='border-b bg-muted/60 px-4 py-3'>
            <CardTitle className='text-sm font-semibold'>
              Messages Status
            </CardTitle>
          </CardHeader>
          <CardContent className='space-y-3 p-4'>
            {logsLoading ? (
              <TableSkeleton rows={5} withToolbar={false} />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className='w-px border-e text-center'>Action</TableHead>
                    <TableHead className='w-40'>Date Time (UTC)</TableHead>
                    <TableHead>Message</TableHead>
                    <TableHead className='w-24'>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pagedLogs.length === 0 && (
                    <TableRow>
                      <TableCell
                        colSpan={4}
                        className='h-16 text-center text-muted-foreground'
                      >
                        No messages sent yet.
                      </TableCell>
                    </TableRow>
                  )}
                  {pagedLogs.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell className='border-e text-center align-top'>
                        <Button
                          size='sm'
                          variant='warning'
                          onClick={() => handleResend(log.id)}
                        >
                          <RotateCw /> Resend
                        </Button>
                      </TableCell>
                      <TableCell className='align-top font-mono text-xs'>
                        {utcLabel(new Date(log.at))}
                      </TableCell>
                      <TableCell className='align-top font-mono text-xs whitespace-normal'>
                        {log.message.split('\n').join(' · ')}
                      </TableCell>
                      <TableCell className='align-top'>
                        <Badge
                          variant='outline'
                          className={
                            log.status === 'Success'
                              ? 'border-emerald-600/40 text-emerald-700 dark:text-emerald-400'
                              : 'border-destructive/40 text-destructive'
                          }
                        >
                          {log.status}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
            {pageCount > 1 && (
              <div className='flex items-center justify-end gap-2 text-xs'>
                <Button
                  size='sm'
                  variant='outline'
                  disabled={page === 0}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Prev
                </Button>
                <span>
                  Page {page + 1} / {pageCount}
                </span>
                <Button
                  size='sm'
                  variant='outline'
                  disabled={page >= pageCount - 1}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {pending && (pending.type === 'dep' || pending.type === 'arr') && (
        <MvtConfirmDialog
          open={confirmOpen}
          type={pending.type}
          flightLabel={pending.flightLabel}
          values={pending.values}
          onChange={(id, val) =>
            setPending((p) =>
              p ? { ...p, values: { ...p.values, [id]: val } } : p
            )
          }
          onCancel={() => setConfirmOpen(false)}
          onSave={handleSave}
        />
      )}

      {/* Multiple flights found (modalMultiFlight) */}
      <Dialog
        open={candidates.length > 0}
        onOpenChange={(o) => !o && setCandidates([])}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Multiple Flights Found — Please Select One
            </DialogTitle>
          </DialogHeader>
          <RadioGroup value={pick} onValueChange={setPick} className='gap-2'>
            {candidates.map((l) => (
              <Label
                key={l.id}
                htmlFor={`cand-${l.id}`}
                className='flex items-center gap-3 rounded-md border p-3 font-normal'
              >
                <RadioGroupItem value={String(l.id)} id={`cand-${l.id}`} />
                Flight {l.fltNbr} · {l.depStn} → {l.arrStn} · STD {l.std} ·{' '}
                {l.date} · {normReg(l.tailNbr)}
              </Label>
            ))}
          </RadioGroup>
          <DialogFooter>
            <Button variant='outline' onClick={() => setCandidates([])}>
              Close
            </Button>
            <Button
              variant='warning'
              disabled={!pick}
              onClick={() => {
                const leg = candidates.find((l) => String(l.id) === pick)
                setCandidates([])
                if (pending && leg)
                  openConfirm({
                    type: pending.type,
                    text: pending.text,
                    leg,
                  })
              }}
            >
              Process
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Schedule not found (fltNotFound) */}
      <AlertDialog open={notFound} onOpenChange={setNotFound}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Schedule Not Found</AlertDialogTitle>
            <AlertDialogDescription>
              Cannot find a schedule for flight{' '}
              <strong>{pending && mvtLines(pending.text)[2]}</strong>. Are you
              sure you want to process it? Please make sure you are processing
              the correct data.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Close</AlertDialogCancel>
            <AlertDialogAction
              className='bg-orange-500 text-white hover:bg-orange-500/90 dark:bg-orange-600'
              onClick={() =>
                pending &&
                openConfirm({
                  type: pending.type,
                  text: pending.text,
                  leg: null,
                })
              }
            >
              Process
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </FlightOpsPage>
  )
}
