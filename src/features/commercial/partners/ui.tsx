import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { type PartnerDocument } from '../data/schema'
import { type DocStatus, docStatus, docStatusColor, docStatusText } from './lib'

export function DocStatusBadge({ doc }: { doc: PartnerDocument }) {
  const { status } = docStatus(doc)
  return (
    <span
      data-status={status}
      className='inline-block rounded px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-white'
      style={{ backgroundColor: docStatusColor[status] }}
    >
      {docStatusText(doc)}
    </span>
  )
}

export function CountBadge({
  status,
  count,
}: {
  status: DocStatus
  count: number
}) {
  return (
    <span
      className='inline-block rounded px-1.5 py-0.5 text-xs font-semibold whitespace-nowrap text-white'
      style={{ backgroundColor: docStatusColor[status] }}
    >
      {count} {status}
    </span>
  )
}

/** First / Prev / 5 page numbers / Next / Last, plus "Showing a-b of N". */
export function Pager({
  page,
  pageSize,
  total,
  noun,
  onPageChange,
}: {
  page: number
  pageSize: number
  total: number
  noun: string
  onPageChange: (page: number) => void
}) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize))
  const from = total === 0 ? 0 : page * pageSize + 1
  const to = Math.min(total, (page + 1) * pageSize)
  const start = Math.max(0, Math.min(page - 2, pageCount - 5))
  const pages = Array.from(
    { length: Math.min(5, pageCount) },
    (_, i) => start + i
  )
  const nav = (
    label: string,
    target: number,
    disabled: boolean,
    icon: React.ReactNode
  ) => (
    <Button
      variant='outline'
      size='icon'
      className='size-8'
      aria-label={label}
      disabled={disabled}
      onClick={() => onPageChange(target)}
    >
      {icon}
    </Button>
  )
  return (
    <div className='flex flex-wrap items-center justify-between gap-2 text-sm'>
      <span className='text-muted-foreground' data-testid='pager-info'>
        Showing {from}-{to} of {total} {noun}
      </span>
      <div className='flex items-center gap-1'>
        {nav('First page', 0, page === 0, <ChevronsLeft />)}
        {nav('Previous page', page - 1, page === 0, <ChevronLeft />)}
        {start > 0 && <span className='px-1 text-muted-foreground'>…</span>}
        {pages.map((p) => (
          <Button
            key={p}
            variant={p === page ? 'default' : 'outline'}
            size='icon'
            className='size-8'
            onClick={() => onPageChange(p)}
          >
            {p + 1}
          </Button>
        ))}
        {start + pages.length < pageCount && (
          <span className='px-1 text-muted-foreground'>…</span>
        )}
        {nav('Next page', page + 1, page >= pageCount - 1, <ChevronRight />)}
        {nav(
          'Last page',
          pageCount - 1,
          page >= pageCount - 1,
          <ChevronsRight />
        )}
      </div>
    </div>
  )
}
