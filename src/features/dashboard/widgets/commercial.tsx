import { useMemo } from 'react'
import { addDays, format, isValid, startOfDay } from 'date-fns'
import { useUsedPag } from '@/features/commercial/allotments/components/use-period-tail'
import { calculateShipmentAmount } from '@/features/commercial/data/calc'
import {
  AWB_FREE_UNUSED_STATUSES,
  AWB_UNUSED_STATUSES,
  currencyName,
  fsuCodes,
} from '@/features/commercial/data/constants'
import { getFlightsByDate } from '@/features/commercial/data/mock'
import { type Booking } from '@/features/commercial/data/schema'
import { useCommercialStore } from '@/features/commercial/data/store'
import {
  docStatus,
  docStatusRank,
  docStatusText,
} from '@/features/commercial/partners/lib'
import { parseSkedDate } from '@/features/flight-sked/data/flight-segments'
import {
  BarChartMini,
  Kpi,
  ProgressBar,
  StatRow,
  WidgetCard,
  WidgetList,
  fmtNum,
} from './primitives'
import { type WidgetComponents } from './types'

const DAY = 86_400_000

/** Flight date (leg 1) as a day number relative to today; NaN if invalid. */
function dayOffset(b: Booking, today: number) {
  const d = parseSkedDate(b.fltDate1)
  return isValid(d) ? Math.round((startOfDay(d).getTime() - today) / DAY) : NaN
}

const todayStart = () => startOfDay(new Date()).getTime()

/** Live bookings flying today … today + 7 days. */
function useUpcomingBookings() {
  const bookings = useCommercialStore((s) => s.bookings)
  return useMemo(() => {
    const today = todayStart()
    return bookings
      .filter((b) => !b.deleted)
      .map((b) => ({ b, offset: dayOffset(b, today) }))
      .filter(({ offset }) => offset >= 0 && offset <= 7)
  }, [bookings])
}

/* ------------------------------------------------------ bookings summary */

function BookingsSummary() {
  const rows = useUpcomingBookings()
  const s = useMemo(
    () => ({
      total: rows.length,
      today: rows.filter((r) => r.offset === 0).length,
      confirmed: rows.filter((r) => r.b.statusId === 3).length,
      tentative: rows.filter((r) => r.b.statusId === 1).length,
    }),
    [rows]
  )
  return (
    <WidgetCard id='co-bookings-summary' to='/commercial/bookings'>
      <Kpi value={s.total} label='Bookings · next 7 days' />
      <StatRow
        items={[
          { label: 'Today', value: s.today, tone: 'info' },
          { label: 'Confirmed', value: s.confirmed, tone: 'success' },
          { label: 'Tentative', value: s.tentative, tone: 'warning' },
        ]}
      />
    </WidgetCard>
  )
}

/* ------------------------------------------------------ weight & volume */

function BookedWeight() {
  const rows = useUpcomingBookings()
  const s = useMemo(
    () =>
      rows.reduce(
        (acc, { b }) => ({
          weight: acc.weight + b.weight,
          volume: acc.volume + b.volume,
          pag: acc.pag + b.estPag,
          chargeable: acc.chargeable + b.rates.chargeableWgt,
        }),
        { weight: 0, volume: 0, pag: 0, chargeable: 0 }
      ),
    [rows]
  )
  return (
    <WidgetCard id='co-booked-weight' to='/commercial/bookings'>
      <Kpi
        value={`${fmtNum(s.weight)} kg`}
        label='Gross weight · next 7 days'
      />
      <StatRow
        items={[
          { label: 'Volume (cbm)', value: fmtNum(s.volume, 1) },
          { label: 'Est. PAG', value: fmtNum(s.pag, 1), tone: 'info' },
          { label: 'Chargeable kg', value: fmtNum(s.chargeable) },
        ]}
      />
    </WidgetCard>
  )
}

/* ------------------------------------------------------ revenue */

const REVENUE_DAYS = 14

/**
 * Revenue per flight date for the last 14 days, per currency. A booking
 * counts its posted ShipmentRevenue amount when one exists, otherwise the
 * amount the Shipment Revenue page would pre-fill from the booking rates.
 */
function Revenue() {
  const bookings = useCommercialStore((s) => s.bookings)
  const shipments = useCommercialStore((s) => s.shipmentRevenues)
  const { data, currencies, totals } = useMemo(() => {
    const today = todayStart()
    const posted = new Map<number, { amount: number; currencyId: number }>()
    for (const r of shipments)
      if (!r.deleted && r.bookingId !== null)
        posted.set(r.bookingId, { amount: r.amount, currencyId: r.currencyId })

    const days = Array.from({ length: REVENUE_DAYS }, (_, i) =>
      addDays(today, i - REVENUE_DAYS + 1)
    )
    const byDay = days.map(
      (d) => ({ name: format(d, 'dd MMM') }) as Record<string, string | number>
    )
    const totals: Record<string, number> = {}
    for (const b of bookings) {
      if (b.deleted) continue
      const offset = dayOffset(b, today)
      const idx = offset + REVENUE_DAYS - 1
      if (Number.isNaN(offset) || idx < 0 || idx >= REVENUE_DAYS) continue
      const p = posted.get(b.id)
      const amount =
        p?.amount ??
        calculateShipmentAmount({
          grossWgt: b.weight,
          chargeableWgt: b.rates.chargeableWgt,
          rate: b.rates.rate,
          fsc: b.rates.fsc,
          priority: b.rates.priority,
          awbFee: b.rates.awbFee,
          dgFee: b.rates.dgFee,
          otherFee: b.rates.otherFee,
        })
      const cur = currencyName(p?.currencyId ?? b.rates.currencyId)
      byDay[idx][cur] = Math.round(((byDay[idx][cur] as number) ?? 0) + amount)
      totals[cur] = (totals[cur] ?? 0) + amount
    }
    const currencies = Object.keys(totals).sort()
    for (const row of byDay) for (const c of currencies) row[c] ??= 0
    return { data: byDay, currencies, totals }
  }, [bookings, shipments])

  return (
    <WidgetCard id='co-revenue' to='/commercial/shipment-revenue'>
      <div className='mb-3 flex flex-wrap gap-x-6 gap-y-1'>
        {currencies.map((c) => (
          <Kpi
            key={c}
            value={`${c} ${fmtNum(totals[c])}`}
            label={`Last ${REVENUE_DAYS} days`}
            className='[&>div:first-child]:text-2xl'
          />
        ))}
        {currencies.length === 0 && (
          <Kpi value='0' label={`Last ${REVENUE_DAYS} days`} />
        )}
      </div>
      <BarChartMini
        data={data}
        stacked
        series={currencies.map((c) => ({ key: c, label: c }))}
      />
    </WidgetCard>
  )
}

/* ------------------------------------------------------ top customers */

function TopCustomers() {
  const bookings = useCommercialStore((s) => s.bookings)
  const top = useMemo(() => {
    const map = new Map<string, { weight: number; count: number }>()
    for (const b of bookings) {
      if (b.deleted) continue
      const c = map.get(b.customerName) ?? { weight: 0, count: 0 }
      c.weight += b.weight
      c.count++
      map.set(b.customerName, c)
    }
    return [...map.entries()]
      .map(([name, v]) => ({ name, ...v }))
      .sort((a, b) => b.weight - a.weight)
      .slice(0, 6)
  }, [bookings])
  const max = top[0]?.weight ?? 0

  return (
    <WidgetCard id='co-top-customers' to='/commercial/bookings'>
      {top.length === 0 ? (
        <p className='py-6 text-center text-sm text-muted-foreground'>
          No bookings yet.
        </p>
      ) : (
        <ul className='space-y-3'>
          {top.map((c, i) => (
            <li key={c.name} className='space-y-1'>
              <div className='flex items-baseline gap-2 text-sm'>
                <span className='w-4 text-xs text-muted-foreground tabular-nums'>
                  {i + 1}.
                </span>
                <span className='min-w-0 flex-1 truncate font-medium'>
                  {c.name}
                </span>
                <span className='text-xs text-muted-foreground tabular-nums'>
                  {c.count} bkg ·{' '}
                  <span className='font-semibold text-foreground'>
                    {fmtNum(c.weight)} kg
                  </span>
                </span>
              </div>
              <ProgressBar
                value={c.weight}
                max={max}
                tone={i === 0 ? 'info' : 'default'}
                className='ms-6 w-auto'
              />
            </li>
          ))}
        </ul>
      )}
    </WidgetCard>
  )
}

/* ------------------------------------------------------ allotment usage */

function AllotmentUsage() {
  const allotments = useCommercialStore((s) => s.allotments)
  const usedPag = useUsedPag()
  const items = useMemo(() => {
    const today = todayStart()
    const dated = allotments
      .map((a) => ({ a, t: startOfDay(parseSkedDate(a.fltDate)).getTime() }))
      .filter((x) => !Number.isNaN(x.t))
      .sort((x, y) => x.t - y.t)
    const upcoming = dated.filter((x) => x.t >= today)
    // nothing ahead yet: show the most recent ones instead
    const pick = upcoming.length ? upcoming : dated.slice(-6).reverse()
    return pick.map(({ a }) => {
      const allotted = Object.values(a.qty).reduce((s, n) => s + n, 0)
      const used = usedPag(a.fltNbr, a.fltDate)
      const ratio = allotted ? used / allotted : 0
      return {
        key: a.key,
        primary: `${a.fltNbr} · ${a.stnStart}`,
        secondary: format(parseSkedDate(a.fltDate), 'EEE dd MMM yyyy'),
        right: `${fmtNum(used, 1)} / ${allotted} PAG`,
        tone:
          ratio > 1
            ? ('danger' as const)
            : ratio >= 0.85
              ? ('warning' as const)
              : ('success' as const),
      }
    })
  }, [allotments, usedPag])

  return (
    <WidgetCard id='co-allotment-usage' to='/commercial/allotments'>
      <WidgetList items={items} empty='No allotment set.' />
    </WidgetCard>
  )
}

/* ------------------------------------------------------ orphan bookings */

const ORPHAN_RECENT_DAYS = 10
const publishedCache = new Map<string, Set<string>>()
/** Same rule as the Orphan Bookings page: no published FltNbr1 on FltDate1. */
function isOrphan(b: Booking) {
  const date = b.fltDate1.trim()
  let set = publishedCache.get(date)
  if (!set) {
    const d = parseSkedDate(date)
    set = new Set(
      isValid(d) ? getFlightsByDate(d).map((s) => s.fltNbr.trim()) : []
    )
    publishedCache.set(date, set)
  }
  return !set.has(b.fltNbr1.trim())
}

function OrphanBookings() {
  const bookings = useCommercialStore((s) => s.bookings)
  const s = useMemo(() => {
    const today = todayStart()
    const orphans = bookings.filter((b) => !b.deleted && isOrphan(b))
    return {
      total: orphans.length,
      recent: orphans.filter((b) => dayOffset(b, today) >= -ORPHAN_RECENT_DAYS)
        .length,
      confirmed: orphans.filter((b) => b.statusId === 3).length,
      tentative: orphans.filter((b) => b.statusId === 1).length,
    }
  }, [bookings])
  return (
    <WidgetCard id='co-orphan-bookings' to='/commercial/orphan-bookings'>
      <Kpi
        value={s.total}
        label='Bookings without a published flight'
        tone={s.total ? 'warning' : 'success'}
      />
      <StatRow
        items={[
          { label: `Recent ${ORPHAN_RECENT_DAYS}d`, value: s.recent },
          { label: 'Confirmed', value: s.confirmed, tone: 'success' },
          { label: 'Tentative', value: s.tentative, tone: 'warning' },
        ]}
      />
    </WidgetCard>
  )
}

/* ------------------------------------------------------ AWB stock */

function AwbStock() {
  const awbs = useCommercialStore((s) => s.awbs)
  const s = useMemo(() => {
    const unusedAgent: readonly number[] = AWB_UNUSED_STATUSES
    const unusedFree: readonly number[] = AWB_FREE_UNUSED_STATUSES
    let free = 0
    let agent = 0
    let used = 0
    for (const a of awbs) {
      const isFree = !a.assigned || a.companyId === null
      const unused = isFree
        ? unusedFree.includes(a.status)
        : unusedAgent.includes(a.status)
      if (!unused) used++
      else if (isFree) free++
      else agent++
    }
    return { free, agent, used, unused: free + agent }
  }, [awbs])
  return (
    <WidgetCard id='co-awb-stock' to='/commercial/generate-awb'>
      <Kpi
        value={fmtNum(s.unused)}
        label='Unused AWB numbers'
        tone={s.unused < 50 ? 'warning' : 'default'}
      />
      <StatRow
        items={[
          { label: 'Free pool', value: fmtNum(s.free), tone: 'info' },
          { label: 'With agents', value: fmtNum(s.agent) },
          { label: 'Used', value: fmtNum(s.used), tone: 'muted' },
        ]}
      />
    </WidgetCard>
  )
}

/* ------------------------------------------------------ AWB pipeline */

/** Latest FSU status of every AWB, counted in FSU order. */
function AwbPipeline() {
  const history = useCommercialStore((s) => s.awbHistory)
  const { data, total } = useMemo(() => {
    const latest = new Map<string, { id: number; code: string }>()
    for (const h of history) {
      const cur = latest.get(h.awb)
      if (!cur || h.id > cur.id)
        latest.set(h.awb, { id: h.id, code: h.fsuCode })
    }
    const counts = new Map<string, number>()
    for (const { code } of latest.values())
      counts.set(code, (counts.get(code) ?? 0) + 1)
    return {
      data: fsuCodes
        .filter((c) => counts.has(c.code))
        .map((c) => ({ name: c.code, value: counts.get(c.code) ?? 0 })),
      total: latest.size,
    }
  }, [history])

  return (
    <WidgetCard id='co-awb-pipeline' to='/commercial/awb-status'>
      <div className='mb-2 text-xs text-muted-foreground'>
        Latest status of{' '}
        <span className='font-semibold text-foreground'>{total}</span> AWB
      </div>
      <BarChartMini data={data} series={[{ key: 'value', label: 'AWB' }]} />
    </WidgetCard>
  )
}

/* ------------------------------------------------------ partner docs */

function PartnerDocsExpiring() {
  const partners = useCommercialStore((s) => s.partners)
  const items = useMemo(
    () =>
      partners
        .filter((p) => !p.deleted)
        .flatMap((p) => p.documents.map((d) => ({ p, d, st: docStatus(d) })))
        .filter(({ st }) => st.status !== 'Active')
        .sort(
          (a, b) =>
            docStatusRank[a.st.status] - docStatusRank[b.st.status] ||
            (a.st.status === 'Expired'
              ? b.st.days - a.st.days
              : a.st.days - b.st.days)
        )
        .map(({ p, d, st }) => ({
          key: `${p.id}-${d.id}`,
          primary: p.companyName,
          secondary: `${d.documentType} · ${d.documentNumber}`,
          right: docStatusText(d),
          tone:
            st.status === 'Expired'
              ? ('danger' as const)
              : ('warning' as const),
        })),
    [partners]
  )
  return (
    <WidgetCard id='co-partner-docs-expiring' to='/commercial/partners'>
      <WidgetList items={items} empty='All partner documents are valid.' />
    </WidgetCard>
  )
}

export const commercialWidgets: WidgetComponents = {
  'co-bookings-summary': BookingsSummary,
  'co-booked-weight': BookedWeight,
  'co-revenue': Revenue,
  'co-top-customers': TopCustomers,
  'co-allotment-usage': AllotmentUsage,
  'co-orphan-bookings': OrphanBookings,
  'co-awb-stock': AwbStock,
  'co-awb-pipeline': AwbPipeline,
  'co-partner-docs-expiring': PartnerDocsExpiring,
}
