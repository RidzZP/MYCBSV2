import { cn } from '@/lib/utils'
import { type AnnouncementStatus } from '../data'

/** Legacy an-Draft / an-Pending / … colours, with dark variants. */
const tone: Record<AnnouncementStatus, string> = {
  Draft: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  Pending: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
  Rejected: 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300',
  Approved: 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300',
  Sent: 'bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300',
}

export function AnnStatusBadge({ status }: { status: AnnouncementStatus }) {
  return (
    <span
      data-status={status}
      className={cn(
        'inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold',
        tone[status]
      )}
    >
      {status}
    </span>
  )
}
