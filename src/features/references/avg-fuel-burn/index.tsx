import { useState } from 'react'
import { Search } from 'lucide-react'
import { useScrollAfterLoad } from '@/hooks/use-scroll-after-load'
import { useSimulatedLoading } from '@/hooks/use-simulated-loading'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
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
  CommercialPage,
  TableSkeleton,
} from '@/features/commercial/components/commercial-page'
import {
  fuelAircraft,
  fuelBurnRows,
  fuelMonths,
  KG_TO_LB,
  type FuelBurnRow,
} from '../data/fuel-burn'

const ALL = '__all__'

const fmt = (v: number | null, uom: string) =>
  v === null
    ? '0'
    : `${v.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })} ${uom}`

type Query = { month: string; sector: string; nonce: number }

/** AvgStnFuelBurn.aspx — Average Fuel Burn (Block/Hrs) per sector. */
export function AvgFuelBurn() {
  const [month, setMonth] = useState(ALL)
  const [sector, setSector] = useState('')
  const [search, setSearch] = useState<Query | null>(null)
  const loading = useSimulatedLoading(
    search ? `${search.month}|${search.sector}|${search.nonce}` : 'none'
  )
  const { ref, requestScroll } = useScrollAfterLoad(loading)

  const run = (e: React.FormEvent) => {
    e.preventDefault()
    setSearch((s) => ({
      month,
      sector: sector.trim().toUpperCase(),
      nonce: (s?.nonce ?? 0) + 1,
    }))
    requestScroll()
  }

  let rows: FuelBurnRow[] = []
  if (search)
    rows = fuelBurnRows.filter(
      (r) =>
        (!search.sector || r.sectors.includes(search.sector)) &&
        (search.month === ALL || r.monthYear === search.month)
    )
  // legacy: hide Month when one month is chosen, Sectors when a full sector is typed
  const showMonth = search?.month === ALL
  const showSector = (search?.sector.length ?? 0) < 7

  return (
    <CommercialPage title='Flt Operations'>
      <Card className='gap-4 py-4'>
        <CardHeader className='px-4'>
          <CardTitle>Average Fuel Burn (Block/Hrs)</CardTitle>
          <CardDescription>
            <b className='text-foreground'>Result:</b> Converted Weight · 1 kg ={' '}
            {KG_TO_LB} lb
          </CardDescription>
        </CardHeader>
        <CardContent className='px-4'>
          <form onSubmit={run} className='flex flex-wrap items-center gap-2'>
            <Select value={month} onValueChange={setMonth}>
              <SelectTrigger className='w-44' aria-label='Month'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>-- Select Month --</SelectItem>
                {fuelMonths.map((m) => (
                  <SelectItem key={m} value={m}>
                    {m}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input
              value={sector}
              onChange={(e) => setSector(e.target.value)}
              placeholder='Input sector (SIN-CGK, SIN, CGK)'
              className='w-64'
              aria-label='Sector'
            />
            <Button type='submit'>
              <Search /> Search
            </Button>
          </form>
        </CardContent>
      </Card>

      {search && (
        <Card ref={ref} className='scroll-mt-20 py-4'>
          <CardContent className='px-4'>
            {loading ? (
              <TableSkeleton rows={8} withToolbar={false} />
            ) : rows.length === 0 ? (
              <p className='py-6 text-center text-sm text-destructive'>
                No data available.
              </p>
            ) : (
              <div className='max-h-[75vh] overflow-auto rounded-md border [&_[data-slot=table-container]]:overflow-visible'>
                <Table className='text-xs [&_td]:text-center [&_th]:text-center'>
                  <TableHeader className='sticky top-0 z-10'>
                    <TableRow>
                      <TableHead>SN</TableHead>
                      {showMonth && <TableHead>Month</TableHead>}
                      {showSector && <TableHead>Sectors</TableHead>}
                      {fuelAircraft.map((a) => (
                        <TableHead key={a.acReg}>{a.acReg}</TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((r, i) => (
                      <TableRow
                        key={`${r.sortKey}-${r.sectors}`}
                        data-testid='fuel-row'
                      >
                        <TableCell>{i + 1}</TableCell>
                        {showMonth && <TableCell>{r.monthYear}</TableCell>}
                        {showSector && (
                          <TableCell className='font-semibold'>
                            {r.sectors}
                          </TableCell>
                        )}
                        {fuelAircraft.map((a) => (
                          <TableCell
                            key={a.acReg}
                            className={
                              r.values[a.acReg] === null
                                ? 'text-muted-foreground'
                                : undefined
                            }
                          >
                            {fmt(r.values[a.acReg], a.uom)}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </CommercialPage>
  )
}
