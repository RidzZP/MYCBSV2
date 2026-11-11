import { useMemo, useState } from 'react'
import { format } from 'date-fns'
import {
  CalendarDays,
  Clock,
  Download,
  FileSpreadsheet,
  Fuel,
  Plane,
  ShieldAlert,
} from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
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

export function EDor() {
  const [selectedDate, setSelectedDate] = useState<Date>(new Date('2026-11-10'))

  const legs = useFlightOpsStore((s) => s.legs)
  const dateStr = format(selectedDate, 'yyyy-MM-dd')

  const dayLegs = useMemo(() => {
    return legs.filter((l) => l.date === dateStr)
  }, [legs, dateStr])

  const totals = useMemo(() => {
    const totalBlockHrs = dayLegs.reduce(
      (acc, l) => acc + (l.actualBlockHrs || 0),
      0
    )
    const totalFltHrs = dayLegs.reduce(
      (acc, l) => acc + (l.actualFltHrs || 0),
      0
    )
    const totalTripFuel = dayLegs.reduce((acc, l) => acc + (l.tripFuel || 0), 0)
    const delayedCount = dayLegs.filter((l) => (l.depDelayHrs || 0) > 15).length
    const otp = dayLegs.length
      ? Math.round(((dayLegs.length - delayedCount) / dayLegs.length) * 100)
      : 100

    return { totalBlockHrs, totalFltHrs, totalTripFuel, otp }
  }, [dayLegs])

  const handleExportCsv = () => {
    if (!dayLegs.length) {
      toast.error('No flight records on selected date to export')
      return
    }

    const headers = [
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
      'BlockFuel_kg',
      'RemainFuel_kg',
      'TripFuel_kg',
      'Captain',
      'FirstOfficer',
      'Status',
    ]

    const csvRows = dayLegs.map((l) =>
      [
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
        l.blockFuel || 0,
        l.remainFuel || 0,
        l.tripFuel || 0,
        `"${l.cpt1 || ''}"`,
        `"${l.fo1 || ''}"`,
        l.status,
      ].join(',')
    )

    const content = [headers.join(','), ...csvRows].join('\n')
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `eDOR_${dateStr}.csv`
    a.click()
    URL.revokeObjectURL(url)
    toast.success(`Exported eDOR report for ${dateStr}`)
  }

  return (
    <FlightOpsPage
      title='Flight Ops - Daily Operations Report (eDOR)'
      description='Consolidated daily flight summary: unlocked/completed flight data, block hours, fuel burn, and delays.'
      actions={
        <Button onClick={handleExportCsv} variant='outline' className='gap-1.5'>
          <Download className='size-4' /> Download DOR (.csv)
        </Button>
      }
    >
      <div className='grid items-start gap-4 lg:grid-cols-12'>
        {/* Calendar Filter */}
        <div className='lg:col-span-4'>
          <Card className='gap-2 py-4'>
            <CardHeader className='px-4 pb-0'>
              <CardTitle className='text-sm font-semibold'>
                Select Report Date
              </CardTitle>
            </CardHeader>
            <CardContent className='px-2'>
              <Calendar
                mode='single'
                selected={selectedDate}
                onSelect={(d) => d && setSelectedDate(d)}
                className='mx-auto [--cell-size:--spacing(10)]'
              />
            </CardContent>
          </Card>
        </div>

        {/* Content Right */}
        <div className='flex flex-col gap-4 lg:col-span-8'>
          {/* Key Metrics */}
          <div className='grid grid-cols-2 gap-3 sm:grid-cols-4'>
            <Card className='gap-1 p-3'>
              <div className='text-[11px] font-medium text-muted-foreground'>
                Total Flights
              </div>
              <div className='text-xl font-bold'>{dayLegs.length}</div>
            </Card>
            <Card className='gap-1 p-3'>
              <div className='text-[11px] font-medium text-muted-foreground'>
                Total Block Hrs
              </div>
              <div className='text-xl font-bold'>
                {totals.totalBlockHrs.toFixed(1)} hrs
              </div>
            </Card>
            <Card className='gap-1 p-3'>
              <div className='text-[11px] font-medium text-muted-foreground'>
                Total Trip Fuel
              </div>
              <div className='text-xl font-bold'>
                {totals.totalTripFuel.toLocaleString()} kg
              </div>
            </Card>
            <Card className='gap-1 p-3'>
              <div className='text-[11px] font-medium text-muted-foreground'>
                On-Time (OTP)
              </div>
              <div className='text-xl font-bold text-emerald-600 dark:text-emerald-400'>
                {totals.otp}%
              </div>
            </Card>
          </div>

          {/* Table */}
          <Card className='gap-3 py-4'>
            <CardHeader className='flex flex-row items-center justify-between px-4 pb-0'>
              <div>
                <CardTitle className='text-base font-semibold'>
                  Daily Operations — {format(selectedDate, 'EEEE, dd MMM yyyy')}
                </CardTitle>
                <CardDescription>
                  List of completed and unlocked operations data for this date
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent className='px-4'>
              {dayLegs.length === 0 ? (
                <div className='flex flex-col items-center justify-center rounded-lg border border-dashed py-12 text-center text-muted-foreground'>
                  <Plane className='mb-2 size-8 text-muted-foreground/50' />
                  <p className='text-sm font-medium'>
                    No flight records found for this date.
                  </p>
                </div>
              ) : (
                <div className='overflow-x-auto rounded-md border'>
                  <Table className='text-xs'>
                    <TableHeader>
                      <TableRow className='bg-muted/50'>
                        <TableHead>AC Reg</TableHead>
                        <TableHead>Flight</TableHead>
                        <TableHead>Route</TableHead>
                        <TableHead>STD / ATD</TableHead>
                        <TableHead>STA / ATA</TableHead>
                        <TableHead>Block / Flt</TableHead>
                        <TableHead>Trip Fuel</TableHead>
                        <TableHead>Crew (CPT / FO)</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {dayLegs.map((l) => (
                        <TableRow key={l.id}>
                          <TableCell className='font-bold'>
                            {l.tailNbr}
                          </TableCell>
                          <TableCell className='font-semibold'>
                            {l.fltNbr}
                          </TableCell>
                          <TableCell>
                            {l.depStn} → {l.arrStn}
                          </TableCell>
                          <TableCell>
                            {l.std} /{' '}
                            <span className='font-medium'>{l.atd || '-'}</span>
                          </TableCell>
                          <TableCell>
                            {l.sta} /{' '}
                            <span className='font-medium'>{l.ata || '-'}</span>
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
                          <TableCell className='max-w-[140px] truncate'>
                            {l.cpt1 || '-'} / {l.fo1 || '-'}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={l.isLocked ? 'default' : 'secondary'}
                              className='text-[10px]'
                            >
                              {l.isLocked ? 'LOCKED' : 'OPEN'}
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
      </div>
    </FlightOpsPage>
  )
}
