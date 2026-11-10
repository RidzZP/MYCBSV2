import { addMinutes, format, parse } from 'date-fns'
import { cn } from '@/lib/utils'
import { DELAY_THRESHOLD_MINUTES, segmentColors } from '../data/constants'
import { type FlightSegment } from '../data/schema'
import { PagUtilization } from './pag-utilization'

/**
 * Render modes, matching the legacy pages:
 * - local     : Day Sked / Week Sked
 * - utcDay    : UTC Day Sked (Scheduled + Actual rows)
 * - utcWeek   : UTC Week Sked (UTC Date + Time rows)
 * The PAG utilization row is orthogonal and controlled by `showPag`.
 */
export type SkedMode = 'local' | 'utcDay' | 'utcWeek'

const cell =
  'h-7 border border-neutral-300 px-1 text-center align-middle text-xs whitespace-nowrap text-neutral-900 tabular-nums'

export function DayLabelColumn({
  mode,
  dayNbr,
  date,
  showPag,
  showBookings,
}: {
  mode: SkedMode
  dayNbr: string
  date: string
  showPag?: boolean
  showBookings?: boolean
}) {
  const rows: [string, string][] = [['DATE', dayNbr]]
  if (mode === 'utcDay') {
    rows.push([date, 'Station'], ['', 'Scheduled'], ['', 'Actual'], ['', 'GHA'])
  } else if (mode === 'utcWeek') {
    rows.push([date, 'Station'], ['', 'UTC Date'], ['', 'TIME'], ['', 'GHA'])
  } else {
    rows.push([date, 'Station'], ['', 'TIME'], ['', 'GHA'])
  }

  return (
    <table className='w-48 shrink-0 border-collapse self-stretch bg-neutral-50'>
      <tbody>
        {rows.map(([a, b], i) => (
          <tr key={i}>
            <td
              className={cn(cell, 'w-24 text-start', i === 0 && 'font-medium')}
            >
              {a}
            </td>
            <td
              className={cn(cell, 'w-24 text-start', i === 0 && 'font-medium')}
            >
              {b}
            </td>
          </tr>
        ))}
        {showPag && (
          <tr>
            <td
              colSpan={2}
              className={cn(cell, 'text-start', showBookings ? 'h-36' : 'h-12')}
            >
              PAG Allocation
              <br />
              Utilization
            </td>
          </tr>
        )}
      </tbody>
    </table>
  )
}

function toMinutes(hhmm: string) {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

/** Legacy UTC Day Sked delay rule for the ATD cell. */
function atdStatus(std: string, atd: string): 'none' | 'ontime' | 'delayed' {
  if (!atd || atd === '00:00' || !/^\d{2}:\d{2}$/.test(std)) return 'none'
  const threshold = format(
    addMinutes(parse(std, 'HH:mm', new Date()), DELAY_THRESHOLD_MINUTES),
    'HH:mm'
  )
  if (atd > threshold) {
    // flights scheduled just after midnight that departed late the previous day
    if (std < '02:00' && toMinutes(atd) > toMinutes(std) + 22 * 60) {
      return 'ontime'
    }
    return 'delayed'
  }
  return 'ontime'
}

/**
 * Port of the legacy segment block. Display rules follow the VB code:
 * - FltNbr "AVAIL" or empty -> green body, times "AVAIL"
 * - FltNbr Like "MAINT*"      -> orange body, times "MAINT"
 * - anything else (flights, LAYOVER, AOG, TURNAROUND, ...) -> white body,
 *   FltNbr cell uses FltNbrBkClr and time cells use TimeBkClr from data
 * - PAG row is left empty for non-flight rows (no station / GHA)
 */
export function SegmentBlock({
  segment: s,
  mode,
  showPag,
  showBookings,
  highlighted,
}: {
  segment: FlightSegment
  mode: SkedMode
  showPag?: boolean
  showBookings?: boolean
  /** matched by the search field */
  highlighted?: boolean
}) {
  const isUtc = mode === 'utcDay' || mode === 'utcWeek'
  const fltNbr = s.fltNbr.trim()
  let bodyBg: string = segmentColors.normal
  let timeBg = s.timeBkClr || segmentColors.normal
  let timeStart = isUtc ? s.utcStartTime : s.timeStart
  let timeEnd = isUtc ? s.utcEndTime : s.timeEnd

  if (fltNbr === 'AVAIL' || fltNbr === '') {
    bodyBg = timeBg = segmentColors.avail
    timeStart = timeEnd = 'AVAIL'
  } else if (fltNbr.toUpperCase().startsWith('MAINT')) {
    bodyBg = timeBg = segmentColors.maint
    timeStart = timeEnd = 'MAINT'
  }

  const isFlight =
    fltNbr !== 'AVAIL' &&
    fltNbr !== 'TBA' &&
    fltNbr !== '' &&
    s.stnStart.trim() !== '' &&
    s.ghrStart.trim() !== ''

  return (
    <table
      className={cn(
        'min-w-28 shrink-0 border-collapse self-stretch transition-shadow hover:shadow-md',
        highlighted &&
          'animate-[sked-blink_1s_ease-in-out_infinite] outline-2 outline-offset-1 outline-blue-600'
      )}
      style={{ backgroundColor: bodyBg }}
    >
      <tbody>
        <tr>
          <td
            colSpan={2}
            className={cn(cell, 'px-2 font-semibold')}
            style={{ backgroundColor: s.fltNbrBkClr }}
            title={fltNbr}
          >
            {fltNbr}
          </td>
        </tr>
        <tr>
          <td className={cn(cell, 'w-14')}>{s.stnStart}</td>
          <td className={cn(cell, 'w-14')}>{s.stnEnd}</td>
        </tr>

        {mode === 'utcWeek' && (
          <tr>
            <td
              className={cn(cell, 'text-[10px]')}
              style={{ backgroundColor: timeBg }}
            >
              {isFlight ? s.utcStartDate : ''}
            </td>
            <td
              className={cn(cell, 'text-[10px]')}
              style={{ backgroundColor: timeBg }}
            >
              {isFlight ? s.utcEndDate : ''}
            </td>
          </tr>
        )}

        <tr>
          <td className={cell} style={{ backgroundColor: timeBg }}>
            {timeStart}
          </td>
          <td className={cell} style={{ backgroundColor: timeBg }}>
            {timeEnd}
          </td>
        </tr>

        {mode === 'utcDay' && <ActualRow segment={s} />}

        <tr>
          <td className={cell}>{s.ghrStart}</td>
          <td className={cell}>{s.ghrEnd}</td>
        </tr>

        {showPag && (
          <tr>
            <td
              colSpan={2}
              className={cn(cell, 'h-12 align-top', showBookings && 'h-36')}
            >
              {isFlight && (
                <PagUtilization
                  pag={s.pag}
                  maxPAG={s.maxPAG}
                  bookings={showBookings ? s.bookings : undefined}
                />
              )}
            </td>
          </tr>
        )}
      </tbody>
    </table>
  )
}

function ActualRow({ segment: s }: { segment: FlightSegment }) {
  const status = atdStatus(s.utcStartTime, s.atd)
  return (
    <tr>
      {status === 'delayed' ? (
        <td
          className={cn(cell, 'h-auto text-white')}
          style={{ backgroundColor: segmentColors.delayed }}
        >
          {s.atd}
          <div className='text-[10px] leading-tight'>
            ({s.depDelayCode})
            <br />
            {s.depRemarks}
          </div>
        </td>
      ) : (
        <td
          className={cell}
          style={{
            backgroundColor:
              status === 'ontime' ? segmentColors.onTime : undefined,
          }}
        >
          {s.atd}
        </td>
      )}
      {s.ata !== '00:00' ? (
        <td
          className={cn(cell, 'h-auto')}
          style={{ backgroundColor: segmentColors.onTime }}
        >
          {s.ata}
          <div className='text-[10px] leading-tight'>
            {s.arrRemarks.toUpperCase()}
          </div>
        </td>
      ) : (
        <td className={cell}>{s.ata}</td>
      )}
    </tr>
  )
}

/** One aircraft-day line: label column, segments, then instruction of the day. */
export function DayRow({
  mode,
  dayNbr,
  date,
  segments,
  showPag,
  showBookings,
  highlight,
}: {
  mode: SkedMode
  dayNbr: string
  date: string
  segments: FlightSegment[]
  showPag?: boolean
  showBookings?: boolean
  /** segment ids matched by the search field */
  highlight?: Set<string>
}) {
  const instruction = segments[segments.length - 1]?.instructionOfTheDay
  return (
    <div className='flex flex-col gap-1'>
      <div className='flex items-stretch gap-1'>
        <DayLabelColumn
          mode={mode}
          dayNbr={dayNbr}
          date={date}
          showPag={showPag}
          showBookings={showBookings}
        />
        {segments.map((s) => (
          <SegmentBlock
            key={s.id}
            segment={s}
            mode={mode}
            showPag={showPag}
            showBookings={showBookings}
            highlighted={highlight?.has(s.id)}
          />
        ))}
      </div>
      {instruction && (
        <p className='text-xs text-muted-foreground'>{instruction}</p>
      )}
    </div>
  )
}
