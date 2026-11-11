import { useState } from 'react'
import { MousePointerClick, Search, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { rowActionsGrid } from '@/components/row-actions'
import { formatAwb, normalizeAwb } from '../data/awb'
import { staffById } from '../data/mock'
import { type Booking } from '../data/schema'
import { useCommercialStore } from '../data/store'

type AwbSearchProps = {
  /** a search result was picked: jump to its flight and lock the picker */
  onPick: (b: Booking) => void
  onClear: () => void
  locked: boolean
}

/** "Search for AWB Nbr" — finds active bookings by (partial) AWB number. */
export function AwbSearch({ onPick, onClear, locked }: AwbSearchProps) {
  const bookings = useCommercialStore((s) => s.bookings)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Booking[] | null>(null)

  const go = () => {
    const q = normalizeAwb(query)
    if (!q) return setResults(null)
    setResults(
      bookings.filter(
        (b) => !b.deleted && b.awbNbrs.some((a) => normalizeAwb(a).includes(q))
      )
    )
  }

  const clear = () => {
    setQuery('')
    setResults(null)
    onClear()
  }

  return (
    <Card className='gap-3 py-4'>
      <CardHeader className='px-4'>
        <CardTitle className='text-sm'>Search for AWB Nbr</CardTitle>
      </CardHeader>
      <CardContent className='flex flex-col gap-3 px-4'>
        <form
          className='flex flex-wrap items-center gap-2'
          onSubmit={(e) => {
            e.preventDefault()
            go()
          }}
        >
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder='e.g. 585-12345675 or 2345675'
            className='w-64'
            aria-label='AWB number'
          />
          <Button type='submit' size='sm'>
            <Search /> GO
          </Button>
          <Button type='button' size='sm' variant='outline' onClick={clear}>
            <X /> Clear Search
          </Button>
          {locked && (
            <span className='text-xs text-amber-600'>
              Calendar and flight list are locked to the selected AWB — press
              Clear Search to unlock.
            </span>
          )}
        </form>

        {results && results.length === 0 && (
          <p className='text-sm text-muted-foreground'>No booking found.</p>
        )}
        {results && results.length > 0 && (
          <div className='overflow-x-auto rounded-md border'>
            <Table className='text-xs'>
              <TableHeader>
                <TableRow>
                  <TableHead className='w-px text-center'>Action</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>AWB Nbr</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Date Requested</TableHead>
                  <TableHead>Start</TableHead>
                  <TableHead>Via</TableHead>
                  <TableHead>End</TableHead>
                  <TableHead>Item</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Est PAG</TableHead>
                  <TableHead>Flt Nbr</TableHead>
                  <TableHead>Flt Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {results.map((b) => (
                  <TableRow key={b.id} data-testid='awb-result'>
                    <TableCell className='w-px border-e'>
                      <div className={rowActionsGrid}>
                        <Button
                          size='icon'
                          variant='outline'
                          className='size-7 text-sky-600 dark:text-sky-400'
                          aria-label={`Select booking ${b.id}`}
                          onClick={() => onPick(b)}
                        >
                          <MousePointerClick className='size-4' />
                        </Button>
                      </div>
                    </TableCell>
                    <TableCell>{staffById(b.agentId)?.name ?? '-'}</TableCell>
                    <TableCell className='font-mono whitespace-pre'>
                      {b.awbNbrs.map(formatAwb).join('\n')}
                    </TableCell>
                    <TableCell>{b.customerName}</TableCell>
                    <TableCell>{b.dateCreated}</TableCell>
                    <TableCell>{b.startStn}</TableCell>
                    <TableCell>{b.viaStn || '-'}</TableCell>
                    <TableCell>{b.endStn}</TableCell>
                    <TableCell>{b.itemDetails}</TableCell>
                    <TableCell className='max-w-48 truncate'>
                      {b.itemDescription || '-'}
                    </TableCell>
                    <TableCell>{b.estPag}</TableCell>
                    <TableCell className='whitespace-nowrap'>
                      {b.fltNbr1}
                    </TableCell>
                    <TableCell>{b.fltDate1}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
