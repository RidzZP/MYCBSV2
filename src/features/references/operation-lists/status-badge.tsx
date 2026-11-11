import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { type OpListStatus } from '../data/operation-lists'

const styles: Record<OpListStatus, string> = {
  Requested: 'border-sky-500/40 text-sky-700 dark:text-sky-300',
  'Waiting For Approval':
    'border-amber-500/40 text-amber-700 dark:text-amber-300',
  Approved: 'border-emerald-500/40 text-emerald-700 dark:text-emerald-300',
  Rejected: 'border-red-500/40 text-red-700 dark:text-red-300',
}

export function StatusBadge({ status }: { status: OpListStatus }) {
  return (
    <Badge
      variant='outline'
      className={cn('whitespace-nowrap', styles[status])}
    >
      {status}
    </Badge>
  )
}
