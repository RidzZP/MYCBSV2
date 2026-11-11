import { useMemo } from 'react'
import { addDays, format } from 'date-fns'
import { bookingCustomers } from '@/features/flight-sked/data/constants'
import {
  formatSkedDate,
  getSegmentsByDate,
} from '@/features/flight-sked/data/flight-segments'
import { initialDrafts } from '@/features/flight-sked/draft-sked/data'
import { initialRequests } from '@/features/flight-sked/request-for-flight/data'
import {
  BarChartMini,
  Kpi,
  ProgressBar,
  SegmentBar,
  StatRow,
  WidgetList,
  WidgetCard,
  fmtNum,
} from './primitives'
import { type WidgetComponents } from './types'

const NIL = '00:00'

/** Today's flights by UTC start date (same rule as Flight Schedule UTC view). */
function useTodayFlights() {
  return useMemo(() => {
    const today = new Date()
    const key = formatSkedDate(today)
    return [
      ...getSegmentsByDate(today),
      ...getSegmentsByDate(addDays(today, 1)),
    ].filter((s) => s.kind === 'flight' && s.utcStartDate === key)
  }, [])
}

function FlightsToday() {
  const flights = useTodayFlights()
  const departed = flights.filter((s) => s.atd !== NIL).length
  const arrived = flights.filter((s) => s.ata !== NIL).length
  return (
    <WidgetCard id='fs-flights-today' to='/flight-sked'>
      <Kpi
        value={flights.length}
        label={`Scheduled flights · ${format(new Date(), 'dd MMM yyyy')} (UTC)`}
      />
      <StatRow
        items={[
          { label: 'Departed', value: departed, tone: 'info' },
          { label: 'Arrived', value: arrived, tone: 'success' },
          {
            label: 'Pending',
            value: flights.length - departed,
            tone: 'muted',
          },
        ]}
      />
    </WidgetCard>
  )
}

function Otp() {
  const flights = useTodayFlights()
  const departed = flights.filter((s) => s.atd !== NIL)
  const delayed = departed.filter((s) => s.depDelayCode).length
  const onTime = departed.length - delayed
  const pct = departed.length ? (onTime / departed.length) * 100 : 0
  const tone = pct >= 85 ? 'success' : pct >= 70 ? 'warning' : 'danger'
  return (
    <WidgetCard id='fs-otp' to='/flight-sked/flight-following'>
      <Kpi
        value={departed.length ? `${fmtNum(pct, 1)}%` : '—'}
        label='Departures within 15 min of STD (today)'
        tone={departed.length ? tone : 'muted'}
      />
      <ProgressBar
        className='mt-3'
        value={onTime}
        max={departed.length}
        tone={tone}
      />
      <StatRow
        items={[
          { label: 'On time', value: onTime, tone: 'success' },
          { label: 'Delayed', value: delayed, tone: 'danger' },
          { label: 'Departed', value: departed.length },
        ]}
      />
    </WidgetCard>
  )
}

function DelayCodes() {
  const data = useMemo(() => {
    // Last 7 days, so the chart is meaningful early in the day too.
    const counts = new Map<string, number>()
    for (let i = 0; i < 7; i++) {
      for (const s of getSegmentsByDate(addDays(new Date(), -i))) {
        if (s.kind !== 'flight' || !s.depDelayCode) continue
        const code = s.depDelayCode.split('/')[0]
        counts.set(code, (counts.get(code) ?? 0) + 1)
      }
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([name, value]) => ({ name, value }))
  }, [])
  return (
    <WidgetCard id='fs-delay-codes' to='/flight-sked/flight-following'>
      <p className='mb-2 text-xs text-muted-foreground'>
        Delayed departures by IATA delay code · last 7 days
      </p>
      {data.length ? (
        <BarChartMini
          data={data}
          series={[{ key: 'value', label: 'Delays' }]}
        />
      ) : (
        <p className='py-10 text-center text-sm text-muted-foreground'>
          No delays recorded.
        </p>
      )}
    </WidgetCard>
  )
}

function PagUtilization() {
  const flights = useTodayFlights()
  const { data, used, capacity } = useMemo(() => {
    const byTail = new Map<string, Record<string, number | string>>()
    let used = 0
    let capacity = 0
    for (const s of flights) {
      const row = byTail.get(s.tailNbr) ?? { name: s.tailNbr }
      for (const c of bookingCustomers) {
        const v = s.pag[c.code] ?? 0
        row[c.code] = Number(row[c.code] ?? 0) + v
        used += v
      }
      capacity += s.maxPAG
      byTail.set(s.tailNbr, row)
    }
    return { data: [...byTail.values()], used, capacity }
  }, [flights])
  return (
    <WidgetCard id='fs-pag-utilization' to='/flight-sked'>
      <p className='mb-2 text-xs text-muted-foreground'>
        PAG booked per aircraft today ·{' '}
        <span className='font-medium text-foreground'>
          {fmtNum(used)} / {fmtNum(capacity)} PAG (
          {capacity ? fmtNum((used / capacity) * 100) : 0}%)
        </span>
      </p>
      <BarChartMini
        data={data}
        stacked
        series={bookingCustomers.map((c) => ({
          key: c.code,
          label: c.name,
          color: c.color,
        }))}
      />
    </WidgetCard>
  )
}

function PendingRequests() {
  const pending = useMemo(
    () =>
      initialRequests.filter(
        (r) => r.status === 'NEW' || r.status === 'PROCESSING'
      ),
    []
  )
  return (
    <WidgetCard id='fs-pending-requests' to='/flight-sked/request'>
      <WidgetList
        empty='No pending flight request.'
        items={pending.map((r) => ({
          key: String(r.id),
          primary: `${r.customer} · ${r.routing}`,
          secondary: `${r.typeOfReq} · ${r.prefDate} · ${r.requestorName}`,
          right: r.status,
          tone: r.status === 'NEW' ? 'info' : 'warning',
        }))}
      />
    </WidgetCard>
  )
}

function DraftStatus() {
  const drafts = initialDrafts
  const pending = drafts.filter((d) => d.approvalStatus === 'Pending').length
  const approved = drafts.filter((d) => d.approvalStatus === 'Approved').length
  const unsubmitted = drafts.length - pending - approved
  return (
    <WidgetCard id='fs-draft-status' to='/flight-sked/draft'>
      <Kpi value={drafts.length} label='Draft schedule versions' />
      <div className='mt-3'>
        <SegmentBar
          items={[
            { label: 'Approved', value: approved, tone: 'success' },
            { label: 'Pending', value: pending, tone: 'warning' },
            { label: 'Draft', value: unsubmitted, tone: 'muted' },
          ]}
        />
      </div>
    </WidgetCard>
  )
}

export const flightSkedWidgets: WidgetComponents = {
  'fs-flights-today': FlightsToday,
  'fs-otp': Otp,
  'fs-delay-codes': DelayCodes,
  'fs-pag-utilization': PagUtilization,
  'fs-pending-requests': PendingRequests,
  'fs-draft-status': DraftStatus,
}
