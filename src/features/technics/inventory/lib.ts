import {
  addDays,
  addMonths,
  addWeeks,
  addYears,
  differenceInCalendarDays,
  format,
  isValid,
  parseISO,
  startOfDay,
} from 'date-fns'
import { newId } from '../data/mock'
import { ALL_STATIONS, STATION_SCOPED } from '../data/permissions'
import { currentStaff, historyEntry, type TechnicsState } from '../data/store'
import { type CalibUom, type Part, type TypeCode } from '../data/types'

/** Mutations return the slices that changed (store.update). */
export type Mutation = (s: TechnicsState) => Partial<TechnicsState>

export const PAGE_SIZE = 20
export const fmtDate = (iso: string) =>
  iso && isValid(parseISO(iso)) ? format(parseISO(iso), 'dd MMM yyyy') : '-'
export const todayIso = () => format(new Date(), 'yyyy-MM-dd')

export function isInstalled(p: Part, s: Pick<TechnicsState, 'states'>) {
  const code = s.states.find((x) => x.id === p.stateId)?.code
  return p.type === 'ROT' && code === 'INS'
}

/** Next calibration due = last calibrated + interval (Tools & Assets). */
export function nextCalibration(p: Part) {
  if (!p.lastCalibrated || !p.calibInterval) return null
  const d = parseISO(p.lastCalibrated)
  const add: Record<CalibUom, (d: Date, n: number) => Date> = {
    DAYS: addDays,
    WEEKS: addWeeks,
    MONTHS: addMonths,
    YEARS: addYears,
  }
  return add[p.calibUom](d, p.calibInterval)
}

/** Days until a date (negative = overdue / expired). */
export const daysUntil = (d: Date) =>
  differenceInCalendarDays(startOfDay(d), startOfDay(new Date()))

/** Staff able to accept at a station (assigned, or All Stations role). */
export function stationHasReceiver(s: TechnicsState, stationId: string) {
  return s.staffAccess.some((a) => {
    const r = s.roles.find((x) => x.id === a.roleId && x.isActive)
    if (!r) return false
    return (
      r.permissions.includes(ALL_STATIONS) ||
      (r.permissions.includes(STATION_SCOPED) &&
        a.stationIds.includes(stationId))
    )
  })
}

const patchPart = (s: TechnicsState, id: string, patch: Partial<Part>) =>
  s.parts.map((p) =>
    p.id === id ? { ...p, ...patch, updatedAt: new Date().toISOString() } : p
  )

const stateId = (s: TechnicsState, code: string) =>
  s.states.find((x) => x.code === code)?.id ?? ''
const subStateId = (s: TechnicsState, code: string) =>
  s.subStates.find((x) => x.code === code)?.id ?? ''

// ------------------------------------------------------------- mutations

export function savePart(part: Part, isNew: boolean): Mutation {
  return (s) => {
    const p = { ...part, updatedAt: new Date().toISOString() }
    const stateName = s.states.find((x) => x.id === p.stateId)?.name ?? ''
    return {
      parts: isNew
        ? [p, ...s.parts]
        : s.parts.map((x) => (x.id === p.id ? p : x)),
      history: [
        ...s.history,
        historyEntry(
          p,
          s.stations,
          isNew ? 'Created' : 'Updated',
          stateName,
          isNew ? 'New stock registration' : 'Specifications updated'
        ),
      ],
    }
  }
}

export function requestRelocate(
  part: Part,
  targetStationId: string,
  qty: number,
  date: string
): Mutation {
  return (s) => {
    const target = s.stations.find((x) => x.id === targetStationId)
    const req = {
      id: newId('RR'),
      targetStationId,
      qty,
      requestedAt: parseISO(date).toISOString(),
      requestedBy: currentStaff.name,
    }
    return {
      parts: patchPart(s, part.id, { pendingRelocate: req }),
      history: [
        ...s.history,
        historyEntry(
          part,
          s.stations,
          'Relocate Request',
          'Relocation In Process',
          `Relocate requested to ${target?.name} (Qty: ${qty}). Waiting for target station acceptance.`
        ),
      ],
    }
  }
}

/**
 * AcceptRelocate: whole record moves; a partial consumable quantity is split
 * off and merged into an existing stock row at the target location.
 */
export function acceptRelocate(
  part: Part,
  mainLocationId: string,
  subLocationId: string
): Mutation {
  return (s) => {
    const req = part.pendingRelocate!
    const target = s.stations.find((x) => x.id === req.targetStationId)
    const from = s.stations.find((x) => x.id === part.stationId)?.name
    const loc = {
      stationId: req.targetStationId,
      mainLocationId,
      subLocationId,
    }
    let parts: Part[]
    if (part.type !== 'CON' || req.qty >= part.qty) {
      parts = patchPart(s, part.id, { ...loc, pendingRelocate: null })
    } else {
      const existing = s.parts.find(
        (p) =>
          !p.unused &&
          p.id !== part.id &&
          p.type === 'CON' &&
          p.partNbr === part.partNbr &&
          p.stateId === part.stateId &&
          p.stationId === loc.stationId &&
          p.mainLocationId === loc.mainLocationId &&
          p.subLocationId === loc.subLocationId
      )
      parts = patchPart(s, part.id, {
        qty: part.qty - req.qty,
        pendingRelocate: null,
      })
      parts = existing
        ? parts.map((p) =>
            p.id === existing.id
              ? {
                  ...p,
                  qty: p.qty + req.qty,
                  updatedAt: new Date().toISOString(),
                }
              : p
          )
        : [
            {
              ...part,
              ...loc,
              id: newId('PT'),
              qty: req.qty,
              pendingRelocate: null,
              updatedAt: new Date().toISOString(),
            },
            ...parts,
          ]
    }
    return {
      parts,
      history: [
        ...s.history,
        historyEntry(
          { ...part, stationId: req.targetStationId },
          s.stations,
          'Relocated',
          'Relocation Accepted',
          `Relocated from ${from} to ${target?.name} (Qty: ${req.qty}).`
        ),
      ],
    }
  }
}

export function rejectRelocate(part: Part, reason: string): Mutation {
  return (s) => ({
    parts: patchPart(s, part.id, { pendingRelocate: null }),
    history: [
      ...s.history,
      historyEntry(
        part,
        s.stations,
        'Relocate Rejected',
        'Relocation Rejected',
        reason || 'Rejected by target station'
      ),
    ],
  })
}

export function removePart(
  part: Part,
  action: 'SCRAPPED' | 'EXCHANGED',
  remarks: string
): Mutation {
  return (s) => ({
    parts: patchPart(s, part.id, {
      unused: true,
      deactivation: action,
      stateId: stateId(s, 'USV') || part.stateId,
      remarks,
      pendingRelocate: null,
    }),
    history: [
      ...s.history,
      historyEntry(
        part,
        s.stations,
        action === 'SCRAPPED' ? 'Scrapped' : 'Exchanged',
        'Unserviceable',
        remarks
      ),
    ],
  })
}

export function installPart(
  part: Part,
  acReg: string,
  by: string,
  date: string
): Mutation {
  return (s) => ({
    parts: patchPart(s, part.id, {
      stateId: stateId(s, 'INS'),
      subStateId: '',
      liveAcReg: acReg,
      liveBy: by,
      liveDate: date,
    }),
    history: [
      ...s.history,
      historyEntry(
        part,
        s.stations,
        'Installed',
        'Installed',
        `Installed on ${acReg} by ${by}`
      ),
    ],
  })
}

/** UninstallPart: returns to a station as Unserviceable / As Removed. */
export function uninstallPart(
  part: Part,
  loc: { stationId: string; mainLocationId: string; subLocationId: string },
  date: string
): Mutation {
  return (s) => {
    const moved = { ...part, ...loc }
    return {
      parts: patchPart(s, part.id, {
        ...loc,
        stateId: stateId(s, 'USV') || part.stateId,
        subStateId: subStateId(s, 'AR'),
        liveAcReg: '',
        liveBy: '',
        liveDate: '',
      }),
      history: [
        ...s.history,
        historyEntry(
          moved,
          s.stations,
          'Uninstalled',
          'Unserviceable',
          `Removed from ${part.liveAcReg} on ${fmtDate(date)}`
        ),
      ],
    }
  }
}

export function stockIn(
  part: Part,
  qty: number,
  vendorId: string,
  remarks: string
): Mutation {
  return (s) => ({
    parts: patchPart(s, part.id, {
      qty: part.qty + qty,
      vendorId: vendorId || part.vendorId,
    }),
    history: [
      ...s.history,
      historyEntry(
        part,
        s.stations,
        'Parts In',
        'Stock In',
        `+${qty} received. ${remarks}`.trim()
      ),
    ],
  })
}

export function issueOut(
  part: Part,
  acReg: string,
  qty: number,
  date: string,
  by: string,
  remarks: string
): Mutation {
  return (s) => ({
    parts: patchPart(s, part.id, {
      qty: part.qty - qty,
      usedToAircraft: acReg,
      usedDate: date,
      usedBy: by,
    }),
    history: [
      ...s.history,
      historyEntry(
        part,
        s.stations,
        'Parts Out',
        'Issued',
        `-${qty} issued to ${acReg}${by ? ` by ${by}` : ''}. ${remarks}`.trim()
      ),
    ],
  })
}

export function saveAlternates(
  type: TypeCode,
  mainPartNbr: string,
  alts: string[]
): Mutation {
  return (s) => ({
    alternates: [
      ...s.alternates.filter((a) => a.mainPartNbr !== mainPartNbr),
      ...alts.map((altPartNbr) => ({ mainPartNbr, altPartNbr, type })),
    ],
  })
}
