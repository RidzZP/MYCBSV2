import { useState } from 'react'
import { CalendarIcon, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import {
  formatSkedDate,
  parseSkedDate,
} from '@/features/flight-sked/data/flight-segments'
import { isSkedDate } from './helpers'

type SkedDateInputProps = {
  id?: string
  /** dd-MMM-yy or '' */
  value: string
  onChange: (value: string) => void
  disabled?: boolean
  clearable?: boolean
  className?: string
  placeholder?: string
}

/** Date picker that stores the legacy dd-MMM-yy string. */
export function SkedDateInput({
  id,
  value,
  onChange,
  disabled,
  clearable,
  className,
  placeholder = 'Pick date',
}: SkedDateInputProps) {
  const [open, setOpen] = useState(false)
  const date = isSkedDate(value) ? parseSkedDate(value) : undefined

  return (
    <div className={cn('relative', className)}>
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
            {value || placeholder}
          </Button>
        </PopoverTrigger>
        <PopoverContent className='w-auto p-0' align='start'>
          <Calendar
            mode='single'
            weekStartsOn={1}
            selected={date}
            defaultMonth={date}
            onSelect={(d) => {
              if (!d) return
              onChange(formatSkedDate(d))
              setOpen(false)
            }}
          />
        </PopoverContent>
      </Popover>
      {clearable && value && !disabled && (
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
