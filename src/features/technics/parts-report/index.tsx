import { useMemo, useState } from 'react'
import { format } from 'date-fns'
import { FileSpreadsheet, FilterX } from 'lucide-react'
import { toast } from 'sonner'
import { useScrollAfterLoad } from '@/hooks/use-scroll-after-load'
import { useSimulatedLoading } from '@/hooks/use-simulated-loading'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  CommercialPage as Page,
  TableSkeleton,
} from '@/features/commercial/components/commercial-page'
import { Field } from '../components/field'
import { downloadCsv, useDebouncedValue } from '../components/lib'
import { NoAccess, Pager, SearchSelect, ToneBadge } from '../components/ui'
import { aircraftRegs } from '../data/mock'
import { useTechnicsAccess, useTechnicsStore } from '../data/store'
import { typeCodes, typeName } from '../data/types'

const PAGE_SIZE = 20
const ALL = 'ALL'
const SVC = ['SVC', 'SERVICEABLE', 'SERVICABLE']
const US = ['US', 'UNSUC', 'USV', 'U/S', 'UNSERVICEABLE', 'UNSERVICABLE']

type ReportRow = {
  key: string
  partNbr: string
  name: string
  type: string
  station: string
  stationId: string
  qty: number
  svcQty: number
  usQty: number
  minStock: number
  statusCodes: Map<string, number>
  applicability: string[]
  latest: string
}

const fmtQty = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2))

export function PartsReport() {
  const { can } = useTechnicsAccess()
  const parts = useTechnicsStore((s) => s.parts)
  const masterParts = useTechnicsStore((s) => s.masterParts)
  const stations = useTechnicsStore((s) => s.stations)
  const states = useTechnicsStore((s) => s.states)

  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [applicability, setApplicability] = useState('')
  const [station, setStation] = useState('')
  const [type, setType] = useState<string>(ALL)
  const [page, setPage] = useState(1)
  const dSearch = useDebouncedValue(search)

  const filterKey = `${dSearch}|${status}|${applicability}|${station}|${type}`
  const loading = useSimulatedLoading(`parts-report|${filterKey}`)
  const { ref: resultRef, requestScroll } = useScrollAfterLoad(loading)

  /** PartRows CTE: one row per Part Number + type + station. */
  const report = useMemo(() => {
    const stateCode = new Map(
      states.map((s) => [s.id, (s.code || s.name).toUpperCase()])
    )
    const stationName = new Map(stations.map((s) => [s.id, s.name]))
    const master = new Map(masterParts.map((m) => [m.partNbr, m]))
    const live = new Map<string, Set<string>>()
    for (const p of parts)
      if (!p.unused && p.liveAcReg) {
        if (!live.has(p.partNbr)) live.set(p.partNbr, new Set())
        live.get(p.partNbr)!.add(p.liveAcReg)
      }
    const rows = new Map<string, ReportRow>()
    for (const p of parts) {
      if (p.unused) continue
      const key = `${p.partNbr}|${p.type}|${p.stationId}`
      const m = master.get(p.partNbr)
      let row = rows.get(key)
      if (!row) {
        row = {
          key,
          partNbr: p.partNbr,
          name: m?.name ?? '-',
          type: p.type,
          station: stationName.get(p.stationId) ?? 'Unassigned',
          stationId: p.stationId,
          qty: 0,
          svcQty: 0,
          usQty: 0,
          minStock: m?.minQty ?? 0,
          statusCodes: new Map(),
          applicability: [
            ...new Set([
              ...(m?.aircraft ?? []),
              ...(live.get(p.partNbr) ?? []),
            ]),
          ].sort(),
          latest: p.updatedAt,
        }
        rows.set(key, row)
      }
      const code = stateCode.get(p.stateId) ?? 'N/A'
      row.qty += p.qty
      if (SVC.includes(code)) row.svcQty += p.qty
      if (US.includes(code)) row.usQty += p.qty
      row.statusCodes.set(code, (row.statusCodes.get(code) ?? 0) + p.qty)
      if (p.updatedAt > row.latest) row.latest = p.updatedAt
    }
    return [...rows.values()].sort(
      (a, b) =>
        b.latest.localeCompare(a.latest) ||
        a.partNbr.localeCompare(b.partNbr) ||
        a.station.localeCompare(b.station)
    )
  }, [parts, masterParts, stations, states])

  const rows = useMemo(() => {
    const tokens = dSearch
      .toLowerCase()
      .split(/[\s,]+/)
      .filter(Boolean)
    return report.filter((r) => {
      if (status && !r.statusCodes.has(status)) return false
      if (applicability && !r.applicability.includes(applicability))
        return false
      if (station && r.stationId !== station) return false
      if (type !== ALL && r.type !== type) return false
      const text =
        `${r.partNbr} ${r.name} ${r.applicability.join(' ')} ${r.type} ${r.station}`.toLowerCase()
      return tokens.every((t) => text.includes(t))
    })
  }, [report, dSearch, status, applicability, station, type])

  if (!can('TECHNICS.PARTS_REPORT.VIEW'))
    return (
      <Page title='Parts Report'>
        <NoAccess feature='Parts Report' />
      </Page>
    )

  const pageRows = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const statusCodes = [
    ...new Set(states.map((s) => (s.code || s.name).toUpperCase())),
  ]

  const setFilter =
    <T,>(setter: (v: T) => void) =>
    (v: T) => {
      setter(v)
      setPage(1)
      requestScroll()
    }

  const exportCsv = () => {
    downloadCsv(
      `PartsReport_${format(new Date(), 'yyyyMMdd_HHmmss')}.csv`,
      [
        'No.',
        'Parts Description',
        'P/N',
        'Category',
        'Station',
        'Status',
        'QTY',
        'SVC QTY',
        'U/S QTY',
        'P/N Min Stock',
        'Applicability',
      ],
      rows.map((r, i) => [
        i + 1,
        r.name,
        r.partNbr,
        typeName(r.type),
        r.station,
        [...r.statusCodes].map(([c, q]) => `${c}: ${fmtQty(q)}`).join('; '),
        fmtQty(r.qty),
        fmtQty(r.svcQty),
        fmtQty(r.usQty),
        fmtQty(r.minStock),
        r.applicability.join(', '),
      ])
    )
    toast.success(`Exported ${rows.length} rows`)
  }

  return (
    <Page
      title='Parts Report'
      description='Stock per part number and station, with serviceable / unserviceable quantities.'
    >
      <Card className='gap-3 py-4'>
        <CardHeader className='px-4'>
          <CardTitle className='text-base'>
            Advanced Search &amp; Filter
          </CardTitle>
        </CardHeader>
        <CardContent className='flex flex-col gap-3 px-4'>
          <div className='grid gap-3 md:grid-cols-2 xl:grid-cols-[minmax(0,2fr)_repeat(4,minmax(0,1fr))]'>
            <Field label='Part Search' htmlFor='pr-search'>
              <Input
                id='pr-search'
                placeholder='Search part number, description, aircraft, or Station...'
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setPage(1)
                }}
              />
            </Field>
            <Field label='Status'>
              <SearchSelect
                value={status}
                onChange={setFilter(setStatus)}
                allLabel='All Statuses'
                options={statusCodes.map((c) => ({
                  value: c,
                  label: c,
                  hint: states.find((s) => s.code.toUpperCase() === c)?.name,
                }))}
              />
            </Field>
            <Field label='Applicability'>
              <SearchSelect
                value={applicability}
                onChange={setFilter(setApplicability)}
                allLabel='All Aircraft'
                options={aircraftRegs.map((r) => ({ value: r, label: r }))}
              />
            </Field>
            <Field label='Station'>
              <SearchSelect
                value={station}
                onChange={setFilter(setStation)}
                allLabel='All Stations'
                options={stations.map((s) => ({ value: s.id, label: s.name }))}
              />
            </Field>
            <Field label='Part Type'>
              <Select value={type} onValueChange={setFilter(setType)}>
                <SelectTrigger className='w-full'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>All Types</SelectItem>
                  {typeCodes.map((t) => (
                    <SelectItem key={t.code} value={t.code}>
                      {t.code}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>
          <div className='flex justify-end gap-2'>
            <Button
              variant='outline'
              onClick={() => {
                setSearch('')
                setStatus('')
                setApplicability('')
                setStation('')
                setType(ALL)
                setPage(1)
              }}
            >
              <FilterX /> Clear
            </Button>
            {can('TECHNICS.PARTS_REPORT.EXPORT') && (
              <Button
                variant='info'
                onClick={exportCsv}
                disabled={!rows.length}
              >
                <FileSpreadsheet /> Export Excel
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <Card ref={resultRef} className='scroll-mt-20 gap-3 py-4'>
        <CardHeader className='flex items-center justify-between px-4'>
          <CardTitle className='text-base'>Part Recordset</CardTitle>
          <span className='text-sm text-muted-foreground'>
            {rows.length} rows
          </span>
        </CardHeader>
        <CardContent className='flex flex-col gap-3 px-4'>
          {loading ? (
            <TableSkeleton rows={10} withToolbar={false} />
          ) : (
            <>
              <div className='rounded-md border'>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className='w-12'>No.</TableHead>
                      <TableHead>Parts Description</TableHead>
                      <TableHead>P/N</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Station</TableHead>
                      <TableHead>Stock Status</TableHead>
                      <TableHead>Applicability</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pageRows.length === 0 && (
                      <TableRow>
                        <TableCell
                          colSpan={7}
                          className='h-24 text-center text-muted-foreground'
                        >
                          No parts match the filters.
                        </TableCell>
                      </TableRow>
                    )}
                    {pageRows.map((r, i) => (
                      <TableRow key={r.key} data-testid='report-row'>
                        <TableCell>{(page - 1) * PAGE_SIZE + i + 1}</TableCell>
                        <TableCell className='max-w-64 whitespace-normal'>
                          {r.name}
                        </TableCell>
                        <TableCell className='font-semibold'>
                          {r.partNbr}
                        </TableCell>
                        <TableCell>
                          <Badge variant='outline'>{typeName(r.type)}</Badge>
                        </TableCell>
                        <TableCell>{r.station}</TableCell>
                        <TableCell>
                          <div className='flex flex-wrap gap-1'>
                            <ToneBadge tone='success'>
                              SVC: {fmtQty(r.svcQty)}
                            </ToneBadge>
                            <ToneBadge tone='danger'>
                              U/S: {fmtQty(r.usQty)}
                            </ToneBadge>
                            <ToneBadge
                              tone={
                                r.type === 'CON' &&
                                r.minStock > 0 &&
                                r.svcQty <= r.minStock
                                  ? 'warning'
                                  : 'muted'
                              }
                              title='P/N master minimum stock, repeated for each Station'
                            >
                              Min: {fmtQty(r.minStock)}
                            </ToneBadge>
                          </div>
                        </TableCell>
                        <TableCell className='max-w-72 whitespace-normal'>
                          <div className='flex flex-wrap gap-1'>
                            {r.applicability.length ? (
                              r.applicability.map((a) => (
                                <Badge key={a} variant='secondary'>
                                  {a}
                                </Badge>
                              ))
                            ) : (
                              <span className='text-muted-foreground'>
                                Not specified
                              </span>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <Pager
                page={page}
                pageSize={PAGE_SIZE}
                total={rows.length}
                onPage={setPage}
                unit='rows'
              />
            </>
          )}
        </CardContent>
      </Card>
    </Page>
  )
}
