import { useState } from 'react'
import { format, parseISO } from 'date-fns'
import { CalendarIcon, Check, ChevronsUpDown, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Card, CardContent } from '@/components/ui/card'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { type Bucket } from '../lib'

/** Legacy md-status colours (active green, expiring amber, expired red, inactive grey). */
const statusClass: Record<string, string> = {
  A: 'bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300',
  E: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
  X: 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300',
  I: 'bg-neutral-200 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300',
}

export function StatusBadge({
  bucket,
  label,
}: {
  bucket: Bucket
  label: string
}) {
  return (
    <span
      data-bucket={bucket}
      className={cn(
        'inline-block rounded px-2 py-0.5 text-xs font-semibold whitespace-nowrap',
        statusClass[bucket]
      )}
    >
      {label}
    </span>
  )
}

const cardTone: Record<Bucket, string> = {
  A: 'border-green-600/40 text-green-700 dark:text-green-400',
  E: 'border-amber-500/50 text-amber-600 dark:text-amber-400',
  X: 'border-red-600/40 text-red-700 dark:text-red-400',
  I: 'border-neutral-400/50 text-muted-foreground',
}

/** Clickable summary card (Active / Expiring / Expired / Inactive). */
export function SummaryCard({
  bucket,
  label,
  count,
  active,
  onClick,
}: {
  bucket: Bucket
  label: string
  count: number
  active?: boolean
  onClick: () => void
}) {
  return (
    <button
      type='button'
      onClick={onClick}
      data-testid={`summary-${bucket}`}
      className='text-start'
    >
      <Card
        className={cn(
          'gap-1 border-l-4 py-3 transition-colors hover:bg-muted/50',
          cardTone[bucket],
          active && 'ring-2 ring-primary/40'
        )}
      >
        <CardContent className='px-4'>
          <div className='text-sm text-muted-foreground'>{label}</div>
          <div className='text-2xl font-bold'>{count}</div>
        </CardContent>
      </Card>
    </button>
  )
}

/** Date picker storing yyyy-MM-dd ('' = empty). */
export function DateField({
  id,
  value,
  onChange,
  disabled,
  placeholder = 'Pick a date',
}: {
  id?: string
  value: string
  onChange: (value: string) => void
  disabled?: boolean
  placeholder?: string
}) {
  const [open, setOpen] = useState(false)
  const date = value ? parseISO(value) : undefined
  return (
    <div className='relative'>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            id={id}
            type='button'
            variant='outline'
            disabled={disabled}
            className={cn(
              'w-full justify-start px-3 font-normal',
              !value && 'text-muted-foreground'
            )}
          >
            <CalendarIcon className='opacity-60' />
            {date ? format(date, 'dd MMM yyyy') : placeholder}
          </Button>
        </PopoverTrigger>
        <PopoverContent className='w-auto p-0' align='start'>
          <Calendar
            mode='single'
            captionLayout='dropdown'
            startMonth={new Date(1990, 0)}
            endMonth={new Date(new Date().getFullYear() + 15, 11)}
            selected={date}
            defaultMonth={date}
            onSelect={(d) => {
              if (!d) return
              onChange(format(d, 'yyyy-MM-dd'))
              setOpen(false)
            }}
          />
        </PopoverContent>
      </Popover>
      {value && !disabled && (
        <button
          type='button'
          aria-label='Clear date'
          className='absolute end-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground'
          onClick={() => onChange('')}
        >
          <X className='size-3.5' />
        </button>
      )}
    </div>
  )
}

export type ComboOption = { value: string; label: string; hint?: string }

/** Searchable select (Popover + Command) for long lists. */
export function Combobox({
  id,
  value,
  onChange,
  options,
  placeholder = 'Select…',
  emptyText = 'No match.',
  disabled,
}: {
  id?: string
  value: string
  onChange: (value: string) => void
  options: ComboOption[]
  placeholder?: string
  emptyText?: string
  disabled?: boolean
}) {
  const [open, setOpen] = useState(false)
  const selected = options.find((o) => o.value === value)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type='button'
          variant='outline'
          role='combobox'
          disabled={disabled}
          className={cn(
            'w-full justify-between px-3 font-normal',
            !selected && 'text-muted-foreground'
          )}
        >
          <span className='truncate'>{selected?.label ?? placeholder}</span>
          <ChevronsUpDown className='opacity-50' />
        </Button>
      </PopoverTrigger>
      <PopoverContent className='w-(--radix-popover-trigger-width) p-0'>
        <Command>
          <CommandInput placeholder='Search…' />
          <CommandList>
            <CommandEmpty>{emptyText}</CommandEmpty>
            <CommandGroup>
              {options.map((o) => (
                <CommandItem
                  key={o.value}
                  value={`${o.label} ${o.hint ?? ''} ${o.value}`}
                  onSelect={() => {
                    onChange(o.value)
                    setOpen(false)
                  }}
                >
                  <Check
                    className={cn(
                      'size-4',
                      o.value === value ? 'opacity-100' : 'opacity-0'
                    )}
                  />
                  <span className='truncate'>{o.label}</span>
                  {o.hint && (
                    <span className='ms-auto text-xs text-muted-foreground'>
                      {o.hint}
                    </span>
                  )}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

/** Small label + control wrapper for dialogs. */
export function FormRow({
  label,
  htmlFor,
  required,
  error,
  children,
  className,
}: {
  label: string
  htmlFor?: string
  required?: boolean
  error?: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn('grid content-start gap-1.5', className)}>
      <label htmlFor={htmlFor} className='text-sm font-medium'>
        {label}
        {required && <span className='text-destructive'> *</span>}
      </label>
      {children}
      {error && <p className='text-xs text-destructive'>{error}</p>}
    </div>
  )
}
