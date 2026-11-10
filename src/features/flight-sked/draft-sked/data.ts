import { addDays, format, subDays } from 'date-fns'
import { Faker, en } from '@faker-js/faker'
import { bookingCustomers } from '../data/constants'
import {
  getPeriodStarts,
  getSegmentsByPeriod,
  getVersions,
  parseSkedDate,
} from '../data/flight-segments'
import { type FlightSegment } from '../data/schema'

/** Mirrors [flightSegmentDraftHeader]. */
export type DraftHeader = {
  id: string
  scheduleText: string
  /** Period start / end as Date */
  periodeDate: Date
  periodeEndDate: Date
  version: string
  isDraft: boolean
  isNew: boolean
  uploadDate: Date
  modifiedOn?: Date
  modifiedBy?: string
  modifiedReason?: string
  approvalStatus: 'Approved' | 'Pending' | null
  publisher?: string
  publishedOn?: Date
}

/** Convert generated segments into the schedule text format used by planners. */
export function buildScheduleText(segments: FlightSegment[]) {
  const lines: string[] = []
  let tail = ''
  let day = ''
  for (const s of segments) {
    if (s.tailNbr !== tail) {
      if (tail) lines.push('')
      tail = s.tailNbr
      day = ''
      lines.push(tail)
    }
    if (s.dayNbr !== day) {
      day = s.dayNbr
      const date = parseSkedDate(s.periodStart)
      const dutyDate = addDays(date, Number(day.replace(/\D/g, '')) - 1)
      lines.push(
        `D${day.replace(/\D/g, '')} / ${format(dutyDate, 'MMMM d, yyyy').toUpperCase()}`
      )
    }
    if (s.kind === 'maint' || s.kind === 'layover' || s.kind === 'turnaround') {
      lines.push(`${s.flightIndex} ${s.fltNbr}`)
    } else if (s.kind === 'avail') {
      lines.push(`${s.flightIndex} LAYOVER AT ${s.stnStart}`)
    } else if (s.kind === 'flight') {
      const top = bookingCustomers
        .map((c) => ({ c, v: s.pag[c.code] }))
        .sort((a, b) => b.v - a.v)[0]
      const re = top.v > 0 ? ` RE: ${top.c.name} LG:[${top.c.legendCode}]` : ''
      lines.push(
        `${s.flightIndex} ${s.fltNbr} ${s.stnStart} ${s.stnEnd} ${s.timeStart.replace(':', '')}/${s.timeEnd.replace(':', '')} ${s.ghrStart}/${s.ghrEnd}${re}`
      )
    }
  }
  return lines.join('\n')
}

const f = new Faker({ locale: [en] })
f.seed(777)

const planners = ['Rina Planner', 'Agus Scheduler', 'Dewi Ops', 'Budi Network']

function buildDrafts(): DraftHeader[] {
  const drafts: DraftHeader[] = []
  // periods: next week .. 6 weeks back (index 3 == current week)
  const periods = getPeriodStarts().slice(3, 11)
  periods.forEach((period, pi) => {
    const versions = [...getVersions(period)].reverse() // oldest first
    versions.forEach((version, vi) => {
      const start = parseSkedDate(period)
      const isLatest = vi === versions.length - 1
      const uploadDate = subDays(start, 10 - vi * 2)
      // newest period's latest version is still a draft
      const isDraft = pi <= 1 && isLatest
      const approved = isDraft
        ? pi === 0
          ? 'Approved'
          : 'Pending'
        : 'Approved'
      drafts.push({
        id: f.string.uuid(),
        scheduleText: buildScheduleText(getSegmentsByPeriod(period, version)),
        periodeDate: start,
        periodeEndDate: addDays(start, 6),
        version,
        isDraft,
        isNew: vi === 0,
        uploadDate,
        modifiedOn: vi === 0 ? undefined : uploadDate,
        modifiedBy: vi === 0 ? undefined : f.helpers.arrayElement(planners),
        modifiedReason:
          vi === 0
            ? undefined
            : f.helpers.arrayElement([
                'Retime due to slot change',
                'Added charter flight',
                'Aircraft swap PK-MYD / PK-MYE',
                'Maintenance re-planned',
              ]),
        approvalStatus: approved,
        publisher: isDraft ? undefined : f.helpers.arrayElement(planners),
        publishedOn: isDraft ? undefined : addDays(uploadDate, 1),
      })
    })
  })
  return drafts.sort((a, b) => +b.uploadDate - +a.uploadDate)
}

export const initialDrafts = buildDrafts()
