import { useMemo } from 'react'
import { format } from 'date-fns'
import { useTechnicsStore } from '@/features/technics/data/store'
import { typeCodes } from '@/features/technics/data/types'
import {
  daysUntil,
  isInstalled,
  nextCalibration,
} from '@/features/technics/inventory/lib'
import {
  BarChartMini,
  Kpi,
  type ListItem,
  StatRow,
  WidgetCard,
  WidgetList,
  fmtNum,
} from './primitives'
import { type WidgetComponents } from './types'

const WARN_DAYS = 30
const TO = '/technics/inventory'

/** Parts still in the books (removed / scrapped ones are `unused`). */
function useActiveParts() {
  const parts = useTechnicsStore((s) => s.parts)
  return useMemo(() => parts.filter((p) => !p.unused), [parts])
}

function InventoryByType() {
  const parts = useActiveParts()
  const by = (code: string) => parts.filter((p) => p.type === code).length
  return (
    <WidgetCard id='tc-inventory-type' to={TO}>
      <Kpi value={fmtNum(parts.length)} label='Inventory records' />
      <StatRow
        items={typeCodes.map((t) => ({
          label: t.name,
          value: fmtNum(by(t.code)),
          tone: 'info' as const,
        }))}
      />
    </WidgetCard>
  )
}

/** Same rule as the Inventory page: serviceable consumable stock ≤ min qty. */
function LowStock() {
  const s = useTechnicsStore()
  const items = useMemo<ListItem[]>(() => {
    const stateCode = new Map(s.states.map((x) => [x.id, x.code]))
    const master = new Map(s.masterParts.map((m) => [m.partNbr, m]))
    const station = new Map(s.stations.map((x) => [x.id, x.name]))
    const totals = new Map<string, number>()
    for (const p of s.parts) {
      if (p.unused || p.type !== 'CON') continue
      const k = `${p.partNbr}|${p.stationId}`
      const svc = stateCode.get(p.stateId) === 'SVC' ? p.qty : 0
      totals.set(k, (totals.get(k) ?? 0) + svc)
    }
    return [...totals.entries()]
      .map(([k, total]) => {
        const [pn, stationId] = k.split('|')
        return { pn, stationId, total, min: master.get(pn)?.minQty ?? 0 }
      })
      .filter((r) => r.min > 0 && r.total <= r.min)
      .sort((a, b) => a.total / a.min - b.total / b.min)
      .map((r) => ({
        key: `${r.pn}|${r.stationId}`,
        primary: `${r.pn} — ${master.get(r.pn)?.name ?? ''}`,
        secondary: station.get(r.stationId) ?? '-',
        right: `${r.total} / min ${r.min}`,
        tone: r.total === 0 ? ('danger' as const) : ('warning' as const),
      }))
  }, [s.parts, s.states, s.masterParts, s.stations])
  return (
    <WidgetCard id='tc-low-stock' to={TO}>
      <WidgetList items={items} empty='All consumables are above minimum.' />
    </WidgetCard>
  )
}

function ExpiringCalibration() {
  const parts = useActiveParts()
  const masterParts = useTechnicsStore((s) => s.masterParts)
  const items = useMemo<ListItem[]>(() => {
    const name = new Map(masterParts.map((m) => [m.partNbr, m.name]))
    const out: (ListItem & { days: number })[] = []
    for (const p of parts) {
      const checks: [string, Date | null][] = [
        ['Expiry', p.expiryDate ? new Date(p.expiryDate) : null],
        ['Calibration', nextCalibration(p)],
      ]
      for (const [label, d] of checks) {
        if (!d) continue
        const days = daysUntil(d)
        if (days > WARN_DAYS) continue
        out.push({
          key: `${p.id}-${label}`,
          days,
          primary: `${p.partNbr}${p.serialNbr ? ` · SN ${p.serialNbr}` : ''}`,
          secondary: `${label} — ${name.get(p.partNbr) ?? ''}`,
          right:
            days < 0
              ? `Overdue ${format(d, 'dd MMM')}`
              : `${label === 'Expiry' ? 'Exp' : 'Due'} ${format(d, 'dd MMM')}`,
          tone: days < 0 ? 'danger' : 'warning',
        })
      }
    }
    return out.sort((a, b) => a.days - b.days)
  }, [parts, masterParts])
  return (
    <WidgetCard id='tc-expiring-calibration' to={TO}>
      <WidgetList
        items={items}
        empty={`Nothing expires or is due within ${WARN_DAYS} days.`}
      />
    </WidgetCard>
  )
}

function InstalledOnAircraft() {
  const parts = useActiveParts()
  const states = useTechnicsStore((s) => s.states)
  const data = useMemo(() => {
    const by = new Map<string, number>()
    for (const p of parts)
      if (isInstalled(p, { states }) && p.liveAcReg)
        by.set(p.liveAcReg, (by.get(p.liveAcReg) ?? 0) + 1)
    return [...by.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([name, value]) => ({ name, value }))
  }, [parts, states])
  return (
    <WidgetCard id='tc-installed-aircraft' to={TO}>
      {data.length ? (
        <BarChartMini
          data={data}
          series={[{ key: 'value', label: 'Installed rotables' }]}
        />
      ) : (
        <p className='py-6 text-center text-sm text-muted-foreground'>
          No rotable is installed on an aircraft.
        </p>
      )}
    </WidgetCard>
  )
}

function PendingRelocation() {
  const parts = useActiveParts()
  const pending = parts.filter((p) => p.pendingRelocate)
  const oldest = pending.reduce<string | null>((min, p) => {
    const at = p.pendingRelocate!.requestedAt
    return !min || at < min ? at : min
  }, null)
  return (
    <WidgetCard id='tc-pending-relocation' to={TO}>
      <Kpi
        value={pending.length}
        label='Relocations awaiting acceptance'
        tone={pending.length ? 'warning' : 'default'}
      />
      <StatRow
        items={[
          {
            label: 'Total qty',
            value: pending.reduce((s, p) => s + p.pendingRelocate!.qty, 0),
          },
          {
            label: 'To stations',
            value: new Set(
              pending.map((p) => p.pendingRelocate!.targetStationId)
            ).size,
          },
          {
            label: 'Oldest',
            value: oldest ? `${-daysUntil(new Date(oldest))}d` : '-',
            tone: 'muted',
          },
        ]}
      />
    </WidgetCard>
  )
}

const compact = (n: number) =>
  n.toLocaleString('en-US', { notation: 'compact', maximumFractionDigits: 1 })

/** Σ cost × qty of every active record (cost is the per-unit cost value). */
function InventoryValue() {
  const parts = useActiveParts()
  const value = (code?: string) =>
    parts
      .filter((p) => !code || p.type === code)
      .reduce((s, p) => s + p.cost * Math.max(1, p.qty), 0)
  return (
    <WidgetCard id='tc-inventory-value' to={TO}>
      <Kpi value={compact(value())} label='Total stock value (cost)' />
      <StatRow
        items={typeCodes.map((t) => ({
          label: t.name,
          value: compact(value(t.code)),
        }))}
      />
    </WidgetCard>
  )
}

export const technicsWidgets: WidgetComponents = {
  'tc-inventory-type': InventoryByType,
  'tc-low-stock': LowStock,
  'tc-expiring-calibration': ExpiringCalibration,
  'tc-installed-aircraft': InstalledOnAircraft,
  'tc-pending-relocation': PendingRelocation,
  'tc-inventory-value': InventoryValue,
}
