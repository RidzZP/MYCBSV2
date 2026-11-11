import { addDays, addHours, format, parseISO, subDays } from 'date-fns'
import { Faker, en } from '@faker-js/faker'
import { create } from 'zustand'
import { currentUser, initialStaff } from '@/features/hr/data/mock'

/**
 * Announcement (WhatsApp broadcast managed by the librarian team).
 * Flow: Draft -> Pending -> (Rejected -> revise -> Pending) -> Approved -> Sent.
 * Approvers approve in order (appSetting AnnouncementApproverLoginIDs).
 */

export const MAX_FILES = 10
export const MAX_FILE_MB = 10
export const MAX_DESCRIPTION = 3000
export const MAX_NOTES = 1000
export const LINK_VALID_DAYS = 3
export const FILE_EXTENSIONS = ['pdf', 'jpg', 'jpeg', 'png']

export type AnnouncementStatus =
  | 'Draft'
  | 'Pending'
  | 'Rejected'
  | 'Approved'
  | 'Sent'
export const announcementStatuses: AnnouncementStatus[] = [
  'Draft',
  'Pending',
  'Rejected',
  'Approved',
  'Sent',
]

export type RecipientGroup = {
  id: string
  name: string
  memberIds: number[]
  updatedAt: string
}

export type AnnFile = { id: string; name: string; size: number }

export type Approval = {
  revisionNo: number
  sequence: number
  staffId: number
  decision: 'Pending' | 'Approved' | 'Rejected'
  notes: string
  decidedAt: string
  waStatus: 'Sent' | 'Queued' | 'Not sent'
}

export type WaStatus = 'Sent' | 'Failed' | 'Queued' | 'No number'

export type Recipient = {
  staffId: number
  phone: string
  waStatus: WaStatus
  sentAt: string
  /** ISO datetime */
  linkExpiresAt: string
  downloads: number
}

export type Announcement = {
  id: string
  groupId: string
  description: string
  status: AnnouncementStatus
  revisionNo: number
  createdAt: string
  createdBy: number
  files: AnnFile[]
  approvals: Approval[]
  recipients: Recipient[]
}

/**
 * Approver chain (AnnouncementApproverLoginIDs). The demo user is the first
 * approver so the Review flow can be tried; the second is another staff.
 */
export const approverIds = [currentUser.id, initialStaff[3].id]

/** Librarian = fAdminRW = 1 (the demo user is one). */
export const isLibrarian = true

export const staffName = (id: number) =>
  id === currentUser.id
    ? currentUser.name
    : (initialStaff.find((s) => s.id === id)?.name ?? `#${id}`)
export const staffLogin = (id: number) =>
  id === currentUser.id
    ? currentUser.loginId
    : (initialStaff.find((s) => s.id === id)?.loginId ?? '')
export const staffPhone = (id: number) =>
  initialStaff.find((s) => s.id === id)?.phone ?? ''

const f = new Faker({ locale: [en] })
f.seed(4242)
const now = new Date()
const ts = (d: Date) => format(d, "yyyy-MM-dd'T'HH:mm:ss")
let seq = 0
export const newId = (p: string) => `${p}-${Date.now()}-${++seq}`

const pickMembers = (n: number) =>
  f.helpers.arrayElements(initialStaff, n).map((s) => s.id)

const initialGroups: RecipientGroup[] = [
  {
    id: 'grp-1',
    name: 'All Ground Operations',
    memberIds: initialStaff
      .filter((s) => s.departmentId === 4)
      .map((s) => s.id),
    updatedAt: ts(subDays(now, 20)),
  },
  {
    id: 'grp-2',
    name: 'Flight Crew',
    memberIds: initialStaff
      .filter((s) => s.departmentId === 1)
      .map((s) => s.id),
    updatedAt: ts(subDays(now, 12)),
  },
  {
    id: 'grp-3',
    name: 'Management',
    memberIds: pickMembers(6),
    updatedAt: ts(subDays(now, 3)),
  },
]

/** Recipients after the last approval (members copied; phone required). */
export function buildRecipients(
  memberIds: number[],
  sentAt: Date
): Recipient[] {
  return memberIds.map((id) => {
    const phone = staffPhone(id)
    const failed = phone && f.datatype.boolean(0.08)
    return {
      staffId: id,
      phone,
      waStatus: !phone ? 'No number' : failed ? 'Failed' : 'Sent',
      sentAt: phone && !failed ? ts(sentAt) : '',
      linkExpiresAt:
        phone && !failed ? ts(addDays(sentAt, LINK_VALID_DAYS)) : '',
      downloads: 0,
    }
  })
}

function sentAnnouncement(
  daysAgo: number,
  group: RecipientGroup,
  description: string
): Announcement {
  const created = subDays(now, daysAgo)
  const sent = addHours(created, 5)
  const recipients = buildRecipients(group.memberIds, sent).map((r) => ({
    ...r,
    downloads:
      r.waStatus === 'Sent' && f.datatype.boolean(0.6)
        ? f.number.int({ min: 1, max: 3 })
        : 0,
  }))
  return {
    id: newId('ann'),
    groupId: group.id,
    description,
    status: 'Sent',
    revisionNo: 1,
    createdAt: ts(created),
    createdBy: currentUser.id,
    files: [{ id: newId('file'), name: 'Circular.pdf', size: 245_000 }],
    approvals: approverIds.map((id, i) => ({
      revisionNo: 1,
      sequence: i + 1,
      staffId: id,
      decision: 'Approved',
      notes: '',
      decidedAt: ts(addHours(created, i + 1)),
      waStatus: 'Sent',
    })),
    recipients,
  }
}

const initialAnnouncements: Announcement[] = [
  sentAnnouncement(
    9,
    initialGroups[0],
    'Updated ramp safety procedure effective next week. Please read the attached SOP.'
  ),
  sentAnnouncement(
    1,
    initialGroups[2],
    'Q4 town hall agenda and presentation.'
  ),
  {
    id: newId('ann'),
    groupId: initialGroups[1].id,
    description:
      'Revised crew rest requirements (CASR 121) — please acknowledge.',
    status: 'Pending',
    revisionNo: 1,
    createdAt: ts(subDays(now, 1)),
    createdBy: initialStaff[5].id,
    files: [
      { id: newId('file'), name: 'CASR121-rest.pdf', size: 1_250_000 },
      { id: newId('file'), name: 'Summary.png', size: 310_000 },
    ],
    approvals: approverIds.map((id, i) => ({
      revisionNo: 1,
      sequence: i + 1,
      staffId: id,
      decision: 'Pending',
      notes: '',
      decidedAt: '',
      waStatus: i === 0 ? 'Sent' : 'Not sent',
    })),
    recipients: [],
  },
  {
    id: newId('ann'),
    groupId: initialGroups[2].id,
    description: 'Draft: year-end leave schedule.',
    status: 'Draft',
    revisionNo: 0,
    createdAt: ts(now),
    createdBy: currentUser.id,
    files: [],
    approvals: [],
    recipients: [],
  },
]

type LibraryState = {
  groups: RecipientGroup[]
  announcements: Announcement[]
}
type LibraryStore = LibraryState & {
  update: (fn: (s: LibraryState) => Partial<LibraryState>) => void
}

export const useLibraryStore = create<LibraryStore>()((set) => ({
  groups: initialGroups,
  announcements: initialAnnouncements,
  update: (fn) => set((s) => fn(s)),
}))

export const nowTs = () => ts(new Date())

/** Current approver of a pending broadcast (lowest pending sequence). */
export function currentApproval(a: Announcement) {
  if (a.status !== 'Pending') return undefined
  return a.approvals
    .filter((x) => x.revisionNo === a.revisionNo && x.decision === 'Pending')
    .sort((x, y) => x.sequence - y.sequence)[0]
}

export const fmtTs = (v: string) =>
  v ? format(parseISO(v), 'dd MMM yyyy HH:mm') : ''
