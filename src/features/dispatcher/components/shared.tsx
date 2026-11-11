import { ChevronLeft, ChevronRight, Search } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

export function SearchInput({
  value,
  onChange,
  placeholder,
  className,
  id,
}: {
  value: string
  onChange: (value: string) => void
  placeholder: string
  className?: string
  id?: string
}) {
  return (
    <div className={cn('relative', className)}>
      <Search className='pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground' />
      <Input
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className='ps-8'
        aria-label={placeholder}
      />
    </div>
  )
}

/** "Showing a-b of N" + Previous / Page x / y / Next (legacy pager). */
export function Pager({
  page,
  pageSize,
  total,
  onPageChange,
}: {
  page: number
  pageSize: number
  total: number
  onPageChange: (page: number) => void
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize))
  const from = total ? page * pageSize + 1 : 0
  const to = Math.min((page + 1) * pageSize, total)
  return (
    <div className='flex flex-wrap items-center justify-between gap-2 text-sm'>
      <span className='text-muted-foreground'>
        Showing {from}-{to} of {total}
      </span>
      <div className='flex items-center gap-2'>
        <Button
          variant='outline'
          size='sm'
          disabled={page <= 0}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft /> Previous
        </Button>
        <span className='px-1'>
          Page {page + 1} / {pages}
        </span>
        <Button
          variant='outline'
          size='sm'
          disabled={page >= pages - 1}
          onClick={() => onPageChange(page + 1)}
        >
          Next <ChevronRight />
        </Button>
      </div>
    </div>
  )
}

type Tone = 'success' | 'warning' | 'danger' | 'info' | 'muted'

const toneClass: Record<Tone, string> = {
  success:
    'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300',
  warning:
    'border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300',
  danger:
    'border-red-300 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/50 dark:text-red-300',
  info: 'border-sky-300 bg-sky-50 text-sky-700 dark:border-sky-800 dark:bg-sky-950/50 dark:text-sky-300',
  muted: 'border-border bg-muted text-muted-foreground',
}

/** Small status pill (semantic colors only). */
export function Pill({
  tone,
  children,
  className,
}: {
  tone: Tone
  children: React.ReactNode
  className?: string
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold whitespace-nowrap',
        toneClass[tone],
        className
      )}
    >
      {children}
    </span>
  )
}

/** Master-data status (AVAILABLE / ACTIVE green, INACTIVE red, others amber). */
export function MasterStatusPill({ status }: { status: string }) {
  const v = status.toUpperCase()
  const tone: Tone =
    v === 'AVAILABLE' || v === 'ACTIVE'
      ? 'success'
      : v === 'INACTIVE'
        ? 'danger'
        : 'warning'
  return <Pill tone={tone}>{v.replace('_', ' ')}</Pill>
}

export function FormField({
  label,
  htmlFor,
  required,
  children,
  className,
  hint,
}: {
  label: string
  htmlFor?: string
  required?: boolean
  children: React.ReactNode
  className?: string
  hint?: React.ReactNode
}) {
  return (
    <div className={cn('grid content-start gap-1.5', className)}>
      <Label htmlFor={htmlFor}>
        {label}
        {required && <span className='text-destructive'>*</span>}
      </Label>
      {children}
      {hint && <p className='text-xs text-muted-foreground'>{hint}</p>}
    </div>
  )
}

/** Inline list of validation errors. */
export function ErrorList({ errors }: { errors: string[] }) {
  if (!errors.length) return null
  return (
    <ul className='rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300'>
      {errors.map((e) => (
        <li key={e}>{e}</li>
      ))}
    </ul>
  )
}
