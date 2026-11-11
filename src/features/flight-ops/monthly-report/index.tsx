import { useMemo, useState } from 'react'
import { Download, Filter, Plane, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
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
import { FlightOpsPage } from '../components/flight-ops-page'
import { useFlightOpsStore } from '../data/store'

export function MonthlyReport() {
  const legs = useFlightOpsStore((s) => s.legs)

  const [depStn, setDepStn] = useState('ALL')
  const [arrStn, setArrStn] = useState('ALL')
  const [tailReg, setTailReg] = useState('ALL')
  const [startDate, setStartDate] = useState('2026-11-01')
  const [endDate, setEndDate] = useState('2026-11-30')

  const availableStations = useMemo(() => {
    const stns = new Set<string>()
    legs.forEach((l) => {
      stns.add(l.depStn)
      stns.add(l.arrStn)
    })
    return Array.from(stns).sort()
  }, [legs])

  const availableTails = useMemo(() => {
    return Array.from(new Set(legs.map((l) => l.tailNbr))).sort()
  }, [legs])

  const filteredLegs = useMemo(() => {
    return legs.filter((l) => {
      if (depStn !== 'ALL' && l.depStn !== depStn) return false
      if (arrStn !== 'ALL' && l.arrStn !== arrStn) return false
      if (tailReg !== 'ALL' && l.tailNbr !== tailReg) return false
      if (startDate && l.date < startDate) return false
      if (endDate && l.date > endDate) return false
      return true
    })
  }, [legs, depStn, arrStn, tailReg, startDate, endDate])

  const totals = useMemo(() => {
    const totalFlights = filteredLegs.length
    const totalBlockHrs = filteredLegs.reduce(
      (s, l) => s + (l.actualBlockHrs || 0),
      0
    )
    const totalFltHrs = filteredLegs.reduce(
      (s, l) => s + (l.actualFltHrs || 0),
      0
    )
    const totalFuel = filteredLegs.reduce((s, l) => s + (l.tripFuel || 0), 0)
    return { totalFlights, totalBlockHrs, totalFltHrs, totalFuel }
  }, [filteredLegs])

  const handleDownloadCsv = () => {
    if (!filteredLegs.length) {
      toast.error('No records match current filter criteria')
      return
    }

    const headers = [
      'Date',
      'TailNbr',
      'FltNbr',
      'DepStn',
      'ArrStn',
      'STD',
      'ATD',
      'STA',
      'ATA',
      'BlockHrs',
      'FltHrs',
      'TripFuel_kg',
      'Status',
    ]

    const rows = filteredLegs.map((l) =>
      [
        l.date,
        l.tailNbr,
        l.fltNbr,
        l.depStn,
        l.arrStn,
        l.std,
        l.atd || '',
        l.sta,
        l.ata || '',
        l.actualBlockHrs || 0,
        l.actualFltHrs || 0,
        l.tripFuel || 0,
        l.status,
      ].join(',')
    )

    const blob = new Blob([[headers.join(','), ...rows].join('\n')], {
      type: 'text/csv;charset=utf-8;',
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `FlightOps_MonthlyReport_${startDate}_to_${endDate}.csv`
    a.click()
    URL.revokeObjectURL(url)
    toast.success('Downloaded monthly report CSV!')
  }

  const handleResetFilters = () => {
    setDepStn('ALL')
    setArrStn('ALL')
    setTailReg('ALL')
    setStartDate('2026-11-01')
    setEndDate('2026-11-30')
  }

  return (
    <FlightOpsPage
      title='Flight Ops - Monthly Operations Report'
      description='Consolidated operational reports filtered by departure/arrival stations, aircraft tail, and date periods.'
      actions={
        <Button variant='info' onClick={handleDownloadCsv} className='gap-1.5'>
          <Download className='size-4' /> Download Excel/CSV
        </Button>
      }
    >
      <div className='flex flex-col gap-4'>
        {/* Filter Card */}
        <Card className='gap-3 py-4'>
          <CardHeader className='flex flex-row items-center justify-between px-4 pb-0'>
            <div className='flex items-center gap-2'>
              <Filter className='size-4 text-primary' />
              <CardTitle className='text-sm font-semibold'>
                Report Filters
              </CardTitle>
            </div>
            <Button
              size='sm'
              variant='ghost'
              onClick={handleResetFilters}
              className='h-7 text-xs'
            >
              <RefreshCw className='mr-1 size-3' /> Reset Filters
            </Button>
          </CardHeader>
          <CardContent className='grid grid-cols-1 gap-3 px-4 sm:grid-cols-2 md:grid-cols-5'>
            {/* Dep Station */}
            <div className='space-y-1 text-xs'>
              <Label className='text-[11px] font-semibold'>
                Departure Station
              </Label>
              <Select value={depStn} onValueChange={setDepStn}>
                <SelectTrigger className='h-8 text-xs'>
                  <SelectValue placeholder='All Departure' />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value='ALL'>All Departure Stations</SelectItem>
                  {availableStations.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Arr Station */}
            <div className='space-y-1 text-xs'>
              <Label className='text-[11px] font-semibold'>
                Arrival Station
              </Label>
              <Select value={arrStn} onValueChange={setArrStn}>
                <SelectTrigger className='h-8 text-xs'>
                  <SelectValue placeholder='All Arrival' />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value='ALL'>All Arrival Stations</SelectItem>
                  {availableStations.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Aircraft Reg */}
            <div className='space-y-1 text-xs'>
              <Label className='text-[11px] font-semibold'>
                Aircraft Tail Reg
              </Label>
              <Select value={tailReg} onValueChange={setTailReg}>
                <SelectTrigger className='h-8 text-xs'>
                  <SelectValue placeholder='All Aircraft' />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value='ALL'>
                    All Aircraft Registrations
                  </SelectItem>
                  {availableTails.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Start Date */}
            <div className='space-y-1 text-xs'>
              <Label className='text-[11px] font-semibold'>Start Date</Label>
              <Input
                type='date'
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className='h-8 text-xs'
              />
            </div>

            {/* End Date */}
            <div className='space-y-1 text-xs'>
              <Label className='text-[11px] font-semibold'>End Date</Label>
              <Input
                type='date'
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className='h-8 text-xs'
              />
            </div>
          </CardContent>
        </Card>

        {/* Aggregated KPI Cards */}
        <div className='grid grid-cols-2 gap-3 sm:grid-cols-4'>
          <Card className='gap-1 p-3'>
            <div className='text-[11px] font-medium text-muted-foreground'>
              Total Flights Filtered
            </div>
            <div className='text-xl font-bold'>{totals.totalFlights}</div>
          </Card>
          <Card className='gap-1 p-3'>
            <div className='text-[11px] font-medium text-muted-foreground'>
              Total Block Hours
            </div>
            <div className='text-xl font-bold'>
              {totals.totalBlockHrs.toFixed(1)} hrs
            </div>
          </Card>
          <Card className='gap-1 p-3'>
            <div className='text-[11px] font-medium text-muted-foreground'>
              Total Flight Hours
            </div>
            <div className='text-xl font-bold'>
              {totals.totalFltHrs.toFixed(1)} hrs
            </div>
          </Card>
          <Card className='gap-1 p-3'>
            <div className='text-[11px] font-medium text-muted-foreground'>
              Total Fuel Consumption
            </div>
            <div className='text-xl font-bold'>
              {totals.totalFuel.toLocaleString()} kg
            </div>
          </Card>
        </div>

        {/* Results Table */}
        <Card className='gap-3 py-4'>
          <CardHeader className='px-4 pb-0'>
            <CardTitle className='text-base font-semibold'>
              Filtered Flight Movements
            </CardTitle>
            <CardDescription>
              Displaying operations records for period {startDate} to {endDate}
            </CardDescription>
          </CardHeader>
          <CardContent className='px-4'>
            {filteredLegs.length === 0 ? (
              <div className='flex flex-col items-center justify-center rounded-lg border border-dashed py-12 text-center text-muted-foreground'>
                <Plane className='mb-2 size-8 text-muted-foreground/50' />
                <p className='text-sm font-medium'>
                  No flights found for current filter selection.
                </p>
              </div>
            ) : (
              <div className='overflow-x-auto rounded-md border'>
                <Table className='text-xs'>
                  <TableHeader>
                    <TableRow className='bg-muted/50'>
                      <TableHead>Date</TableHead>
                      <TableHead>Tail Reg</TableHead>
                      <TableHead>Flight</TableHead>
                      <TableHead>Route</TableHead>
                      <TableHead>STD / ATD</TableHead>
                      <TableHead>STA / ATA</TableHead>
                      <TableHead>Block / Flt Hrs</TableHead>
                      <TableHead>Trip Fuel</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredLegs.map((l) => (
                      <TableRow key={l.id}>
                        <TableCell>{l.date}</TableCell>
                        <TableCell className='font-bold'>{l.tailNbr}</TableCell>
                        <TableCell className='font-semibold'>
                          {l.fltNbr}
                        </TableCell>
                        <TableCell>
                          {l.depStn} → {l.arrStn}
                        </TableCell>
                        <TableCell>
                          {l.std} / {l.atd || '-'}
                        </TableCell>
                        <TableCell>
                          {l.sta} / {l.ata || '-'}
                        </TableCell>
                        <TableCell>
                          {l.actualBlockHrs ? `${l.actualBlockHrs}h` : '-'} /{' '}
                          {l.actualFltHrs ? `${l.actualFltHrs}h` : '-'}
                        </TableCell>
                        <TableCell>
                          {l.tripFuel
                            ? `${l.tripFuel.toLocaleString()} kg`
                            : '-'}
                        </TableCell>
                        <TableCell>{l.status}</TableCell>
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
