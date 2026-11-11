import { useMemo } from 'react'
import { format, parseISO, subDays } from 'date-fns'
import {
  ISO_DATE,
  licenseState,
  todayIso,
} from '@/features/dispatcher/data/logic'
import {
  buildMonitor,
  driverStatusLabel,
} from '@/features/dispatcher/data/monitor'
import { useDispatcherStore } from '@/features/dispatcher/data/store'
import {
  type Pickup,
  type TransportMode,
  transportModeLabel,
} from '@/features/dispatcher/data/types'
import {
  DonutMini,
  Kpi,
  type ListItem,
  StatRow,
  WidgetCard,
  WidgetList,
} from './primitives'
import { type WidgetComponents } from './types'

/** Pickups of published (not deleted) schedules. */
function useAllPickups(): Pickup[] {
  const schedules = useDispatcherStore((s) => s.schedules)
  return useMemo(
    () => schedules.filter((s) => !s.deleted).flatMap((s) => s.pickups),
    [schedules]
  )
}

function PickupsToday() {
  const pickups = useAllPickups()
  const today = todayIso()
  const mine = pickups.filter((p) => p.pickupAt.slice(0, 10) === today)
  const count = (st: Pickup['status']) =>
    mine.filter((p) => p.status === st).length
  return (
    <WidgetCard id='dp-pickups-today' to='/dispatcher/schedule'>
      <Kpi value={mine.length} label='Crew pickups today' />
      <StatRow
        items={[
          { label: 'Planned', value: count('PLANNED'), tone: 'info' },
          { label: 'Completed', value: count('COMPLETED'), tone: 'success' },
          { label: 'Cancelled', value: count('CANCELLED'), tone: 'danger' },
        ]}
      />
    </WidgetCard>
  )
}

const modeColors: Record<TransportMode, string> = {
  COMPANY: 'var(--chart-2)',
  GRAB: 'var(--chart-1)',
  SELF: 'var(--chart-5)',
}

function TransportMode() {
  const pickups = useAllPickups()
  const data = useMemo(() => {
    const from = format(subDays(new Date(), 6), ISO_DATE)
    const to = todayIso()
    const recent = pickups.filter((p) => {
      const d = p.pickupAt.slice(0, 10)
      return p.status !== 'CANCELLED' && d >= from && d <= to
    })
    return (Object.keys(transportModeLabel) as TransportMode[]).map((m) => ({
      name: transportModeLabel[m],
      value: recent.filter((p) => p.mode === m).length,
      color: modeColors[m],
    }))
  }, [pickups])
  return (
    <WidgetCard id='dp-transport-mode' to='/dispatcher/schedule'>
      <DonutMini data={data} centerLabel='last 7 days' />
    </WidgetCard>
  )
}

function UnitAvailability() {
  const units = useDispatcherStore((s) => s.units)
  const count = (st: string) => units.filter((u) => u.status === st).length
  const fleet = units.filter((u) => !u.isDeleted).length
  return (
    <WidgetCard id='dp-unit-availability' to='/dispatcher/units'>
      <Kpi
        value={count('AVAILABLE')}
        label={`of ${fleet} units available`}
        tone='success'
      />
      <StatRow
        items={[
          { label: 'In use', value: count('IN_USE'), tone: 'info' },
          {
            label: 'Maintenance',
            value: count('MAINTENANCE'),
            tone: 'warning',
          },
          { label: 'Inactive', value: count('INACTIVE'), tone: 'muted' },
        ]}
      />
    </WidgetCard>
  )
}

function DriverDuty() {
  const store = useDispatcherStore()
  const items = useMemo<ListItem[]>(() => {
    const today = todayIso()
    const rows = buildMonitor({
      start: today,
      end: today,
      drivers: store.drivers,
      units: store.units,
      assignments: store.assignments,
      schedules: store.schedules,
      reports: store.reports,
      maxDutyHours: store.settings.maxDutyHours,
    })
    return rows
      .filter((r) => r.status !== 'INACTIVE')
      .sort(
        (a, b) =>
          Number(b.needsRest) - Number(a.needsRest) ||
          Number(b.status === 'ON_DUTY') - Number(a.status === 'ON_DUTY') ||
          a.driver.driverName.localeCompare(b.driver.driverName)
      )
      .map((r) => ({
        key: r.driver.id,
        primary: r.driver.driverName,
        secondary: r.needsRest
          ? 'Needs rest before next duty'
          : r.task
            ? `${driverStatusLabel[r.status]} · ${r.task.flights || 'pickup'}`
            : driverStatusLabel[r.status],
        right: `${r.restDuty} / 24h`,
        tone: r.needsRest
          ? 'danger'
          : r.status === 'ON_DUTY'
            ? 'warning'
            : 'muted',
      }))
  }, [store])
  return (
    <WidgetCard
      id='dp-driver-duty'
      to='/dispatcher/driver-monitor'
      action={
        <span className='text-xs text-muted-foreground'>
          max {store.settings.maxDutyHours}h
        </span>
      }
    >
      <WidgetList items={items} empty='No active driver.' />
    </WidgetCard>
  )
}

function LicenseExpiring() {
  const drivers = useDispatcherStore((s) => s.drivers)
  const items = useMemo<ListItem[]>(
    () =>
      drivers
        .filter((d) => d.isActive)
        .map((d) => ({ d, state: licenseState(d) }))
        .filter((x) => x.state)
        .sort((a, b) =>
          a.d.licenseExpiryDate.localeCompare(b.d.licenseExpiryDate)
        )
        .map(({ d, state }) => ({
          key: d.id,
          primary: d.driverName,
          secondary: `${d.licenseType || 'License'} · ${d.licenseNumber || '-'}`,
          right: format(parseISO(d.licenseExpiryDate), 'dd MMM yyyy'),
          tone: state!.level === 'danger' ? 'danger' : 'warning',
        })),
    [drivers]
  )
  return (
    <WidgetCard id='dp-license-expiring' to='/dispatcher/drivers'>
      <WidgetList
        items={items}
        empty='No driver license expiring in the next 30 days.'
      />
    </WidgetCard>
  )
}

export const dispatcherWidgets: WidgetComponents = {
  'dp-pickups-today': PickupsToday,
  'dp-transport-mode': TransportMode,
  'dp-unit-availability': UnitAvailability,
  'dp-driver-duty': DriverDuty,
  'dp-license-expiring': LicenseExpiring,
}
