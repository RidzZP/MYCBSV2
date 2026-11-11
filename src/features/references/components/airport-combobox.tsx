import { useState } from 'react'
import { Check, ChevronsUpDown, X } from 'lucide-react'
import { cn } from '@/lib/utils'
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
import { airportLabel } from '../data/airports'
import { useReferencesStore } from '../data/store'

type AirportComboboxProps = {
  id?: string
  /** IATA code or '' */
  value: string
  onChange: (iata: string) => void
  placeholder?: string
  disabled?: boolean
  className?: string
}

/** Searchable airport picker (legacy GetAirportData autocomplete). */
export function AirportCombobox({
  id,
  value,
  onChange,
  placeholder = 'Select station',
  disabled,
  className,
}: AirportComboboxProps) {
  const [open, setOpen] = useState(false)
  const airports = useReferencesStore((s) => s.airports)
  const active = airports.filter((a) => a.active)
  const selected = airports.find((a) => a.iata === value)

  return (
    <div className={cn('relative', className)}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            id={id}
            type='button'
            variant='outline'
            role='combobox'
            aria-expanded={open}
            disabled={disabled}
            className={cn(
              'w-full justify-between font-normal',
              !value && 'text-muted-foreground'
            )}
          >
            <span className='truncate'>
              {selected ? airportLabel(selected) : value || placeholder}
            </span>
            <ChevronsUpDown className='opacity-50' />
          </Button>
        </PopoverTrigger>
        <PopoverContent className='w-72 p-0' align='start'>
          <Command
            filter={(item, search) =>
              item.toLowerCase().includes(search.toLowerCase()) ? 1 : 0
            }
          >
            <CommandInput placeholder='Search IATA or name…' />
            <CommandList>
              <CommandEmpty>No station found.</CommandEmpty>
              <CommandGroup>
                {active.map((a) => (
                  <CommandItem
                    key={a.iata}
                    value={airportLabel(a)}
                    onSelect={() => {
                      onChange(a.iata)
                      setOpen(false)
                    }}
                  >
                    <Check
                      className={cn(
                        'size-4',
                        a.iata === value ? 'opacity-100' : 'opacity-0'
                      )}
                    />
                    <span className='font-medium'>{a.iata}</span>
                    <span className='truncate text-muted-foreground'>
                      {a.name}
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      {value && !disabled && (
        <button
          type='button'
          aria-label='Clear station'
          className='absolute end-8 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground'
          onClick={() => onChange('')}
        >
          <X className='size-3.5' />
        </button>
      )}
    </div>
  )
}
