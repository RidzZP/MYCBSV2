import { useMemo, useState } from 'react'
import { Coins, Download, Filter, Users } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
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

export function CpdReport() {
  const cpdRecords = useFlightOpsStore((s) => s.cpdRecords)
  const crews = useFlightOpsStore((s) => s.crews)

  const [selectedCrew, setSelectedCrew] = useState('ALL')
  const [selectedDesignation, setSelectedDesignation] = useState('ALL')
  const [startDate, setStartDate] = useState('2026-11-01')
  const [endDate, setEndDate] = useState('2026-11-30')

  const filteredRecords = useMemo(() => {
    return cpdRecords.filter((r) => {
      if (selectedCrew !== 'ALL' && r.crewCode !== selectedCrew) return false
      if (
        selectedDesignation !== 'ALL' &&
        r.designation !== selectedDesignation
      )
        return false
      if (startDate && r.fltDate < startDate) return false
      if (endDate && r.fltDate > endDate) return false
      return true
    })
  }, [cpdRecords, selectedCrew, selectedDesignation, startDate, endDate])

  const totals = useMemo(() => {
    const totalAmount = filteredRecords.reduce(
      (acc, r) => acc + r.perDiemAmount,
      0
    )
    const totalBlockHrs = filteredRecords.reduce(
      (acc, r) => acc + r.blockHours,
      0
    )
    const totalFltHrs = filteredRecords.reduce(
      (acc, r) => acc + r.flightHours,
      0
    )
    return { totalAmount, totalBlockHrs, totalFltHrs }
  }, [filteredRecords])

  const handleDownloadCpd = () => {
    if (!filteredRecords.length) {
      toast.error('No CPD records match criteria')
      return
    }

    const headers = [
      'Date',
      'CrewCode',
      'CrewName',
      'Designation',
      'Flight',
      'TailReg',
      'Route',
      'BlockHrs',
      'FltHrs',
      'PerDiemAmount',
      'Currency',
      'Status',
    ]

    const rows = filteredRecords.map((r) =>
      [
        r.fltDate,
        r.crewCode,
        `"${r.crewName}"`,
        r.designation,
        r.fltNbr,
        r.tailNbr,
        r.route,
        r.blockHours,
        r.flightHours,
        r.perDiemAmount,
        r.currency,
        r.status,
      ].join(',')
    )

    const blob = new Blob([[headers.join(','), ...rows].join('\n')], {
      type: 'text/csv;charset=utf-8;',
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `CPD_Report_${startDate}_${endDate}.csv`
    a.click()
    URL.revokeObjectURL(url)
    toast.success('Downloaded CPD Report (.csv)')
  }

  return (
    <FlightOpsPage
      title='Flight Ops - Crew Per Diem (CPD) & Flight Time'
      description='Crew allowance calculation, flight hours tracking, and per diem disbursement records.'
      actions={
        <Button variant='info' onClick={handleDownloadCpd} className='gap-1.5'>
          <Download className='size-4' /> Download CPD Report (.csv)
        </Button>
      }
    >
      <div className='flex flex-col gap-4'>
        {/* Filters */}
        <Card className='gap-3 py-4'>
          <CardHeader className='flex flex-row items-center gap-2 px-4 pb-0'>
            <Filter className='size-4 text-primary' />
            <CardTitle className='text-sm font-semibold'>
              CPD Report Filters
            </CardTitle>
          </CardHeader>
          <CardContent className='grid grid-cols-1 gap-3 px-4 sm:grid-cols-2 md:grid-cols-4'>
            {/* Crew Member */}
            <div className='space-y-1 text-xs'>
              <Label className='text-[11px] font-semibold'>Crew Member</Label>
              <Select value={selectedCrew} onValueChange={setSelectedCrew}>
                <SelectTrigger className='h-8 text-xs'>
                  <SelectValue placeholder='All Crew' />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value='ALL'>All Crew Members</SelectItem>
                  {crews.map((c) => (
                    <SelectItem key={c.crewCode} value={c.crewCode}>
                      {c.designation} - {c.name} ({c.crewCode})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Designation */}
            <div className='space-y-1 text-xs'>
              <Label className='text-[11px] font-semibold'>Designation</Label>
              <Select
                value={selectedDesignation}
                onValueChange={setSelectedDesignation}
              >
                <SelectTrigger className='h-8 text-xs'>
                  <SelectValue placeholder='All Designations' />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value='ALL'>All Designations</SelectItem>
                  <SelectItem value='CPT'>Captain (CPT)</SelectItem>
                  <SelectItem value='FO'>First Officer (FO)</SelectItem>
                  <SelectItem value='FOO'>Flight Ops Officer (FOO)</SelectItem>
                  <SelectItem value='EOB'>Engineer On Board (EOB)</SelectItem>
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

        {/* Aggregated Cards */}
        <div className='grid grid-cols-1 gap-3 sm:grid-cols-3'>
          <Card className='gap-1 p-3'>
            <div className='text-[11px] font-medium text-muted-foreground'>
              Total Per Diem Payable
            </div>
            <div className='text-xl font-bold text-emerald-600 dark:text-emerald-400'>
              IDR {totals.totalAmount.toLocaleString()}
            </div>
          </Card>
          <Card className='gap-1 p-3'>
            <div className='text-[11px] font-medium text-muted-foreground'>
              Total Block Hours
            </div>
            <div className='text-xl font-bold'>
              {totals.totalBlockHrs.toFixed(2)} hrs
            </div>
          </Card>
          <Card className='gap-1 p-3'>
            <div className='text-[11px] font-medium text-muted-foreground'>
              Total Flight Hours
            </div>
            <div className='text-xl font-bold'>
              {totals.totalFltHrs.toFixed(2)} hrs
            </div>
          </Card>
        </div>

        {/* CPD Table */}
        <Card className='gap-3 py-4'>
          <CardHeader className='px-4 pb-0'>
            <CardTitle className='text-base font-semibold'>
              Crew Per Diem Records
            </CardTitle>
            <CardDescription>
              {filteredRecords.length} record(s) listed
            </CardDescription>
          </CardHeader>
          <CardContent className='px-4'>
            {filteredRecords.length === 0 ? (
              <div className='flex flex-col items-center justify-center rounded-lg border border-dashed py-12 text-center text-muted-foreground'>
                <Coins className='mb-2 size-8 text-muted-foreground/50' />
                <p className='text-sm font-medium'>
                  No CPD records found for current filter.
                </p>
              </div>
            ) : (
              <div className='overflow-x-auto rounded-md border'>
                <Table className='text-xs'>
                  <TableHeader>
                    <TableRow className='bg-muted/50'>
                      <TableHead>Date</TableHead>
                      <TableHead>Crew Code</TableHead>
                      <TableHead>Crew Name</TableHead>
                      <TableHead>Designation</TableHead>
                      <TableHead>Flight</TableHead>
                      <TableHead>Tail Reg</TableHead>
                      <TableHead>Route</TableHead>
                      <TableHead>Block / Flt Hrs</TableHead>
                      <TableHead>Per Diem Amount</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredRecords.map((r) => (
                      <TableRow key={r.id}>
                        <TableCell>{r.fltDate}</TableCell>
                        <TableCell className='font-mono font-bold'>
                          {r.crewCode}
                        </TableCell>
                        <TableCell className='font-semibold'>
                          {r.crewName}
                        </TableCell>
                        <TableCell>
                          <Badge variant='outline'>{r.designation}</Badge>
                        </TableCell>
                        <TableCell className='font-semibold'>
                          {r.fltNbr}
                        </TableCell>
                        <TableCell>{r.tailNbr}</TableCell>
                        <TableCell>{r.route}</TableCell>
                        <TableCell>
                          {r.blockHours}h / {r.flightHours}h
                        </TableCell>
                        <TableCell className='font-bold text-emerald-600 dark:text-emerald-400'>
                          {r.currency} {r.perDiemAmount.toLocaleString()}
                        </TableCell>
                        <TableCell>
                          <Badge variant='default'>{r.status}</Badge>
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
