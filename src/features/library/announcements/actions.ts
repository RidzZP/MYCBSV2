import { addDays, format } from 'date-fns'
import {
  type Announcement,
  approverIds,
  buildRecipients,
  currentApproval,
  LINK_VALID_DAYS,
  nowTs,
  type RecipientGroup,
} from '../data'

/** Store mutations mirroring the legacy WebMethods (pure functions). */

/** Submit (Draft/Rejected -> Pending, or straight to Sent without approvers). */
export function submit(
  a: Announcement,
  group: RecipientGroup | undefined
): Announcement | string {
  if (a.status !== 'Draft' && a.status !== 'Rejected')
    return `An announcement with status ${a.status} cannot be submitted.`
  if (!a.files.length) return 'Upload at least one file before submitting.'
  if (!group)
    return 'The recipient group has been deleted. Select another group.'
  if (!group.memberIds.length)
    return 'The recipient group has no active members.'
  const revisionNo = a.revisionNo + 1
  if (approverIds.length === 0)
    return {
      ...a,
      revisionNo,
      status: 'Sent',
      recipients: buildRecipients(group.memberIds, new Date()),
    }
  return {
    ...a,
    revisionNo,
    status: 'Pending',
    approvals: [
      ...a.approvals,
      ...approverIds.map((staffId, i) => ({
        revisionNo,
        sequence: i + 1,
        staffId,
        decision: 'Pending' as const,
        notes: '',
        decidedAt: '',
        // the next approver gets the WhatsApp link only after the previous approved
        waStatus: i === 0 ? ('Sent' as const) : ('Not sent' as const),
      })),
    ],
  }
}

/** Approve / reject by the approver whose turn it is. */
export function decide(
  a: Announcement,
  staffId: number,
  approve: boolean,
  notes: string,
  group: RecipientGroup | undefined
): Announcement | string {
  if (a.status !== 'Pending') return `The announcement is already ${a.status}.`
  const turn = currentApproval(a)
  if (!turn || turn.staffId !== staffId)
    return 'It is not your turn yet, or you have already made a decision.'
  if (!approve && !notes.trim())
    return 'A reason for the rejection is required.'
  const approvals = a.approvals.map((x) =>
    x === turn
      ? {
          ...x,
          decision: approve ? ('Approved' as const) : ('Rejected' as const),
          notes: notes.trim(),
          decidedAt: nowTs(),
        }
      : x.revisionNo === a.revisionNo &&
          x.sequence === turn.sequence + 1 &&
          approve
        ? { ...x, waStatus: 'Sent' as const }
        : x
  )
  if (!approve) return { ...a, approvals, status: 'Rejected' }
  const done = approvals.every(
    (x) => x.revisionNo !== a.revisionNo || x.decision === 'Approved'
  )
  if (!done) return { ...a, approvals }
  // last approval: copy group members as recipients and send the links
  return {
    ...a,
    approvals,
    status: 'Sent',
    recipients: buildRecipients(group?.memberIds ?? [], new Date()),
  }
}

/** Resend failed / queued messages. */
export function resendFailed(a: Announcement): Announcement {
  const now = new Date()
  return {
    ...a,
    recipients: a.recipients.map((r) =>
      r.waStatus === 'Failed' || r.waStatus === 'Queued'
        ? {
            ...r,
            waStatus: 'Sent',
            sentAt: format(now, "yyyy-MM-dd'T'HH:mm:ss"),
            linkExpiresAt: format(
              addDays(now, LINK_VALID_DAYS),
              "yyyy-MM-dd'T'HH:mm:ss"
            ),
          }
        : r
    ),
  }
}

export const isLinkExpired = (linkExpiresAt: string) =>
  !!linkExpiresAt && new Date(linkExpiresAt) < new Date()

/** Expired links get a new link valid for another LINK_VALID_DAYS days. */
export function reactivateExpired(a: Announcement): Announcement {
  const now = new Date()
  return {
    ...a,
    recipients: a.recipients.map((r) =>
      r.waStatus === 'Sent' && isLinkExpired(r.linkExpiresAt)
        ? {
            ...r,
            sentAt: format(now, "yyyy-MM-dd'T'HH:mm:ss"),
            linkExpiresAt: format(
              addDays(now, LINK_VALID_DAYS),
              "yyyy-MM-dd'T'HH:mm:ss"
            ),
          }
        : r
    ),
  }
}
