import { Fragment, useMemo, useState } from 'react'
import { Search, X } from 'lucide-react'
import { cn } from '@/lib/utils'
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
import {
  b737_300,
  b737_400,
  b737_800,
  classicList,
  type FleetType,
  ngList,
  type OlValue,
  type OperatingListRow,
} from '../data/flt-ops-list'

const fmt = (v: OlValue) =>
  v === null ? '' : v === 'N/A' ? 'N/A' : v.toLocaleString('en-US')

const lists = [
  {
    id: 'classic',
    title: 'Boeing 737 Operating List — 737-300 / 737-400',
    rows: classicList,
    fleets: [b737_300, b737_400],
  },
  {
    id: 'ng',
    title: 'Boeing 737 Operating List — 737-800',
    rows: ngList,
    fleets: [b737_800],
  },
]

/** MYINDOOL2022.aspx — published operating list (Excel sheet 2022-10-07). */
export function FltOpsList() {
  const loading = useSimulatedLoading('flt-ops-list')
  const [query, setQuery] = useState('')
  const q = useDebouncedValue(query).trim().toUpperCase()
  const sections = useSectionState(lists.map((l) => l.id))

  const filtered = useMemo(
    () =>
      lists.map((l) => ({
        ...l,
        rows: q
          ? l.rows.filter(
              (r) => r.sector.includes(q) || r.alternate.includes(q)
            )
          : l.rows,
      })),
    [q]
  )

  return (
    <CommercialPage
      title='Flt Ops List'
      description='Flight Operations — Operating List (distance, times, trip / block fuel and gross payload per sector).'
    >
      <Card className='py-4'>
        <CardContent className='flex flex-wrap items-center gap-3 px-4'>
          <div className='relative w-full sm:w-80'>
            <Search className='absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground' />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder='Search sector or alternate (e.g. CGK, SIN-CGK)…'
              className='ps-8'
              aria-label='Search sector'
            />
          </div>
          {query && (
            <Button variant='ghost' size='sm' onClick={() => setQuery('')}>
              <X /> Clear
            </Button>
          )}
          <span className='text-sm text-muted-foreground'>
            Weights in kg · distance in nm · times in hh:mm
          </span>
          <div className='ms-auto'>
            <ExpandAllCheckbox
              id='ol-expand-all'
              checked={sections.expandAll}
              onChange={sections.setExpandAll}
            />
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <TableSkeleton rows={10} withToolbar={false} />
      ) : (
        filtered.map((l) => (
          <Section
            key={l.id}
            title={l.title}
            meta={
              <Badge variant='secondary' data-testid={`ol-count-${l.id}`}>
                {l.rows.length} sectors
              </Badge>
            }
            open={sections.isOpen(l.id)}
            onOpenChange={(o) => sections.toggle(l.id, o)}
          >
            {l.rows.length === 0 ? (
              <p className='py-4 text-center text-sm text-muted-foreground'>
                No sector matches “{query}”.
              </p>
            ) : (
              <OperatingTable rows={l.rows} fleets={l.fleets} query={q} />
            )}
          </Section>
        ))
      )}
    </CommercialPage>
  )
}

function OperatingTable({
  rows,
  fleets,
  query,
}: {
  rows: OperatingListRow[]
  fleets: FleetType[]
  query: string
}) {
  const fleetBorder = 'border-s'
  return (
    <div className='max-h-[70vh] overflow-auto rounded-md border [&_[data-slot=table-container]]:overflow-visible'>
      <Table className='text-xs [&_td]:text-center [&_th]:text-center'>
        <TableHeader className='sticky top-0 z-10'>
          <TableRow>
            <TableHead rowSpan={2} className='text-start!'>
              Sector
            </TableHead>
            <TableHead rowSpan={2}>Dist nm</TableHead>
            <TableHead rowSpan={2}>Alternate</TableHead>
            <TableHead colSpan={2}>Time - Hrs</TableHead>
            {fleets.map((f) => (
              <TableHead
                key={f.key}
                colSpan={2 + f.payloadRegs.length}
                className={fleetBorder}
              >
                {f.name}
              </TableHead>
            ))}
          </TableRow>
          <TableRow>
            <TableHead>Flight</TableHead>
            <TableHead>Block</TableHead>
            {fleets.map((f) => (
              <Fragment key={f.key}>
                <TableHead className={fleetBorder}>Trip Fuel</TableHead>
                <TableHead>Block Fuel</TableHead>
                {f.payloadRegs.map((reg, i) => (
                  <TableHead key={`${reg}-${i}`} title='Gross payload (kg)'>
                    {reg}
                  </TableHead>
                ))}
              </Fragment>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r, i) => (
            <TableRow key={`${r.sector}-${i}`} data-testid='ol-row'>
              <TableCell className='text-start! font-semibold'>
                <Highlight text={r.sector} query={query} />
              </TableCell>
              <TableCell>{r.distance.toLocaleString('en-US')}</TableCell>
              <TableCell>
                <Highlight text={r.alternate} query={query} />
              </TableCell>
              <TableCell>{r.flightTime}</TableCell>
              <TableCell>{r.blockTime}</TableCell>
              {fleets.map((f) => {
                const fig = r.figures[f.key]
                return (
                  <Fragment key={f.key}>
                    <TableCell className={fleetBorder}>
                      {fmt(fig.tripFuel)}
                    </TableCell>
                    <TableCell>{fmt(fig.blockFuel)}</TableCell>
                    {fig.payload.map((p, j) => (
                      <TableCell
                        key={j}
                        className={cn(p === 'N/A' && 'text-muted-foreground')}
                      >
                        {fmt(p)}
                      </TableCell>
                    ))}
                  </Fragment>
                )
              })}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
