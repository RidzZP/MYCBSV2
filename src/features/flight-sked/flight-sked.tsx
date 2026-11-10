import { useMemo, useState } from 'react'
import { addDays, format } from 'date-fns'
import { useScrollAfterLoad } from '@/hooks/use-scroll-after-load'
import { useSimulatedLoading } from '@/hooks/use-simulated-loading'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { LegendCard } from './components/legend-card'
import { DayRow, type SkedMode } from './components/sked-grid'
import { SkedPage } from './components/sked-page'
import { SkedGridSkeleton } from './components/sked-skeleton'
import { TailAccordion } from './components/tail-accordion'
import { BLOCKS_PER_ROW } from './data/constants'
import {
  aircraft,
  formatSkedDate,
  getPeriodStart,
  getPeriodStarts,
  getSegmentsByDate,
  getSegmentsByPeriod,
  getVersions,
  groupByTail,
  groupByTailAndDay,
} from './data/flight-segments'

export type SkedView = 'day' | 'week'
export type SkedTime = 'local' | 'utc'

type FlightSkedProps = {
  /** Deep link support (legacy ?periodeDate=..&version=..) */
  initialView?: SkedView
  initialPeriod?: string
  initialVersion?: string
}

/**
 * Single page replacing the 6 legacy menus. The differences became filters:
 * - View  : Day (calendar) / Week (period + version)
 * - Time  : Local / UTC (UTC adds Actual rows on Day, UTC Date row on Week)
 * - PAG   : toggles the PAG utilization row (local time only)
 */
export function FlightSked({
  initialView,
  initialPeriod,
  initialVersion,
}: FlightSkedProps) {
  const [view, setView] = useState<SkedView>(initialView ?? 'day')
  const [time, setTime] = useState<SkedTime>('local')
  const [pag, setPag] = useState(true)

  const mode: SkedMode =
    time === 'utc' ? (view === 'day' ? 'utcDay' : 'utcWeek') : 'local'
  const showBookings = pag && view === 'day'

  // ---- Day state -----------------------------------------------------------
  const [date, setDate] = useState<Date>(new Date())

  const dayTails = useMemo(() => {
    if (view !== 'day') return []
    if (time === 'utc') {
      // UTC view lists segments by UTCStartDate, which may belong to the
      // local schedule of the selected day or the next day.
      const key = formatSkedDate(date)
      const today = getSegmentsByDate(date)
      const flights = [...today, ...getSegmentsByDate(addDays(date, 1))].filter(
        (s) => s.kind === 'flight' && s.utcStartDate === key
      )
      const fillers = today.filter((s) => s.kind !== 'flight')
      // flights first (day, flightIndex order like the legacy query), then
      // grey/maintenance fillers so each aircraft row has BLOCKS_PER_ROW blocks
      return aircraft
        .map((ac) => {
          const own = flights.filter((s) => s.tailNbr === ac.acReg)
          const fill = fillers.filter((s) => s.tailNbr === ac.acReg)
          // flights that moved to another UTC date leave gaps: repeat filler
          const template = fill[fill.length - 1]
          while (template && own.length + fill.length < BLOCKS_PER_ROW) {
            fill.push({ ...template, id: `${template.id}-pad${fill.length}` })
          }
          return {
            tailNbr: ac.acReg,
            segments: [...own, ...fill].slice(
              0,
              Math.max(BLOCKS_PER_ROW, own.length)
            ),
          }
        })
        .filter((t) => t.segments.length > 0)
    }
    return groupByTail(getSegmentsByDate(date))
  }, [view, time, date])

  // ---- Week state ----------------------------------------------------------
  const periods = useMemo(() => getPeriodStarts(), [])
  const [period, setPeriod] = useState(
    initialPeriod && periods.includes(initialPeriod)
      ? initialPeriod
      : periods[0]
  )
  const versions = useMemo(() => getVersions(period, 10), [period])
  const [version, setVersion] = useState(
    initialVersion && versions.includes(initialVersion)
      ? initialVersion
      : versions[0]
  )
  const [selection, setSelection] = useState<{
    period: string
    version: string
  } | null>(
    initialPeriod && initialVersion
      ? { period: initialPeriod, version: initialVersion }
      : null
  )

  const weekTails = useMemo(() => {
    if (view !== 'week' || !selection) return []
    const v = selection.version || getVersions(selection.period, 1)[0]
    return groupByTailAndDay(getSegmentsByPeriod(selection.period, v)).map(
      (t) => ({ ...t, segments: t.days.flatMap((d) => d.segments) })
    )
  }, [view, selection])

  const onPeriodChange = (value: string) => {
    setPeriod(value)
    setVersion(getVersions(value, 10)[0])
    setSelection(null) // legacy hides the schedule when period changes
  }

  // simulated fetch: every data-affecting filter change shows a skeleton
  const dataKey =
    view === 'day'
      ? `day|${time}|${formatSkedDate(date)}`
      : `week|${time}|${selection ? `${selection.period}|${selection.version}` : 'none'}`
  const loading = useSimulatedLoading(dataKey)

  // auto-scroll to the flight list after the user picks a day / week
  const { ref: listRef, requestScroll } = useScrollAfterLoad(loading)

  const selectCurrentWeek = () => {
    const current = formatSkedDate(getPeriodStart(new Date()))
    const v = getVersions(current, 10)[0]
    setPeriod(current)
    setVersion(v)
    setSelection({ period: current, version: v })
    requestScroll()
  }

  return (
    <SkedPage title='Flight Schedule'>
      <div className='grid items-start gap-4 lg:grid-cols-[1fr_minmax(240px,320px)]'>
        <Card className='gap-3 py-4'>
          <CardHeader className='px-4'>
            <CardTitle className='text-sm'>
              {view === 'day'
                ? time === 'utc'
                  ? 'Select UTC Date'
                  : 'View by Day'
                : 'View by Week'}
            </CardTitle>
          </CardHeader>
          <CardContent className='flex flex-col gap-3 px-4'>
            <div className='flex flex-wrap items-center gap-4'>
              <Tabs value={view} onValueChange={(v) => setView(v as SkedView)}>
                <TabsList>
                  <TabsTrigger value='day'>Day</TabsTrigger>
                  <TabsTrigger value='week'>Week</TabsTrigger>
                </TabsList>
              </Tabs>
              <Tabs value={time} onValueChange={(t) => setTime(t as SkedTime)}>
                <TabsList>
                  <TabsTrigger value='local'>Local</TabsTrigger>
                  <TabsTrigger value='utc'>UTC</TabsTrigger>
                </TabsList>
              </Tabs>
              <div className='flex items-center gap-2'>
                <Checkbox
                  id='sked-show-pag'
                  checked={pag}
                  onCheckedChange={(v) => setPag(v === true)}
                />
                <Label htmlFor='sked-show-pag'>Show PAG</Label>
              </div>
            </div>

            {view === 'day' ? (
              <Calendar
                mode='single'
                weekStartsOn={1}
                selected={date}
                onSelect={(d) => {
                  if (!d) return
                  setDate(d)
                  requestScroll()
                }}
                defaultMonth={date}
                className='mx-auto [--cell-size:--spacing(11)] xl:[--cell-size:--spacing(13)]'
              />
            ) : (
              <div className='grid gap-3 sm:grid-cols-2'>
                <div className='grid gap-1.5'>
                  <Label>Period Start</Label>
                  <Select value={period} onValueChange={onPeriodChange}>
                    <SelectTrigger className='w-full'>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {periods.map((p) => (
                        <SelectItem key={p} value={p}>
                          {p}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className='grid gap-1.5'>
                  <Label>Version Number</Label>
                  <Select value={version} onValueChange={setVersion}>
                    <SelectTrigger className='w-full'>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {versions.map((v) => (
                        <SelectItem key={v} value={v}>
                          {v}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className='flex flex-wrap gap-2 pt-1 sm:col-span-2'>
                  <Button
                    onClick={() => {
                      setSelection({ period, version })
                      requestScroll()
                    }}
                  >
                    Select
                  </Button>
                  <Button variant='outline' onClick={selectCurrentWeek}>
                    Select Current Week
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
        <LegendCard showPag={pag} />
      </div>

      {view === 'day' && (
        <Card ref={listRef} className='scroll-mt-20 py-4'>
          <CardHeader className='px-4'>
            <CardTitle>
              {format(date, 'EEEE, dd MMM yyyy')}
              {time === 'utc' && ' (UTC)'}
            </CardTitle>
          </CardHeader>
          <CardContent className='px-4'>
            {loading ? (
              <SkedGridSkeleton />
            ) : (
              <TailAccordion
                key={`day-${time}-${pag}-${formatSkedDate(date)}`}
                tails={dayTails}
                emptyText='No flight schedule for this date.'
                renderTail={(tail, hits) => (
                  <DayRow
                    mode={mode}
                    dayNbr={tail.segments[0].dayNbr}
                    date={formatSkedDate(date)}
                    segments={tail.segments}
                    showPag={pag}
                    showBookings={showBookings}
                    highlight={hits}
                  />
                )}
              />
            )}
          </CardContent>
        </Card>
      )}

      {view === 'week' && selection && (
        <Card ref={listRef} className='scroll-mt-20 py-4'>
          <CardHeader className='px-4'>
            <CardTitle>
              Period {selection.period}
              {selection.version && ` · Version ${selection.version}`}
              {time === 'utc' && ' (UTC)'}
            </CardTitle>
          </CardHeader>
          <CardContent className='px-4'>
            {loading ? (
              <SkedGridSkeleton wide />
            ) : (
              <TailAccordion
                key={`week-${time}-${pag}-${selection.period}-${selection.version}`}
                tails={weekTails}
                wide
                renderTail={(tail, hits) =>
                  tail.days.map((day) => (
                    <DayRow
                      key={day.dayNbr}
                      mode={mode}
                      dayNbr={day.dayNbr}
                      date={day.segments[0].startDate}
                      segments={day.segments}
                      showPag={pag}
                      highlight={hits}
                    />
                  ))
                }
              />
            )}
          </CardContent>
        </Card>
      )}
    </SkedPage>
  )
}
