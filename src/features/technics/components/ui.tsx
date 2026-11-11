import { useState } from 'react'
import { Check, ChevronsUpDown, ShieldX, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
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
import { statusTone, type Tone } from './lib'

const toneClass: Record<Tone, string> = {
  success:
    'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300',
  danger:
    'border-red-300 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/50 dark:text-red-300',
  warning:
    'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300',
  info: 'border-sky-300 bg-sky-50 text-sky-700 dark:border-sky-800 dark:bg-sky-950/50 dark:text-sky-300',
  muted: 'text-muted-foreground',
}

export function ToneBadge({
  tone,
  children,
  title,
  className,
}: {
  tone: Tone
  children: React.ReactNode
  title?: string
  className?: string
}) {
  return (
    <Badge
      variant='outline'
      title={title}
      className={cn('font-semibold', toneClass[tone], className)}
    >
      {children}
    </Badge>
  )
}

export function StatusBadge({ code, name }: { code: string; name: string }) {
  return (
    <ToneBadge tone={statusTone(code, name)} title={name}>
      {code || '-'}
    </ToneBadge>
  )
}

export function ActiveBadge({ status }: { status: string }) {
  return (
    <ToneBadge tone={status === 'ACTIVE' ? 'success' : 'muted'}>
      {status}
    </ToneBadge>
  )
}

/** Numbered pager with "Showing a-b of n". */
export function Pager({
  page,
  pageSize,
  total,
  onPage,
  unit = 'records',
}: {
  page: number
  pageSize: number
  total: number
  onPage: (page: number) => void
  unit?: string
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize))
  let start = Math.max(1, page - 2)
  const end = Math.min(pages, start + 4)
  start = Math.max(1, end - 4)
  const from = total ? (page - 1) * pageSize + 1 : 0
  const to = Math.min(page * pageSize, total)
  return (
    <div className='flex flex-wrap items-center justify-between gap-2 text-sm'>
      <span className='text-muted-foreground'>
        Showing {from}-{to} of {total} {unit}
      </span>
      <div className='flex gap-1'>
        <Button
          size='sm'
          variant='outline'
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
        >
          Prev
        </Button>
        {Array.from({ length: end - start + 1 }, (_, i) => start + i).map(
          (n) => (
            <Button
              key={n}
              size='sm'
              variant={n === page ? 'default' : 'outline'}
              onClick={() => onPage(n)}
            >
              {n}
            </Button>
          )
        )}
        <Button
          size='sm'
          variant='outline'
          disabled={page >= pages}
          onClick={() => onPage(page + 1)}
        >
          Next
        </Button>
      </div>
    </div>
  )
}

export type Option = {
  value: string
  label: string
  hint?: string
  disabled?: boolean
}

/** Searchable single select (Popover + Command), with optional clear. */
export function SearchSelect({
  id,
  value,
  onChange,
  options,
  placeholder = 'Select…',
  allLabel,
  disabled,
  className,
}: {
  id?: string
  value: string
  onChange: (value: string) => void
  options: Option[]
  placeholder?: string
  /** when set, an empty value is shown as this label (filters) */
  allLabel?: string
  disabled?: boolean
  className?: string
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
            !selected && 'text-muted-foreground',
            className
          )}
        >
          <span className='truncate'>
            {selected?.label ?? allLabel ?? placeholder}
          </span>
          <span className='flex items-center gap-1'>
            {selected && allLabel !== undefined && !disabled && (
              <X
                className='size-3.5 opacity-60 hover:opacity-100'
                onClick={(e) => {
                  e.stopPropagation()
                  onChange('')
                }}
              />
            )}
            <ChevronsUpDown className='size-4 opacity-50' />
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className='w-(--radix-popover-trigger-width) min-w-56 p-0'
        align='start'
      >
        <Command>
          <CommandInput placeholder='Type to search…' />
          <CommandList>
            <CommandEmpty>No match.</CommandEmpty>
            <CommandGroup>
              {allLabel !== undefined && (
                <CommandItem
                  value={`__all ${allLabel}`}
                  onSelect={() => {
                    onChange('')
                    setOpen(false)
                  }}
                >
                  <Check
                    className={cn(
                      'size-4',
                      value ? 'opacity-0' : 'opacity-100'
                    )}
                  />
                  {allLabel}
                </CommandItem>
              )}
              {options.map((o) => (
                <CommandItem
                  key={o.value}
                  value={`${o.label} ${o.hint ?? ''} ${o.value}`}
                  disabled={o.disabled}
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
                    <span className='ms-auto truncate text-xs text-muted-foreground'>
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

/** Multi select with chips (aircraft applicability, alternate parts). */
export function MultiPicker({
  values,
  onChange,
  options,
  placeholder,
  emptyText,
  bulk,
}: {
  values: string[]
  onChange: (values: string[]) => void
  options: Option[]
  placeholder: string
  emptyText: string
  /** show Select All / Clear */
  bulk?: boolean
}) {
  const [open, setOpen] = useState(false)
  const toggle = (v: string) =>
    onChange(
      values.includes(v) ? values.filter((x) => x !== v) : [...values, v]
    )
  return (
    <div className='flex flex-col gap-2 rounded-md border p-3'>
      <div className='flex min-h-6 flex-wrap gap-1'>
        {values.length === 0 && (
          <span className='text-xs text-muted-foreground italic'>
            {emptyText}
          </span>
        )}
        {values.map((v) => (
          <Badge key={v} variant='secondary' className='gap-1'>
            {options.find((o) => o.value === v)?.label ?? v}
            <button
              type='button'
              aria-label={`Remove ${v}`}
              onClick={() => toggle(v)}
            >
              <X className='size-3' />
            </button>
          </Badge>
        ))}
      </div>
      <div className='flex flex-wrap gap-2'>
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button
              type='button'
              variant='outline'
              size='sm'
              className='flex-1 justify-between font-normal text-muted-foreground'
            >
              {placeholder}
              <ChevronsUpDown className='size-4 opacity-50' />
            </Button>
          </PopoverTrigger>
          <PopoverContent className='w-72 p-0' align='start'>
            <Command>
              <CommandInput placeholder='Type to search…' />
              <CommandList>
                <CommandEmpty>No match.</CommandEmpty>
                <CommandGroup>
                  {options.map((o) => (
                    <CommandItem
                      key={o.value}
                      value={`${o.label} ${o.hint ?? ''}`}
                      onSelect={() => toggle(o.value)}
                    >
                      <Check
                        className={cn(
                          'size-4',
                          values.includes(o.value) ? 'opacity-100' : 'opacity-0'
                        )}
                      />
                      {o.label}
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
        {bulk && (
          <>
            <Button
              type='button'
              size='sm'
              variant='outline'
              onClick={() => onChange(options.map((o) => o.value))}
            >
              Select All
            </Button>
            <Button
              type='button'
              size='sm'
              variant='ghost'
              onClick={() => onChange([])}
            >
              Clear
            </Button>
          </>
        )}
      </div>
    </div>
  )
}

/** Shown when the user's Technics role lacks the VIEW permission. */
export function NoAccess({ feature }: { feature: string }) {
  return (
    <div className='flex flex-col items-center gap-2 rounded-md border border-dashed py-16 text-center text-muted-foreground'>
      <ShieldX className='size-8' />
      <p className='font-medium text-foreground'>No access to {feature}</p>
      <p className='text-sm'>
        Ask a Technics administrator to assign a role with this permission
        (Technics &gt; Station Access).
      </p>
    </div>
  )
}
