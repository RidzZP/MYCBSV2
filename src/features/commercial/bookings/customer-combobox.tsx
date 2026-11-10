import { useMemo, useState } from 'react'
import { Check, ChevronsUpDown, Plus } from 'lucide-react'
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
import { useCommercialStore } from '../data/store'

type CustomerComboboxProps = {
  id?: string
  value: string
  onChange: (name: string) => void
  /** no partner matched what the user typed -> offer to create one */
  onCreate: (typedName: string) => void
}

/** "Cust" autocomplete over CustomerCompanies (GetCompanyData / CheckCompanyID). */
export function CustomerCombobox({
  id,
  value,
  onChange,
  onCreate,
}: CustomerComboboxProps) {
  const partners = useCommercialStore((s) => s.partners)
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const names = useMemo(
    () =>
      partners
        .filter((p) => !p.deleted)
        .map((p) => p.companyName)
        .sort(),
    [partners]
  )

  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o)
        if (!o) setSearch('')
      }}
    >
      <PopoverTrigger asChild>
        <Button
          id={id}
          type='button'
          variant='outline'
          role='combobox'
          aria-expanded={open}
          className={cn(
            'w-full justify-between font-normal',
            !value && 'text-muted-foreground'
          )}
        >
          <span className='truncate'>{value || 'Select customer...'}</span>
          <ChevronsUpDown className='size-4 opacity-50' />
        </Button>
      </PopoverTrigger>
      <PopoverContent className='w-80 p-0' align='start'>
        <Command>
          <CommandInput
            placeholder='Search company...'
            value={search}
            onValueChange={setSearch}
          />
          <CommandList>
            <CommandEmpty className='flex flex-col items-center gap-2 p-3 text-sm'>
              No company found.
              <Button
                type='button'
                size='sm'
                variant='outline'
                onClick={() => {
                  setOpen(false)
                  onCreate(search.trim())
                  setSearch('')
                }}
              >
                <Plus /> Create new company
              </Button>
            </CommandEmpty>
            <CommandGroup>
              {names.map((n) => (
                <CommandItem
                  key={n}
                  value={n}
                  onSelect={() => {
                    onChange(n)
                    setOpen(false)
                    setSearch('')
                  }}
                >
                  <Check
                    className={cn(
                      'size-4',
                      value === n ? 'opacity-100' : 'opacity-0'
                    )}
                  />
                  {n}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
