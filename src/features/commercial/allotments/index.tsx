import { useState } from 'react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { DEFAULT_MAX_PAG } from '@/features/flight-sked/data/constants'
import { type FlightSegment } from '@/features/flight-sked/data/schema'
import { CommercialPage, TableSkeleton } from '../components/commercial-page'
import { currentUser } from '../data/mock'
import { type Allotment, allotmentKey, type AllotmentQty } from '../data/schema'
import { useCommercialStore } from '../data/store'
import { allotmentColumns } from './components/allotment-columns'
import { AllotmentPagBoxes } from './components/pag-boxes'
import { PeriodTailFilter } from './components/period-tail'
import { usePeriodTail, useUsedPag } from './components/use-period-tail'

type EditableCode = 'AAE' | 'AAC' | 'MYI' | 'MYJ'

/** Text values while editing (inputs stay strings until Update). */
type RowDraft = Partial<
  Record<EditableCode | 'remarks' | 'plannedRevenue', string>
>

const segKey = (s: FlightSegment) =>
  allotmentKey(s.fltNbr, s.startDate, s.stnStart)

const QTY_RE = /^\d{0,2}$/
const MONEY_RE = /^\d{0,10}(\.\d{0,2})?$/

export function Allotments() {
  const { periods, period, setPeriod, tails, tail, setTail, flights } =
    usePeriodTail()
  const loading = useSimulatedLoading(`${period}|${tail}`)
  const { ref: gridRef, requestScroll } = useScrollAfterLoad(loading)
  const usedPag = useUsedPag()
  const allotments = useCommercialStore((s) => s.allotments)
  const update = useCommercialStore((s) => s.update)
  const [drafts, setDrafts] = useState<Record<string, RowDraft>>({})
  const showRevenue = currentUser.fCommercialRevenue === 1

  const byKey = new Map(allotments.map((a) => [a.key, a]))

  /** Current (draft over stored) text values of a row. */
  const valuesOf = (seg: FlightSegment) => {
    const stored = byKey.get(segKey(seg))
    const draft = drafts[segKey(seg)] ?? {}
    const qtyText = (c: EditableCode) =>
      draft[c] ?? (stored?.qty[c] ? String(stored.qty[c]) : '')
    return {
      stored,
      AAE: qtyText('AAE'),
      AAC: qtyText('AAC'),
      MYI: qtyText('MYI'),
      MYJ: qtyText('MYJ'),
      remarks: draft.remarks ?? stored?.remarks ?? '',
      plannedRevenue:
        draft.plannedRevenue ??
        (stored?.plannedRevenue ? String(stored.plannedRevenue) : ''),
    }
  }

  const totalOf = (v: ReturnType<typeof valuesOf>) =>
    allotmentColumns.reduce(
      (s, c) => s + (Number(v[c.code as EditableCode]) || 0),
      0
    ) + (v.stored?.qty.MYG ?? 0)

  const errorOf = (seg: FlightSegment) => {
    const max = seg.maxPAG || DEFAULT_MAX_PAG
    const total = totalOf(valuesOf(seg))
    return total > max ? `Total ${total} PAG exceeds Max PAG ${max}` : null
  }

  const setDraft = (seg: FlightSegment, field: keyof RowDraft, value: string) =>
    setDrafts((d) => ({
      ...d,
      [segKey(seg)]: { ...d[segKey(seg)], [field]: value },
    }))

  const changePeriod = (p: string) => {
    setPeriod(p)
    setDrafts({})
    requestScroll()
  }
  const changeTail = (t: string) => {
    setTail(t)
    setDrafts({})
    requestScroll()
  }

  const dirtyKeys = Object.keys(drafts)
  const errors = flights.filter((s) => errorOf(s))

  const save = () => {
    if (errors.length) {
      toast.error(`${errors.length} flight(s) exceed Max PAG — fix them first.`)
      return
    }
    const changed = flights.filter((s) => drafts[segKey(s)])
    if (!changed.length) {
      toast.info('No changes to update.')
      return
    }
    update((state) => {
      const map = new Map(state.allotments.map((a) => [a.key, a]))
      for (const seg of changed) {
        const key = segKey(seg)
        const v = valuesOf(seg)
        const qty: AllotmentQty = {
          AAE: Number(v.AAE) || 0,
          AAC: Number(v.AAC) || 0,
          MYI: Number(v.MYI) || 0,
          MYJ: Number(v.MYJ) || 0,
          MYG: v.stored?.qty.MYG ?? 0,
        }
        const empty =
          !Object.values(qty).some(Boolean) &&
          !v.remarks.trim() &&
          !Number(v.plannedRevenue) &&
          !v.stored?.actualRevenue
        if (empty) {
          // clearing every field removes the allotment (legacy kept old values)
          map.delete(key)
          continue
        }
        const next: Allotment = {
          key,
          fltNbr: seg.fltNbr,
          fltDate: seg.startDate,
          stnStart: seg.stnStart,
          qty,
          remarks: v.remarks.trim(),
          plannedRevenue: Number(v.plannedRevenue) || 0,
          actualRevenue: v.stored?.actualRevenue ?? 0,
        }
        map.set(key, next)
      }
      return { allotments: [...map.values()] }
    })
    setDrafts({})
    toast.success(`Allotments updated for ${changed.length} flight(s).`)
  }

  return (
    <CommercialPage
      title='Assign Allotments'
      description='Allot PAG positions per airline for each flight of the selected period and tail.'
    >
      <PeriodTailFilter
        periods={periods}
        period={period}
        tails={tails}
        tail={tail}
        onPeriodChange={changePeriod}
        onTailChange={changeTail}
      />

      <Card ref={gridRef} className='scroll-mt-20 py-4'>
        <CardHeader className='px-4'>
          <div className='flex flex-wrap items-start justify-between gap-2'>
            <div className='grid gap-1'>
              <CardTitle>
                {tail || '—'} · Period {period}
              </CardTitle>
              <CardDescription>
                {flights.length} flight(s)
                {dirtyKeys.length > 0 &&
                  ` · ${dirtyKeys.length} unsaved row(s)`}
              </CardDescription>
            </div>
            <Button variant='warning' onClick={save} disabled={loading}>
              Update
            </Button>
          </div>
        </CardHeader>
        <CardContent className='px-4'>
          {loading ? (
            <TableSkeleton rows={8} withToolbar={false} />
          ) : (
            <div className='overflow-x-auto rounded-md border'>
              <Table className='text-xs'>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Day</TableHead>
                    <TableHead>Time</TableHead>
                    <TableHead>Flight</TableHead>
                    <TableHead>From</TableHead>
                    <TableHead>To</TableHead>
                    <TableHead className='text-right'>Used PAG</TableHead>
                    <TableHead className='text-right'>Max PAG</TableHead>
                    {allotmentColumns.map((c) => (
                      <TableHead key={c.code} className='text-center'>
                        <span className='inline-flex items-center gap-1.5'>
                          <span
                            className='inline-block size-2.5 rounded-full border border-black/20'
                            style={{ backgroundColor: c.color }}
                          />
                          {c.name}
                        </span>
                      </TableHead>
                    ))}
                    <TableHead>PAG Allotments</TableHead>
                    <TableHead>Remarks</TableHead>
                    {showRevenue && (
                      <>
                        <TableHead>Planned Revenue</TableHead>
                        <TableHead className='text-right'>
                          Actual Revenue
                        </TableHead>
                      </>
                    )}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {flights.length === 0 && (
                    <TableRow>
                      <TableCell
                        colSpan={16}
                        className='h-20 text-center text-muted-foreground'
                      >
                        No flights for this period / tail.
                      </TableCell>
                    </TableRow>
                  )}
                  {flights.map((seg) => {
                    const v = valuesOf(seg)
                    const error = errorOf(seg)
                    const dirty = !!drafts[segKey(seg)]
                    const qty: AllotmentQty = {
                      AAE: Number(v.AAE) || 0,
                      AAC: Number(v.AAC) || 0,
                      MYI: Number(v.MYI) || 0,
                      MYJ: Number(v.MYJ) || 0,
                      MYG: v.stored?.qty.MYG ?? 0,
                    }
                    return (
                      <TableRow
                        key={seg.id}
                        data-testid='allot-row'
                        className={cn(
                          dirty && 'outline-1 -outline-offset-1 outline-primary'
                        )}
                      >
                        <TableCell className='whitespace-nowrap'>
                          {seg.startDate}
                        </TableCell>
                        <TableCell className='whitespace-nowrap'>
                          {seg.dayNbr}
                        </TableCell>
                        <TableCell>{seg.timeStart}</TableCell>
                        <TableCell className='font-semibold whitespace-nowrap'>
                          {seg.fltNbr}
                        </TableCell>
                        <TableCell>{seg.stnStart}</TableCell>
                        <TableCell>{seg.stnEnd}</TableCell>
                        <TableCell className='text-right'>
                          {usedPag(seg.fltNbr, seg.startDate)}
                        </TableCell>
                        <TableCell className='text-right'>
                          {seg.maxPAG || DEFAULT_MAX_PAG}
                        </TableCell>
                        {allotmentColumns.map((c) => (
                          <TableCell key={c.code} className='px-1'>
                            <Input
                              aria-label={`${c.name} ${seg.fltNbr} ${seg.startDate}`}
                              inputMode='numeric'
                              maxLength={2}
                              value={v[c.code as EditableCode]}
                              onChange={(e) =>
                                QTY_RE.test(e.target.value) &&
                                setDraft(
                                  seg,
                                  c.code as EditableCode,
                                  e.target.value
                                )
                              }
                              className={cn(
                                'mx-auto h-8 w-12 border-l-4 bg-background text-center',
                                error && 'border-red-600 ring-1 ring-red-600'
                              )}
                              style={{ borderLeftColor: c.color }}
                            />
                          </TableCell>
                        ))}
                        <TableCell>
                          <AllotmentPagBoxes qty={qty} maxPAG={seg.maxPAG} />
                          {error && (
                            <p
                              className='mt-1 text-[11px] font-medium text-red-600'
                              data-testid='allot-error'
                            >
                              {error}
                            </p>
                          )}
                        </TableCell>
                        <TableCell className='min-w-48'>
                          <Textarea
                            rows={1}
                            maxLength={400}
                            value={v.remarks}
                            onChange={(e) =>
                              setDraft(seg, 'remarks', e.target.value)
                            }
                            className='min-h-8 bg-background py-1 text-xs'
                          />
                        </TableCell>
                        {showRevenue && (
                          <>
                            <TableCell>
                              <Input
                                inputMode='decimal'
                                maxLength={10}
                                value={v.plannedRevenue}
                                onChange={(e) =>
                                  MONEY_RE.test(e.target.value) &&
                                  setDraft(
                                    seg,
                                    'plannedRevenue',
                                    e.target.value
                                  )
                                }
                                className='h-8 w-28 bg-background text-right'
                              />
                            </TableCell>
                            <TableCell className='text-right'>
                              {(v.stored?.actualRevenue ?? 0).toLocaleString(
                                'en-US'
                              )}
                            </TableCell>
                          </>
                        )}
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </CommercialPage>
  )
}
