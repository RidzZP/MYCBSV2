import { useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Filter,
  Plus,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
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
import { rowActionsGrid } from '@/components/row-actions'
import { FlightOpsPage } from '../components/flight-ops-page'
import { useFlightOpsStore } from '../data/store'

export function MissingEodr() {
  const [selectedMonth, setSelectedMonth] = useState('11')
  const [selectedYear, setSelectedYear] = useState('2026')

  const legs = useFlightOpsStore((s) => s.legs)
  const odrs = useFlightOpsStore((s) => s.odrs)

  // Find arrived flight legs that do NOT have a matching ODR record
  const missingLegs = useMemo(() => {
    const odrFlightKeys = new Set(
      odrs.map((o) => `${o.fltNbr.replace(/\s/g, '')}|${o.fltDate}`)
    )

    return legs.filter((l) => {
      const legDateParts = l.date.split('-') // ["2026", "11", "10"]
      if (
        legDateParts[0] !== selectedYear ||
        legDateParts[1] !== selectedMonth
      ) {
        return false
      }
      const key = `${l.fltNbr.replace(/\s/g, '')}|${l.date}`
      return !odrFlightKeys.has(key) && l.status === 'ARRIVED'
    })
  }, [legs, odrs, selectedYear, selectedMonth])

  return (
    <FlightOpsPage
      title='Flight Ops - Missing eODR Monitor'
      description='Audit and detect completed flights with missing or unfilled electronic Occurrence Data Reports.'
    >
      <div className='flex flex-col gap-4'>
        {/* Filter Card */}
        <Card className='gap-3 py-4'>
          <CardHeader className='flex flex-row items-center justify-between px-4 pb-0'>
            <div className='flex items-center gap-2'>
              <Filter className='size-4 text-primary' />
              <CardTitle className='text-sm font-semibold'>
                Audit Period
              </CardTitle>
            </div>
            <div className='flex items-center gap-2 text-xs'>
              <span className='text-muted-foreground'>Total Missing:</span>
              <Badge
                variant={missingLegs.length > 0 ? 'destructive' : 'default'}
              >
                {missingLegs.length} flight(s)
              </Badge>
            </div>
          </CardHeader>
          <CardContent className='flex flex-wrap gap-3 px-4 sm:flex-nowrap'>
            <div className='w-full sm:w-44'>
              <Select value={selectedMonth} onValueChange={setSelectedMonth}>
                <SelectTrigger className='h-8 text-xs'>
                  <SelectValue placeholder='Select Month' />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value='01'>January</SelectItem>
                  <SelectItem value='02'>February</SelectItem>
                  <SelectItem value='03'>March</SelectItem>
                  <SelectItem value='04'>April</SelectItem>
                  <SelectItem value='05'>May</SelectItem>
                  <SelectItem value='06'>June</SelectItem>
                  <SelectItem value='07'>July</SelectItem>
                  <SelectItem value='08'>August</SelectItem>
                  <SelectItem value='09'>September</SelectItem>
                  <SelectItem value='10'>October</SelectItem>
                  <SelectItem value='11'>November</SelectItem>
                  <SelectItem value='12'>December</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className='w-full sm:w-36'>
              <Select value={selectedYear} onValueChange={setSelectedYear}>
                <SelectTrigger className='h-8 text-xs'>
                  <SelectValue placeholder='Select Year' />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value='2026'>2026</SelectItem>
                  <SelectItem value='2025'>2025</SelectItem>
                  <SelectItem value='2024'>2024</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Missing Table */}
        <Card className='gap-3 py-4'>
          <CardHeader className='px-4 pb-0'>
            <CardTitle className='text-base font-semibold'>
              Unfilled eODR Flights ({missingLegs.length})
            </CardTitle>
            <CardDescription>
              Flights listed below have operated and arrived, but no
              corresponding eODR entry exists.
            </CardDescription>
          </CardHeader>
          <CardContent className='px-4'>
            {missingLegs.length === 0 ? (
              <div className='flex flex-col items-center justify-center rounded-lg border border-dashed py-14 text-center text-muted-foreground'>
                <CheckCircle2 className='mb-2 size-8 text-emerald-500' />
                <p className='text-sm font-medium text-foreground'>
                  All eODRs Complete!
                </p>
                <p className='text-xs text-muted-foreground'>
                  No missing or unfilled eODR flight logs for this period.
                </p>
              </div>
            ) : (
              <div className='overflow-x-auto rounded-md border'>
                <Table className='text-xs'>
                  <TableHeader>
                    <TableRow className='bg-muted/50'>
                      <TableHead className='w-px text-center'>Action</TableHead>
                      <TableHead>AC Reg</TableHead>
                      <TableHead>Date (UTC)</TableHead>
                      <TableHead>Flight</TableHead>
                      <TableHead>Route</TableHead>
                      <TableHead>STD / ATD</TableHead>
                      <TableHead>STA / ATA</TableHead>
                      <TableHead>Crew</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {missingLegs.map((leg) => (
                      <TableRow key={leg.id}>
                        <TableCell className='w-px border-e'>
                          <div className={rowActionsGrid}>
                            <Button
                              size='sm'
                              variant='outline'
                              asChild
                              className='h-7 text-xs'
                            >
                              <Link to='/flight-ops/e-odr'>
                                Create eODR{' '}
                                <ArrowRight className='ml-1 size-3' />
                              </Link>
                            </Button>
                          </div>
                        </TableCell>
                        <TableCell className='font-bold'>
                          {leg.tailNbr}
                        </TableCell>
                        <TableCell>{leg.date}</TableCell>
                        <TableCell className='font-semibold'>
                          {leg.fltNbr}
                        </TableCell>
                        <TableCell>
                          {leg.depStn} → {leg.arrStn}
                        </TableCell>
                        <TableCell>
                          {leg.std} / {leg.atd || '-'}
                        </TableCell>
                        <TableCell>
                          {leg.sta} / {leg.ata || '-'}
                        </TableCell>
                        <TableCell className='max-w-[140px] truncate'>
                          {leg.cpt1 || '-'} / {leg.fo1 || '-'}
                        </TableCell>
                        <TableCell>
                          <Badge variant='destructive' className='text-[10px]'>
                            Missing eODR
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </FlightOpsPage>
  )
}
