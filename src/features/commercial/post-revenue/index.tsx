import { useState } from 'react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { DEFAULT_MAX_PAG } from '@/features/flight-sked/data/constants'
import { type FlightSegment } from '@/features/flight-sked/data/schema'
import { UsedPagBoxes } from '../allotments/components/pag-boxes'
import { PeriodTailFilter } from '../allotments/components/period-tail'
import {
  usePeriodTail,
  useUsedPag,
} from '../allotments/components/use-period-tail'
import { CommercialPage, TableSkeleton } from '../components/commercial-page'
import { groupById } from '../data/constants'
import { currentUser } from '../data/mock'
import { type Allotment, allotmentKey } from '../data/schema'
import { useCommercialStore } from '../data/store'

const MONEY_RE = /^\d{0,10}(\.\d{0,2})?$/

const segKey = (s: FlightSegment) =>
  allotmentKey(s.fltNbr, s.startDate, s.stnStart)

/** Allotment qty code -> BookingGroup id */
const groupOfCode = { AAE: 1, AAC: 2, MYI: 3, MYG: 4, MYJ: 5 } as const

/**
 * FlightSegments.BookingGroupRevenueOwnership is not part of the mock
 * schedule, so it is derived deterministically: the booking group holding
 * the largest PAG allotment on the flight (ties -> lowest group id).
 * No allotment -> 0, which (as in the legacy page) is visible to everyone.
 */
function revenueOwner(allotment: Allotment | undefined): number {
  if (!allotment) return 0
  let owner = 0
  let best = 0
  for (const [code, group] of Object.entries(groupOfCode)) {
    const q = allotment.qty[code as keyof typeof groupOfCode] ?? 0
    if (q > best) {
      best = q
      owner = group
    }
  }
  return owner
}

/** Legacy visibility rule (Prepostrev.aspx.vb:104-144). */
function canSee(owner: number) {
  if (currentUser.isSuperUser) return true
  const g = currentUser.bookingGroup
  switch (owner) {
    case 1:
    case 2:
      return g === 1 || g === 2
    case 3:
      return g === 3
    case 5:
      return g === 5
    default:
      return true
  }
}

export function PostRevenue() {
  const { periods, period, setPeriod, tails, tail, setTail, flights } =
    usePeriodTail()
  const loading = useSimulatedLoading(`${period}|${tail}`)
  const { ref: gridRef, requestScroll } = useScrollAfterLoad(loading)
  const usedPag = useUsedPag()
  const allotments = useCommercialStore((s) => s.allotments)
  const update = useCommercialStore((s) => s.update)
  const [drafts, setDrafts] = useState<Record<string, string>>({})

  const byKey = new Map(allotments.map((a) => [a.key, a]))
  const rows = flights.map((seg) => {
    const allotment = byKey.get(segKey(seg))
    return { seg, allotment, owner: revenueOwner(allotment) }
  })
  const visible = rows.filter((r) => canSee(r.owner))
  const hidden = rows.length - visible.length

  const valueOf = (seg: FlightSegment) => {
    const draft = drafts[segKey(seg)]
    if (draft !== undefined) return draft
    const v = byKey.get(segKey(seg))?.actualRevenue
    return v ? String(v) : ''
  }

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

  const save = () => {
    const changed = visible.filter((r) => drafts[segKey(r.seg)] !== undefined)
    if (!changed.length) {
      toast.info('No changes to update.')
      return
    }
    update((state) => {
      const map = new Map(state.allotments.map((a) => [a.key, a]))
      for (const { seg } of changed) {
        const key = segKey(seg)
        const actualRevenue = Number(drafts[key]) || 0
        const existing = map.get(key)
        // blank clears the revenue to 0 (legacy skipped blank values)
        map.set(
          key,
          existing
            ? { ...existing, actualRevenue }
            : {
                key,
                fltNbr: seg.fltNbr,
                fltDate: seg.startDate,
                stnStart: seg.stnStart,
                qty: { AAE: 0, AAC: 0, MYI: 0, MYG: 0, MYJ: 0 },
                remarks: '',
                plannedRevenue: 0,
                actualRevenue,
              }
        )
      }
      return { allotments: [...map.values()] }
    })
    setDrafts({})
    toast.success(`Actual revenue updated for ${changed.length} flight(s).`)
  }

  return (
    <CommercialPage
      title='Assign Post Revenue Numbers to Flights'
      description='Record the actual revenue per flight. Only flights whose revenue is owned by your booking group are listed.'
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
                {visible.length} flight(s)
                {hidden > 0 &&
                  ` · ${hidden} hidden (revenue owned by another group)`}
              </CardDescription>
            </div>
            <Button
              onClick={save}
              disabled={loading}
              className='bg-[#FF9900] text-black hover:bg-[#FF9900]/85'
            >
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
                  <TableRow className='bg-[#000084] hover:bg-[#000084] [&>th]:text-white'>
                    <TableHead>Date</TableHead>
                    <TableHead>Day</TableHead>
                    <TableHead>Time</TableHead>
                    <TableHead>Flight</TableHead>
                    <TableHead>From</TableHead>
                    <TableHead>To</TableHead>
                    <TableHead className='text-right'>Used PAG</TableHead>
                    <TableHead className='text-right'>Max PAG</TableHead>
                    <TableHead>PAG Allotments</TableHead>
                    <TableHead>Revenue Owner</TableHead>
                    <TableHead>Actual Revenue</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visible.length === 0 && (
                    <TableRow>
                      <TableCell
                        colSpan={11}
                        className='h-20 text-center text-muted-foreground'
                      >
                        No flights for this period / tail.
                      </TableCell>
                    </TableRow>
                  )}
                  {visible.map(({ seg, owner }) => {
                    const used = usedPag(seg.fltNbr, seg.startDate)
                    const max = seg.maxPAG || DEFAULT_MAX_PAG
                    const group = groupById(owner)
                    const dirty = drafts[segKey(seg)] !== undefined
                    return (
                      <TableRow
                        key={seg.id}
                        data-testid='postrev-row'
                        className={cn(
                          'odd:bg-[#EEEEEE] even:bg-[#DCDCDC] dark:odd:bg-muted/40 dark:even:bg-muted/70',
                          dirty &&
                            'outline-1 -outline-offset-1 outline-blue-500'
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
                        <TableCell
                          className={cn(
                            'text-right',
                            used > max && 'font-semibold text-red-600'
                          )}
                        >
                          {used}
                        </TableCell>
                        <TableCell className='text-right'>{max}</TableCell>
                        <TableCell>
                          <UsedPagBoxes used={used} maxPAG={seg.maxPAG} />
                        </TableCell>
                        <TableCell>
                          {group ? (
                            <Badge
                              variant='outline'
                              className='border-black/20 text-black'
                              style={{ backgroundColor: group.color }}
                            >
                              {group.name}
                            </Badge>
                          ) : (
                            <span className='text-muted-foreground'>
                              Shared
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          <Input
                            aria-label={`Actual revenue ${seg.fltNbr} ${seg.startDate}`}
                            inputMode='decimal'
                            maxLength={13}
                            value={valueOf(seg)}
                            onChange={(e) =>
                              MONEY_RE.test(e.target.value) &&
                              setDrafts((d) => ({
                                ...d,
                                [segKey(seg)]: e.target.value,
                              }))
                            }
                            className='h-8 w-32 bg-background text-right'
                          />
                        </TableCell>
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
