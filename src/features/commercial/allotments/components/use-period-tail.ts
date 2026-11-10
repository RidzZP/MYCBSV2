import { useMemo, useState } from 'react'
import {
  formatSkedDate,
  getPeriodStart,
  parseSkedDate,
} from '@/features/flight-sked/data/flight-segments'
import { type FlightSegment } from '@/features/flight-sked/data/schema'
import { getFlightsByPeriod, getPeriodStarts } from '../../data/mock'
import { useCommercialStore } from '../../data/store'

/** Legacy flight-row filter: drop AVAIL / MAINT / CREW and blank stations. */
const isAllotable = (s: FlightSegment) =>
  !/^(AVAIL|MAINT|CREW)/i.test(s.fltNbr) && !!s.stnStart && !!s.stnEnd

/**
 * Period Start + Select Tail state shared by Allotments and Post Revenue.
 * Defaults to the current week's period and the first tail of that period.
 */
export function usePeriodTail() {
  const periods = useMemo(() => getPeriodStarts(), [])
  const [period, setPeriodState] = useState(() =>
    formatSkedDate(getPeriodStart(new Date()))
  )
  const [tailChoice, setTail] = useState('')

  const periodFlights = useMemo(
    () => getFlightsByPeriod(period).filter(isAllotable),
    [period]
  )
  const tails = useMemo(
    () =>
      [...new Set(periodFlights.map((s) => s.tailNbr))].filter(
        (t) => !/TAIL/i.test(t)
      ),
    [periodFlights]
  )
  const tail = tails.includes(tailChoice) ? tailChoice : (tails[0] ?? '')

  const flights = useMemo(
    () =>
      periodFlights
        .filter((s) => s.tailNbr === tail)
        .sort(
          (a, b) =>
            parseSkedDate(a.startDate).getTime() -
              parseSkedDate(b.startDate).getTime() ||
            a.dayNbr.localeCompare(b.dayNbr) ||
            a.timeStart.localeCompare(b.timeStart)
        ),
    [periodFlights, tail]
  )

  const setPeriod = (p: string) => {
    setPeriodState(p)
    setTail('')
  }

  return { periods, period, setPeriod, tails, tail, setTail, flights }
}

/** Î£ estimated PAG of live bookings per flight (leg 1 or leg 2). */
export function useUsedPag() {
  const bookings = useCommercialStore((s) => s.bookings)
  return useMemo(() => {
    const map = new Map<string, number>()
    const add = (flt: string, date: string, pag: number) => {
      if (!flt || !date) return
      const k = `${flt}|${date}`
      map.set(k, (map.get(k) ?? 0) + pag)
    }
    for (const b of bookings) {
      if (b.deleted) continue
      add(b.fltNbr1, b.fltDate1, b.estPag)
      add(b.fltNbr2, b.fltDate2, b.estPag)
    }
    return (flt: string, date: string) =>
      Math.round((map.get(`${flt}|${date}`) ?? 0) * 100) / 100
  }, [bookings])
}
