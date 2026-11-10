import { Fragment, useMemo, useState } from 'react'
import { addDays, format } from 'date-fns'
import { MoveRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useScrollAfterLoad } from '@/hooks/use-scroll-after-load'
import { useSimulatedLoading } from '@/hooks/use-simulated-loading'
import { Calendar } from '@/components/ui/calendar'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { SkedPage } from './components/sked-page'
import { ChainSkeleton } from './components/sked-skeleton'
import { DELAY_THRESHOLD_MINUTES } from './data/constants'
import {
  formatSkedDate,
  getSegmentsByDate,
  groupByTail,
} from './data/flight-segments'
import { type FlightSegment } from './data/schema'

const colors = {
  notYet: 'dimgray',
  departed: '#ca5007',
  landed: 'cadetblue',
  scheduled: 'black',
  onTime: 'darkblue',
  delayed: 'darkred',
  block: 'red',
}

const NONE = '00:00'

const toMin = (t: string) => {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}

/** Legacy rule: > 15 min late is delayed, wraps +24h, >= 9h treated on time. */
function isDelayed(scheduled: string, actual: string) {
  if (!actual || actual === NONE || !scheduled) return false
  let diff = toMin(actual) - toMin(scheduled)
  if (diff < 0) diff += 24 * 60
  return diff > DELAY_THRESHOLD_MINUTES && diff < 9 * 60
}

function blockTime(atd: string, ata: string) {
  if (atd === NONE || ata === NONE) return ''
  let diff = toMin(ata) - toMin(atd)
  if (diff < 0) diff += 24 * 60
  return `${String(Math.floor(diff / 60)).padStart(2, '0')}:${String(diff % 60).padStart(2, '0')}`
}

export function FlightFollowing() {
  const [date, setDate] = useState<Date>(new Date())
  const loading = useSimulatedLoading(formatSkedDate(date))
  // auto-scroll to the aircraft list after picking a date
  const { ref: listRef, requestScroll } = useScrollAfterLoad(loading)

  const tails = useMemo(() => {
    const key = formatSkedDate(date)
    const segments = [
      ...getSegmentsByDate(date),
      ...getSegmentsByDate(addDays(date, 1)),
    ].filter((s) => s.kind === 'flight' && s.utcStartDate === key)
    return groupByTail(segments, (a, b) =>
      a.utcStartTime.localeCompare(b.utcStartTime)
    )
  }, [date])

  return (
    <SkedPage
      title='Flight Following'
      description='Flight Schedule Day (UTC) — scheduled vs actual movements per aircraft.'
    >
      <div className='flex flex-wrap gap-4'>
        <Card className='gap-2 py-4'>
          <CardHeader className='px-4'>
            <CardTitle className='text-sm'>Select UTC Date</CardTitle>
          </CardHeader>
          <CardContent className='px-2'>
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
            />
          </CardContent>
        </Card>
        <FollowingLegend />
      </div>

      <Card ref={listRef} className='scroll-mt-20 py-4'>
        <CardHeader className='px-4'>
          <CardTitle>{format(date, 'EEEE, dd MMM yyyy')} (UTC)</CardTitle>
        </CardHeader>
        <CardContent className='flex flex-col gap-6 px-4'>
          {loading ? (
            <ChainSkeleton />
          ) : (
            <>
              {tails.length === 0 && (
                <p className='text-sm text-muted-foreground'>
                  No flights for this date.
                </p>
              )}
              {tails.map((tail) => (
                <div key={tail.tailNbr} className='flex flex-col gap-2'>
                  <span className='text-lg font-bold underline'>
                    {tail.tailNbr}
                  </span>
                  <LegChain legs={tail.segments} />
                  {tail.segments[tail.segments.length - 1]
                    ?.instructionOfTheDay && (
                    <p className='text-xs text-muted-foreground'>
                      {
                        tail.segments[tail.segments.length - 1]
                          ?.instructionOfTheDay
                      }
                    </p>
                  )}
                </div>
              ))}
            </>
          )}
        </CardContent>
      </Card>
    </SkedPage>
  )
}

function LegChain({ legs }: { legs: FlightSegment[] }) {
  const last = legs[legs.length - 1]
  return (
    <div className='overflow-x-auto rounded-md border bg-white p-3 text-black'>
      <div className='flex w-max items-center'>
        {legs.map((leg, i) => {
          const prev = legs[i - 1]
          const departed = leg.atd !== NONE
          const landed = prev ? prev.ata !== NONE : false
          const stationColor = departed
            ? colors.departed
            : landed
              ? colors.landed
              : colors.notYet
          const depDelayed = isDelayed(leg.utcStartTime, leg.atd)
          return (
            <Fragment key={leg.id}>
              <StationNode
                station={leg.stnStart}
                color={stationColor}
                top={[
                  {
                    value: departed ? leg.atd : '-',
                    color: depDelayed ? colors.delayed : colors.onTime,
                  },
                  { value: leg.utcStartTime, color: colors.scheduled },
                ]}
                bottom={
                  prev
                    ? [
                        { value: prev.utcEndTime, color: colors.scheduled },
                        {
                          value: prev.ata !== NONE ? prev.ata : '-',
                          color: isDelayed(prev.utcEndTime, prev.ata)
                            ? colors.delayed
                            : colors.onTime,
                        },
                      ]
                    : []
                }
              />
              <Connector
                fltNbr={leg.fltNbr}
                block={blockTime(leg.atd, leg.ata)}
                delayCode={depDelayed ? leg.depDelayCode : ''}
              />
            </Fragment>
          )
        })}
        {last && (
          <StationNode
            station={last.stnEnd}
            color={last.ata !== NONE ? colors.landed : colors.notYet}
            top={[]}
            bottom={[
              { value: last.utcEndTime, color: colors.scheduled },
              {
                value: last.ata !== NONE ? last.ata : '-',
                color: isDelayed(last.utcEndTime, last.ata)
                  ? colors.delayed
                  : colors.onTime,
              },
            ]}
          />
        )}
      </div>
    </div>
  )
}

type TimeLine = { value: string; color: string }

function StationNode({
  station,
  color,
  top,
  bottom,
}: {
  station: string
  color: string
  top: TimeLine[]
  bottom: TimeLine[]
}) {
  return (
    <div className='flex w-16 flex-col items-center text-xs'>
      <div className='flex h-9 flex-col justify-end'>
        {top.map((t, i) => (
          <span key={i} style={{ color: t.color }} className='font-medium'>
            {t.value}
          </span>
        ))}
      </div>
      <span className='text-base font-bold' style={{ color }}>
        {station}
      </span>
      <div className='flex h-9 flex-col'>
        {bottom.map((t, i) => (
          <span key={i} style={{ color: t.color }} className='font-medium'>
            {t.value}
          </span>
        ))}
      </div>
    </div>
  )
}

function Connector({
  fltNbr,
  block,
  delayCode,
}: {
  fltNbr: string
  block: string
  delayCode: string
}) {
  return (
    <div className='flex w-28 flex-col items-center text-[10px]'>
      <span className='h-4' style={{ color: colors.block }}>
        {block}
      </span>
      <div className='flex w-full items-center text-neutral-500'>
        <div className='h-px flex-1 bg-neutral-500' />
        <MoveRight className='size-4' />
      </div>
      <span className='text-neutral-600'>{fltNbr}</span>
      <span
        className={cn(
          'h-4 rounded-sm px-1 font-semibold text-white',
          delayCode ? 'bg-red-600' : 'invisible'
        )}
      >
        {delayCode || '00'}
      </span>
    </div>
  )
}

function FollowingLegend() {
  const lines: [string, string][] = [
    [colors.notYet, 'Aircraft has not yet departed or landed at the airport'],
    [colors.departed, 'Aircraft has departed from the airport'],
    [colors.landed, 'Aircraft has landed at the airport'],
    [colors.scheduled, 'Scheduled time departure / arrival'],
    [colors.onTime, 'Ontime actual time departure / arrival'],
    [colors.delayed, 'Delayed actual time departure / arrival'],
    [colors.block, 'Block time'],
  ]
  return (
    <Card className='gap-3 py-4'>
      <CardHeader className='px-4'>
        <CardTitle className='text-sm'>Legend</CardTitle>
      </CardHeader>
      <CardContent className='grid gap-1.5 px-4 text-sm'>
        {lines.map(([color, label]) => (
          <div key={label} className='flex items-center gap-2'>
            <span
              className='inline-block h-1 w-6 rounded'
              style={{ backgroundColor: color }}
            />
            {label}
          </div>
        ))}
        <div className='flex items-center gap-2'>
          <span className='rounded-sm bg-red-600 px-1 text-[10px] font-semibold text-white'>
            00
          </span>
          Delay code
        </div>
      </CardContent>
    </Card>
  )
}
