import { useMemo } from 'react'
import { format, parseISO } from 'date-fns'
import { hrDepartments } from '@/features/hr/data/mock'
import { useHrStore } from '@/features/hr/data/store'
import { bucketOf, countBucket, fmtDate } from '@/features/hr/lib'
import {
  type AnnouncementStatus,
  useLibraryStore,
} from '@/features/library/data'
import {
  DonutMini,
  Kpi,
  type ListItem,
  SegmentBar,
  StatRow,
  type Tone,
  WidgetCard,
  WidgetList,
} from './primitives'
import { type WidgetComponents } from './types'

function Headcount() {
  const staff = useHrStore((s) => s.staff)
  const data = useMemo(
    () =>
      hrDepartments
        .map((d) => ({
          name: d.name,
          value: staff.filter((x) => x.departmentId === d.id).length,
        }))
        .filter((d) => d.value > 0)
        .sort((a, b) => b.value - a.value),
    [staff]
  )
  return (
    <WidgetCard id='hr-headcount' to='/hr/staff'>
      <DonutMini data={data} centerLabel='staff' />
    </WidgetCard>
  )
}

/** Expiring / expired employee docs that are not superseded by a renewal. */
function EmployeeDocsExpiring() {
  const { staff, employeeDocs, hrdTypes } = useHrStore()
  const items = useMemo<ListItem[]>(() => {
    const staffName = new Map(staff.map((s) => [s.id, s.name]))
    const typeName = new Map(hrdTypes.map((t) => [t.id, t.name]))
    return employeeDocs
      .map((d) => ({ d, b: countBucket(d, employeeDocs) }))
      .filter((x) => x.b === 'E' || x.b === 'X')
      .sort((a, b) => a.d.expiryDate.localeCompare(b.d.expiryDate))
      .map(({ d, b }) => ({
        key: d.id,
        primary: staffName.get(d.staffId) ?? '-',
        secondary: `${typeName.get(d.typeId) ?? d.name} · ${d.number || '-'}`,
        right: `${b === 'X' ? 'Expired' : 'Exp'} ${fmtDate(d.expiryDate)}`,
        tone: b === 'X' ? 'danger' : 'warning',
      }))
  }, [staff, employeeDocs, hrdTypes])
  return (
    <WidgetCard id='hr-employee-docs-expiring' to='/hr/staff'>
      <WidgetList
        items={items}
        empty='No employee document expiring in the next 30 days.'
      />
    </WidgetCard>
  )
}

function LegalDocs() {
  const docs = useHrStore((s) => s.legalDocs)
  const c = { A: 0, E: 0, X: 0, I: 0 }
  for (const d of docs) c[bucketOf(d)]++
  return (
    <WidgetCard id='hr-legal-docs' to='/hr/legal-documents'>
      <Kpi value={c.A} label='Active legal documents' tone='success' />
      <StatRow
        items={[
          { label: 'Expiring', value: c.E, tone: 'warning' },
          { label: 'Expired', value: c.X, tone: 'danger' },
          { label: 'Inactive', value: c.I, tone: 'muted' },
        ]}
      />
    </WidgetCard>
  )
}

const statusTone: Record<AnnouncementStatus, Tone> = {
  Draft: 'muted',
  Pending: 'warning',
  Rejected: 'danger',
  Approved: 'info',
  Sent: 'success',
}

function Announcements() {
  const { announcements, groups } = useLibraryStore()
  const items = useMemo<ListItem[]>(() => {
    const groupName = new Map(groups.map((g) => [g.id, g.name]))
    return [...announcements]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((a) => ({
        key: a.id,
        primary: a.description.split('\n')[0] || '(no description)',
        secondary: `${groupName.get(a.groupId) ?? '-'} · ${format(parseISO(a.createdAt), 'dd MMM yyyy')}`,
        right: a.status,
        tone: statusTone[a.status],
      }))
  }, [announcements, groups])
  return (
    <WidgetCard id='lib-announcements' to='/library/announcements'>
      <WidgetList items={items} empty='No announcement yet.' />
    </WidgetCard>
  )
}

/** WhatsApp delivery of every recipient of sent announcements. */
function WaDelivery() {
  const announcements = useLibraryStore((s) => s.announcements)
  const c = useMemo(() => {
    const out = { Sent: 0, Failed: 0, Queued: 0, 'No number': 0 }
    for (const a of announcements)
      if (a.status === 'Sent') for (const r of a.recipients) out[r.waStatus]++
    return out
  }, [announcements])
  const total = c.Sent + c.Failed + c.Queued + c['No number']
  const rate = total ? Math.round((c.Sent / total) * 100) : 0
  return (
    <WidgetCard id='lib-wa-delivery' to='/library/announcements'>
      <Kpi
        value={`${rate}%`}
        label={`${c.Sent} of ${total} messages delivered`}
        tone={rate >= 90 ? 'success' : rate >= 70 ? 'warning' : 'danger'}
      />
      <div className='mt-3 border-t pt-3'>
        <SegmentBar
          items={[
            { label: 'Sent', value: c.Sent, tone: 'success' },
            { label: 'Failed', value: c.Failed, tone: 'danger' },
            { label: 'Queued', value: c.Queued, tone: 'info' },
            { label: 'No number', value: c['No number'], tone: 'muted' },
          ]}
        />
      </div>
    </WidgetCard>
  )
}

export const companyWidgets: WidgetComponents = {
  'hr-headcount': Headcount,
  'hr-employee-docs-expiring': EmployeeDocsExpiring,
  'hr-legal-docs': LegalDocs,
  'lib-announcements': Announcements,
  'lib-wa-delivery': WaDelivery,
}
