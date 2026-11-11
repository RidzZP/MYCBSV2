import { useMemo, useState } from 'react'
import { Search, X } from 'lucide-react'
import { useSimulatedLoading } from '@/hooks/use-simulated-loading'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  CommercialPage,
  TableSkeleton,
} from '@/features/commercial/components/commercial-page'
import { useDebouncedValue, useSectionState } from '../components/hooks'
import { ExpandAllCheckbox, Highlight, Section } from '../components/shared'
import { delayCodeGroups } from '../data/delay-codes'

/** MYINDODelayCodes.aspx — IATA delay code reference. */
export function DelayCodes() {
  const loading = useSimulatedLoading('delay-codes')
  const [query, setQuery] = useState('')
  const q = useDebouncedValue(query).trim().toLowerCase()
  const sections = useSectionState(delayCodeGroups.map((g) => g.digit))

  const groups = useMemo(
    () =>
      delayCodeGroups
        .map((g) => ({
          ...g,
          codes: q
            ? g.codes.filter(
                (c) =>
                  c.code.includes(q) || c.description.toLowerCase().includes(q)
              )
            : g.codes,
        }))
        .filter((g) => g.codes.length > 0),
    [q]
  )
  const total = groups.reduce((s, g) => s + g.codes.length, 0)

  return (
    <CommercialPage
      title='Delay Codes'
      description='Flight Operations — IATA standard delay codes.'
    >
      <Card className='py-4'>
        <CardContent className='flex flex-wrap items-center gap-3 px-4'>
          <div className='relative w-full sm:w-80'>
            <Search className='absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground' />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder='Search code or description…'
              className='ps-8'
              aria-label='Search delay codes'
            />
          </div>
          {query && (
            <Button variant='ghost' size='sm' onClick={() => setQuery('')}>
              <X /> Clear
            </Button>
          )}
          <span
            className='text-sm text-muted-foreground'
            data-testid='dc-count'
          >
            {total} code{total === 1 ? '' : 's'}
          </span>
          <div className='ms-auto'>
            <ExpandAllCheckbox
              id='dc-expand-all'
              checked={sections.expandAll}
              onChange={sections.setExpandAll}
            />
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <TableSkeleton rows={8} withToolbar={false} />
      ) : groups.length === 0 ? (
        <p className='py-8 text-center text-sm text-muted-foreground'>
          No delay code matches “{query}”.
        </p>
      ) : (
        <div className='grid gap-3 xl:grid-cols-2'>
          {groups.map((g) => (
            <Section
              key={g.digit}
              title={g.title}
              meta={<Badge variant='secondary'>{g.codes.length}</Badge>}
              open={sections.isOpen(g.digit)}
              onOpenChange={(o) => sections.toggle(g.digit, o)}
              testId='dc-group'
            >
              <div className='mb-3 space-y-1 text-sm text-muted-foreground'>
                {g.description.map((d) => (
                  <p key={d}>{d}</p>
                ))}
              </div>
              <div className='overflow-hidden rounded-md border'>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className='w-16'>Code</TableHead>
                      <TableHead>Description</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {g.codes.map((c) => (
                      <TableRow key={c.code}>
                        <TableCell className='font-mono font-semibold'>
                          <Highlight text={c.code} query={q} />
                        </TableCell>
                        <TableCell className='whitespace-normal'>
                          <Highlight text={c.description} query={q} />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </Section>
          ))}
        </div>
      )}
    </CommercialPage>
  )
}
