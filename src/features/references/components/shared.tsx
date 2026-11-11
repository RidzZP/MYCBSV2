import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'

export function ExpandAllCheckbox({
  id,
  checked,
  onChange,
}: {
  id: string
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <label
      htmlFor={id}
      className='flex cursor-pointer items-center gap-2 text-sm'
    >
      <Checkbox
        id={id}
        checked={checked}
        onCheckedChange={(v) => onChange(v === true)}
      />
      Expand all
    </label>
  )
}

/** Bordered accordion section with a chevron header. */
export function Section({
  title,
  meta,
  open,
  onOpenChange,
  children,
  className,
  testId,
}: {
  title: React.ReactNode
  meta?: React.ReactNode
  open: boolean
  onOpenChange: (open: boolean) => void
  children: React.ReactNode
  className?: string
  testId?: string
}) {
  return (
    <Collapsible
      open={open}
      onOpenChange={onOpenChange}
      className={cn('rounded-md border', className)}
      data-testid={testId}
    >
      <CollapsibleTrigger className='flex w-full items-center gap-2 px-3 py-2 text-start text-sm font-semibold hover:bg-muted/50'>
        <ChevronDown
          className={cn(
            'size-4 shrink-0 transition-transform',
            !open && '-rotate-90'
          )}
        />
        <span className='flex-1'>{title}</span>
        {meta && (
          <span className='text-xs font-normal text-muted-foreground'>
            {meta}
          </span>
        )}
      </CollapsibleTrigger>
      <CollapsibleContent className='border-t p-3'>
        {children}
      </CollapsibleContent>
    </Collapsible>
  )
}

/** Highlights `query` occurrences inside `text`. */
export function Highlight({ text, query }: { text: string; query: string }) {
  const q = query.trim()
  if (!q) return <>{text}</>
  const i = text.toLowerCase().indexOf(q.toLowerCase())
  if (i < 0) return <>{text}</>
  return (
    <>
      {text.slice(0, i)}
      <mark className='rounded-sm bg-primary/20 px-0.5 text-foreground'>
        {text.slice(i, i + q.length)}
      </mark>
      {text.slice(i + q.length)}
    </>
  )
}
