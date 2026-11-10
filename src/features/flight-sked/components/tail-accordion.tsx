import { useEffect, useMemo, useState } from 'react'
import { Check, ChevronDown, ChevronsUpDown, Search, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { segmentColors } from '../data/constants'
import { type FlightSegment } from '../data/schema'

export type TailItem = {
  tailNbr: string
  /** all segments of this aircraft (used for searching) */
  segments: FlightSegment[]
}

const SEARCH_DEBOUNCE_MS = 300

const normalize = (v: string) => v.toUpperCase().replace(/[\s-]+/g, '')

/**
 * Free-text search (aircraft PK-MYB, station CGK, flight number 2Y 180)
 * combined with the From / To station filters. Returns the aircraft that
 * match and the matching segment ids.
 */
function searchTails<T extends TailItem>(
  tails: T[],
  query: string,
  from: string,
  to: string
) {
  const q = normalize(query)
  const hasRoute = from !== '' || to !== ''
  if (!q && !hasRoute) return { visible: tails, hits: new Set<string>() }
  const hits = new Set<string>()
  const visible = tails.filter((t) => {
    const tailHit = q !== '' && normalize(t.tailNbr).includes(q)
    let segHit = false
    let routeHit = false
    for (const s of t.segments) {
      if (s.kind !== 'flight') continue
      const routeOk =
        (from === '' || s.stnStart === from) && (to === '' || s.stnEnd === to)
      if (routeOk) routeHit = true
      const textOk =
        q === '' ||
        normalize(s.fltNbr).includes(q) ||
        normalize(s.stnStart).includes(q) ||
        normalize(s.stnEnd).includes(q)
      if (routeOk && textOk) {
        hits.add(s.id)
        segHit = true
      }
    }
    // route filters are hard filters; the text query matches tail or segment
    if (hasRoute && !routeHit) return false
    return q === '' || tailHit || segHit
  })
  return { visible, hits }
}

/** Searchable station select (combobox) for the From / To route filters. */
function StationCombobox({
  value,
  onChange,
  stations,
  placeholder,
}: {
  value: string
  onChange: (value: string) => void
  stations: string[]
  placeholder: string
}) {
  const [open, setOpen] = useState(false)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant='outline'
          role='combobox'
          aria-expanded={open}
          aria-label={placeholder}
          className={cn(
            'w-40 justify-between font-normal',
            !value && 'text-muted-foreground'
          )}
        >
          {value || placeholder}
          {value ? (
            <span
              role='button'
              aria-label={`Clear ${placeholder}`}
              className='rounded-sm opacity-60 hover:opacity-100'
              onClick={(e) => {
                e.stopPropagation()
                onChange('')
              }}
            >
              <X className='size-4' />
            </span>
          ) : (
            <ChevronsUpDown className='size-4 opacity-50' />
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className='w-40 p-0' align='start'>
        <Command>
          <CommandInput placeholder='Search station...' />
          <CommandList>
            <CommandEmpty>No station found.</CommandEmpty>
            <CommandGroup>
              {stations.map((stn) => (
                <CommandItem
                  key={stn}
                  value={stn}
                  onSelect={(v) => {
                    onChange(v === value ? '' : v)
                    setOpen(false)
                  }}
                >
                  <Check
                    className={cn(
                      'size-4',
                      value === stn ? 'opacity-100' : 'opacity-0'
                    )}
                  />
                  {stn}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

type TailAccordionProps<T extends TailItem> = {
  tails: T[]
  /** full-width tail header (week views) */
  wide?: boolean
  emptyText?: string
  renderTail: (tail: T, hits: Set<string>) => React.ReactNode
}

export function TailAccordion<T extends TailItem>({
  tails,
  wide,
  emptyText = 'No flight schedule.',
  renderTail,
}: TailAccordionProps<T>) {
  // what the user is typing (immediate) vs what is searched (debounced)
  const [input, setInput] = useState('')
  const [query, setQuery] = useState('')
  // route filters: departure / arrival station ('' = any)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  // collapsed aircraft; empty = everything expanded (default "show all")
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())

  // stations available in the current schedule, for the From / To selects
  const stations = useMemo(() => {
    const set = new Set<string>()
    for (const t of tails)
      for (const s of t.segments) {
        if (s.kind !== 'flight') continue
        if (s.stnStart) set.add(s.stnStart)
        if (s.stnEnd) set.add(s.stnEnd)
      }
    return [...set].sort()
  }, [tails])

  // debounce the search; once it runs, expand the matching aircraft
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(input)
      if (!input.trim() && !from && !to) return
      const { visible: matched } = searchTails(tails, input, from, to)
      setCollapsed((prev) => {
        const next = new Set(prev)
        matched.forEach((t) => next.delete(t.tailNbr))
        return next
      })
    }, SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [input, from, to, tails])

  const { visible, hits } = useMemo(
    () => searchTails(tails, query, from, to),
    [tails, query, from, to]
  )
  const filtering = query !== '' || from !== '' || to !== ''

  const showAll = visible.every((t) => !collapsed.has(t.tailNbr))

  const toggleAll = (checked: boolean) =>
    setCollapsed(checked ? new Set() : new Set(tails.map((t) => t.tailNbr)))

  const toggle = (tailNbr: string, open: boolean) =>
    setCollapsed((prev) => {
      const next = new Set(prev)
      if (open) next.delete(tailNbr)
      else next.add(tailNbr)
      return next
    })

  const clearSearch = () => {
    setInput('')
    setQuery('')
  }

  return (
    <div className='flex flex-col gap-4'>
      <div className='flex flex-wrap items-center gap-4'>
        <div className='relative w-full max-w-sm'>
          <Search className='absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground' />
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder='Search: PK-MYB, 2Y 180'
            aria-label='Search aircraft, station or flight number'
            className='ps-8 pe-8'
          />
          {input && (
            <Button
              variant='ghost'
              size='icon'
              className='absolute end-0.5 top-1/2 size-7 -translate-y-1/2'
              onClick={clearSearch}
              aria-label='Clear search'
            >
              <X />
            </Button>
          )}
        </div>
        <StationCombobox
          value={from}
          onChange={setFrom}
          stations={stations}
          placeholder='From (origin)'
        />
        <StationCombobox
          value={to}
          onChange={setTo}
          stations={stations}
          placeholder='To (destination)'
        />
        <div className='flex items-center gap-2'>
          <Checkbox
            id='sked-show-all'
            checked={showAll}
            onCheckedChange={(v) => toggleAll(v === true)}
          />
          <Label htmlFor='sked-show-all'>Show all</Label>
        </div>
        {filtering && (
          <span className='text-sm text-muted-foreground'>
            {visible.length} of {tails.length} aircraft
          </span>
        )}
      </div>

      {visible.length === 0 && (
        <p className='text-sm text-muted-foreground'>
          {filtering ? 'No result for the current filters.' : emptyText}
        </p>
      )}

      {visible.map((tail) => {
        const open = !collapsed.has(tail.tailNbr)
        return (
          <Collapsible
            key={tail.tailNbr}
            open={open}
            onOpenChange={(o) => toggle(tail.tailNbr, o)}
            className='flex flex-col gap-1'
          >
            <CollapsibleTrigger asChild>
              <button
                type='button'
                className={cn(
                  'flex items-center justify-center gap-2 rounded-t-sm border border-neutral-300 py-1 font-semibold text-neutral-900 hover:brightness-95',
                  wide ? 'w-full text-2xl' : 'w-48 text-base'
                )}
                style={{ backgroundColor: segmentColors.tailHeader }}
              >
                {tail.tailNbr}
                <ChevronDown
                  className={cn(
                    'size-4 transition-transform',
                    !open && '-rotate-90'
                  )}
                />
              </button>
            </CollapsibleTrigger>
            <CollapsibleContent className='flex flex-col gap-2 overflow-x-auto'>
              {renderTail(tail, hits)}
            </CollapsibleContent>
          </Collapsible>
        )
      })}
    </div>
  )
}
