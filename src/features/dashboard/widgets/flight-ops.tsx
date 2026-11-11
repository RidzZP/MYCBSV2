import { useMemo } from 'react'
import { format, parseISO } from 'date-fns'
import { useFlightOpsStore } from '@/features/flight-ops/data/store'
import {
  BarChartMini,
  Kpi,
  ProgressBar,
  SegmentBar,
  StatRow,
  WidgetCard,
  WidgetList,
  fmtNum,
} from './primitives'
import { type WidgetComponents } from './types'

const todayIso = () => format(new Date(), 'yyyy-MM-dd')
const label = (iso: string) =>
  iso ? format(parseISO(iso), 'dd MMM yyyy') : '—'

/** Legs of today, or of the latest movement date when today has none yet. */
function useOpsDayLegs() {
  const legs = useFlightOpsStore((s) => s.legs)
  return useMemo(() => {
    const today = todayIso()
    const dates = [...new Set(legs.map((l) => l.date))].sort()
    const day = dates.includes(today)
      ? today
      : ([...dates].reverse().find((d) => d <= today) ??
        dates[dates.length - 1] ??
        '')
    return {
      day,
      isToday: day === today,
      legs: legs.filter((l) => l.date === day),
    }
  }, [legs])
}

const dayCaption = (day: string, isToday: boolean) =>
  isToday ? `Today · ${label(day)}` : `Latest movement day · ${label(day)}`

function MovementStatus() {
  const { day, isToday, legs } = useOpsDayLegs()
  const count = (s: string) => legs.filter((l) => l.status === s).length
  return (
    <WidgetCard id='fo-movement-status' to='/flight-ops/flt-movement'>
      <Kpi value={legs.length} label={`Legs · ${dayCaption(day, isToday)}`} />
      <div className='mt-3'>
        <SegmentBar
          items={[
            { label: 'Sched', value: count('SCHEDULED'), tone: 'muted' },
            { label: 'Dep', value: count('DEPARTED'), tone: 'info' },
            { label: 'Arr', value: count('ARRIVED'), tone: 'success' },
            { label: 'Delay', value: count('DELAYED'), tone: 'warning' },
            { label: 'Cnl', value: count('CANCELLED'), tone: 'danger' },
          ]}
        />
      </div>
    </WidgetCard>
  )
}

function BlockHours() {
  const { day, isToday, legs } = useOpsDayLegs()
  const { data, block, flight } = useMemo(() => {
    const byTail = new Map<
      string,
      { name: string; block: number; flight: number }
    >()
    for (const l of legs) {
      const row = byTail.get(l.tailNbr) ?? {
        name: l.tailNbr,
        block: 0,
        flight: 0,
      }
      row.block += l.actualBlockHrs ?? 0
      row.flight += l.actualFltHrs ?? 0
      byTail.set(l.tailNbr, row)
    }
    const data = [...byTail.values()].map((r) => ({
      ...r,
      block: Math.round(r.block * 100) / 100,
      flight: Math.round(r.flight * 100) / 100,
    }))
    return {
      data,
      block: data.reduce((s, r) => s + r.block, 0),
      flight: data.reduce((s, r) => s + r.flight, 0),
    }
  }, [legs])
  return (
    <WidgetCard id='fo-block-hours' to='/flight-ops/flt-movement'>
      <p className='mb-2 text-xs text-muted-foreground'>
        {dayCaption(day, isToday)} ·{' '}
        <span className='font-medium text-foreground'>
          Block {fmtNum(block, 2)} h · Flight {fmtNum(flight, 2)} h
        </span>
      </p>
      <BarChartMini
        data={data}
        series={[
          { key: 'block', label: 'Block hrs' },
          { key: 'flight', label: 'Flight hrs' },
        ]}
      />
    </WidgetCard>
  )
}

function FuelSummary() {
  const { day, isToday, legs } = useOpsDayLegs()
  const withFuel = legs.filter((l) => l.tripFuel != null)
  const trip = withFuel.reduce((s, l) => s + (l.tripFuel ?? 0), 0)
  const uplift = legs.reduce((s, l) => s + (l.fuelUplifted ?? 0), 0)
  const remain = withFuel.length
    ? withFuel.reduce((s, l) => s + (l.remainFuel ?? 0), 0) / withFuel.length
    : 0
  return (
    <WidgetCard id='fo-fuel-summary' to='/flight-ops/flt-movement'>
      <Kpi
        value={`${fmtNum(trip)} kg`}
        label={`Trip fuel · ${dayCaption(day, isToday)}`}
      />
      <StatRow
        items={[
          { label: 'Uplifted (kg)', value: fmtNum(uplift), tone: 'info' },
          { label: 'Avg remain (kg)', value: fmtNum(remain) },
          { label: 'Legs w/ fuel', value: withFuel.length, tone: 'muted' },
        ]}
      />
    </WidgetCard>
  )
}

function EodrApproval() {
  const odrs = useFlightOpsStore((s) => s.odrs)
  const approved = odrs.filter((o) => o.isApproved).length
  const checked = odrs.filter((o) => o.isChecked).length
  const done = odrs.filter((o) => o.isApproved && o.isChecked).length
  return (
    <WidgetCard id='fo-eodr-approval' to='/flight-ops/e-odr'>
      <Kpi
        value={`${done}/${odrs.length}`}
        label='eODR approved by captain & checked by FOO'
        tone={done === odrs.length ? 'success' : 'warning'}
      />
      <ProgressBar
        className='mt-3'
        value={done}
        max={odrs.length}
        tone='success'
      />
      <StatRow
        items={[
          { label: 'Approved', value: approved, tone: 'success' },
          { label: 'FOO checked', value: checked, tone: 'info' },
          {
            label: 'Exceed duty',
            value: odrs.filter((o) => o.isExceedDutyHour).length,
            tone: 'danger',
          },
        ]}
      />
    </WidgetCard>
  )
}

function MissingEodr() {
  const legs = useFlightOpsStore((s) => s.legs)
  const odrs = useFlightOpsStore((s) => s.odrs)
  const { missing, month } = useMemo(() => {
    const keys = new Set(
      odrs.map((o) => `${o.fltNbr.replace(/\s/g, '')}|${o.fltDate}`)
    )
    // Same rule as the Missing eODR page, for the latest month with legs.
    const month =
      [...new Set(legs.map((l) => l.date.slice(0, 7)))].sort().pop() ?? ''
    const missing = legs.filter(
      (l) =>
        l.date.startsWith(month) &&
        l.status === 'ARRIVED' &&
        !keys.has(`${l.fltNbr.replace(/\s/g, '')}|${l.date}`)
    )
    return { missing, month }
  }, [legs, odrs])
  return (
    <WidgetCard id='fo-missing-eodr' to='/flight-ops/missing-eodr'>
      <Kpi
        value={missing.length}
        label={`Arrived legs without eODR · ${
          month ? format(parseISO(`${month}-01`), 'MMM yyyy') : '—'
        }`}
        tone={missing.length ? 'danger' : 'success'}
      />
      {missing.length > 0 && (
        <p className='mt-3 truncate border-t pt-3 text-xs text-muted-foreground'>
          {missing
            .slice(0, 4)
            .map((l) => `${l.fltNbr} ${l.depStn}-${l.arrStn}`)
            .join(' · ')}
          {missing.length > 4 && ` +${missing.length - 4}`}
        </p>
      )}
    </WidgetCard>
  )
}

function CpdPayment() {
  const cpd = useFlightOpsStore((s) => s.cpdRecords)
  const by = (s: string) => cpd.filter((r) => r.status === s)
  const unpaid = cpd
    .filter((r) => r.status !== 'PAID')
    .reduce((s, r) => s + r.perDiemAmount, 0)
  const currency = cpd[0]?.currency ?? ''
  return (
    <WidgetCard id='fo-cpd-payment' to='/flight-ops/cpd'>
      <Kpi
        value={`${currency} ${fmtNum(unpaid)}`}
        label='Per diem not yet paid'
        tone={unpaid ? 'warning' : 'success'}
      />
      <StatRow
        items={[
          { label: 'Pending', value: by('PENDING').length, tone: 'warning' },
          { label: 'Approved', value: by('APPROVED').length, tone: 'info' },
          { label: 'Paid', value: by('PAID').length, tone: 'success' },
        ]}
      />
    </WidgetCard>
  )
}

const mvtType = { dep: 'DEP', arr: 'ARR', dla: 'DLA' } as const

function MvtLog() {
  const logs = useFlightOpsStore((s) => s.mvtLogs)
  const sorted = useMemo(
    () => [...logs].sort((a, b) => b.at.localeCompare(a.at)),
    [logs]
  )
  return (
    <WidgetCard id='fo-mvt-log' to='/flight-ops/flt-movement-text'>
      <WidgetList
        empty='No movement message sent yet.'
        items={sorted.map((l) => {
          const lines = l.message.split('\n')
          // flight line is line 3 for DEP/ARR, line 2 for DLA
          const flight = (l.type === 'dla' ? lines[1] : lines[2]) ?? ''
          return {
            key: String(l.id),
            primary: `${mvtType[l.type]} · ${flight}`,
            secondary: `${format(parseISO(l.at), 'dd MMM yyyy HH:mm')} UTC`,
            right: l.status,
            tone: l.status === 'Success' ? 'success' : 'danger',
          }
        })}
      />
    </WidgetCard>
  )
}

export const flightOpsWidgets: WidgetComponents = {
  'fo-movement-status': MovementStatus,
  'fo-block-hours': BlockHours,
  'fo-fuel-summary': FuelSummary,
  'fo-eodr-approval': EodrApproval,
  'fo-missing-eodr': MissingEodr,
  'fo-cpd-payment': CpdPayment,
  'fo-mvt-log': MvtLog,
}
