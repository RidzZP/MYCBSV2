import { useMemo, useState } from 'react'
import {
  Bed,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  Hourglass,
  Plus,
  Printer,
  ShieldCheck,
  X,
} from 'lucide-react'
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { rowActionsGrid } from '@/components/row-actions'
import { FlightOpsPage } from '../components/flight-ops-page'
import { type OdrRecord } from '../data/schema'
import { useFlightOpsStore } from '../data/store'

export function EOdr() {
  const odrs = useFlightOpsStore((s) => s.odrs)
  const toggleOdrExceed = useFlightOpsStore((s) => s.toggleOdrExceed)
  const toggleOdrRhm = useFlightOpsStore((s) => s.toggleOdrRhm)
  const toggleOdrApproval = useFlightOpsStore((s) => s.toggleOdrApproval)
  const toggleOdrChecked = useFlightOpsStore((s) => s.toggleOdrChecked)
  const addOdr = useFlightOpsStore((s) => s.addOdr)

  const [selectedOdr, setSelectedOdr] = useState<OdrRecord | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [filterQuery, setFilterQuery] = useState('')

  // New ODR state
  const [newOdr, setNewOdr] = useState({
    fltNbr: '2Y 118',
    acRegNbr: 'PK-MYB',
    fltDate: '2026-11-10',
    depStn: 'CGK',
    arrStn: 'SUB',
    cptName: 'Capt. Hendra Gunawan',
    foName: 'FO Aditya Nugraha',
    std: '14:00',
    sta: '15:30',
    atd: '14:05',
    ata: '15:28',
    blockHrs: '01:23',
    fltHrs: '01:05',
    remarks: '',
  })

  const filteredOdrs = useMemo(() => {
    const q = filterQuery.toLowerCase().trim()
    if (!q) return odrs
    return odrs.filter(
      (o) =>
        o.odrNumber.toLowerCase().includes(q) ||
        o.fltNbr.toLowerCase().includes(q) ||
        o.acRegNbr.toLowerCase().includes(q) ||
        o.cptName.toLowerCase().includes(q)
    )
  }, [odrs, filterQuery])

  const handleCreateOdr = (e: React.FormEvent) => {
    e.preventDefault()
    const record: OdrRecord = {
      odrNumber: `ODR-202611-${String(odrs.length + 1).padStart(3, '0')}`,
      ...newOdr,
      isExceedDutyHour: false,
      isRhm: false,
      isApproved: false,
      isChecked: false,
      createdDate: new Date().toISOString().slice(0, 16).replace('T', ' '),
    }
    addOdr(record)
    toast.success(`Created ${record.odrNumber}`)
    setCreateOpen(false)
  }

  const handlePrintOdr = (odr: OdrRecord) => {
    const html = `<!doctype html><html><head><title>${odr.odrNumber}</title>
<style>body{font-family:Arial,sans-serif;margin:24px;font-size:12px}h2{margin:0 0 8px}table{border-collapse:collapse;width:100%;margin-top:12px}th,td{border:1px solid #444;padding:6px;text-align:left}th{background:#f0f0f0}</style></head>
<body><h2>ELECTRONIC OCCURRENCE DATA REPORT (eODR)</h2>
<div><b>ODR No:</b> ${odr.odrNumber} &nbsp; <b>Date:</b> ${odr.fltDate} &nbsp; <b>Aircraft:</b> ${odr.acRegNbr} &nbsp; <b>Flight:</b> ${odr.fltNbr}</div>
<table>
<tr><th>Route</th><td>${odr.depStn} → ${odr.arrStn}</td><th>STD / STA</th><td>${odr.std} / ${odr.sta}</td></tr>
<tr><th>Captain</th><td>${odr.cptName}</td><th>ATD / ATA</th><td>${odr.atd} / ${odr.ata}</td></tr>
<tr><th>First Officer</th><td>${odr.foName}</td><th>Block / Flt Hrs</th><td>${odr.blockHrs} / ${odr.fltHrs}</td></tr>
<tr><th>Exceed Duty Hour</th><td>${odr.isExceedDutyHour ? 'YES' : 'NO'}</td><th>Rest Hour Minimal (RHM)</th><td>${odr.isRhm ? 'YES' : 'NO'}</td></tr>
<tr><th>Captain Approval</th><td>${odr.isApproved ? 'APPROVED' : 'PENDING'}</td><th>FOO Checked</th><td>${odr.isChecked ? 'CHECKED' : 'UNCHECKED'}</td></tr>
<tr><th colspan="4">Remarks / Discrepancies</th></tr>
<tr><td colspan="4">${odr.remarks || 'None reported.'}</td></tr>
</table>
<script>window.onload=function(){window.print()}</script></body></html>`

    const w = window.open('', '_blank')
    if (!w) return
    w.document.write(html)
    w.document.close()
  }

  return (
    <FlightOpsPage
      title='Flight Ops - Electronic Occurrence Data Report (eODR)'
      description='Flight log discrepancy reporting, duty hour limits, rest hour minimal tracking, and approval workflow.'
      actions={
        <Button
          variant='success'
          onClick={() => setCreateOpen(true)}
          className='gap-1.5'
        >
          <Plus className='size-4' /> New ODR Entry
        </Button>
      }
    >
      <Card className='gap-3 py-4'>
        <CardHeader className='flex flex-row flex-wrap items-center justify-between gap-3 px-4 pb-0'>
          <div>
            <CardTitle className='text-base font-semibold'>
              List of ODR Records
            </CardTitle>
            <CardDescription>
              {filteredOdrs.length} record(s) found
            </CardDescription>
          </div>
          <div className='w-full sm:w-64'>
            <Input
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              placeholder='Search ODR, flight, reg, crew...'
              className='h-8 text-xs'
            />
          </div>
        </CardHeader>
        <CardContent className='px-4'>
          <div className='overflow-x-auto rounded-md border'>
            <Table className='text-xs'>
              <TableHeader>
                <TableRow className='bg-muted/50'>
                  <TableHead className='w-px text-center'>Action</TableHead>
                  <TableHead>ODR Number</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Tail Reg</TableHead>
                  <TableHead>Flight</TableHead>
                  <TableHead>Route</TableHead>
                  <TableHead>Captain / FO</TableHead>
                  <TableHead>ATD / ATA</TableHead>
                  <TableHead>Duty / RHM</TableHead>
                  <TableHead>Approval</TableHead>
                  <TableHead>FOO Checked</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredOdrs.map((odr) => (
                  <TableRow key={odr.odrNumber}>
                    <TableCell className='w-px border-e'>
                      <div className={rowActionsGrid}>
                        {/* Exceed Duty Hour toggle */}
                        <Button
                          size='icon'
                          variant={
                            odr.isExceedDutyHour ? 'destructive' : 'ghost'
                          }
                          className='size-7'
                          onClick={() => {
                            toggleOdrExceed(odr.odrNumber)
                            toast.info(
                              `Toggled Exceed Duty Hour for ${odr.odrNumber}`
                            )
                          }}
                          title='Toggle Exceed Duty Hour'
                        >
                          <Hourglass className='size-3.5' />
                        </Button>

                        {/* RHM toggle */}
                        <Button
                          size='icon'
                          variant={odr.isRhm ? 'secondary' : 'ghost'}
                          className='size-7'
                          onClick={() => {
                            toggleOdrRhm(odr.odrNumber)
                            toast.info(
                              `Toggled Rest Hour Minimal for ${odr.odrNumber}`
                            )
                          }}
                          title='Toggle Rest Hour Minimal (RHM)'
                        >
                          <Bed className='size-3.5' />
                        </Button>

                        {/* Approve toggle */}
                        <Button
                          size='icon'
                          variant={odr.isApproved ? 'default' : 'ghost'}
                          className='size-7'
                          onClick={() => {
                            toggleOdrApproval(odr.odrNumber)
                            toast.success(
                              `Toggled Captain Approval for ${odr.odrNumber}`
                            )
                          }}
                          title={
                            odr.isApproved ? 'Cancel Approval' : 'Approve ODR'
                          }
                        >
                          {odr.isApproved ? (
                            <Check className='size-3.5' />
                          ) : (
                            <X className='size-3.5' />
                          )}
                        </Button>

                        {/* FOO Check toggle */}
                        <Button
                          size='icon'
                          variant={odr.isChecked ? 'default' : 'ghost'}
                          className='size-7'
                          onClick={() => {
                            toggleOdrChecked(odr.odrNumber)
                            toast.info(
                              `Toggled FOO Checked for ${odr.odrNumber}`
                            )
                          }}
                          title='Toggle FOO Checked'
                        >
                          <ShieldCheck className='size-3.5' />
                        </Button>

                        {/* Print */}
                        <Button
                          size='icon'
                          variant='ghost'
                          className='size-7'
                          onClick={() => handlePrintOdr(odr)}
                          title='Print ODR'
                        >
                          <Printer className='size-3.5' />
                        </Button>
                      </div>
                    </TableCell>
                    <TableCell className='font-mono font-bold'>
                      {odr.odrNumber}
                    </TableCell>
                    <TableCell>{odr.fltDate}</TableCell>
                    <TableCell className='font-bold'>{odr.acRegNbr}</TableCell>
                    <TableCell className='font-semibold'>
                      {odr.fltNbr}
                    </TableCell>
                    <TableCell>
                      {odr.depStn} → {odr.arrStn}
                    </TableCell>
                    <TableCell className='max-w-[130px] truncate'>
                      {odr.cptName} / {odr.foName}
                    </TableCell>
                    <TableCell>
                      {odr.atd} / {odr.ata}
                    </TableCell>
                    <TableCell>
                      <div className='flex gap-1'>
                        {odr.isExceedDutyHour && (
                          <Badge variant='destructive' className='text-[9px]'>
                            Exceed
                          </Badge>
                        )}
                        {odr.isRhm && (
                          <Badge variant='secondary' className='text-[9px]'>
                            RHM
                          </Badge>
                        )}
                        {!odr.isExceedDutyHour && !odr.isRhm && (
                          <span className='text-muted-foreground'>-</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={odr.isApproved ? 'default' : 'outline'}
                        className='text-[10px]'
                      >
                        {odr.isApproved ? 'Approved' : 'Pending'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={odr.isChecked ? 'default' : 'secondary'}
                        className='text-[10px]'
                      >
                        {odr.isChecked ? 'Checked' : 'Unchecked'}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Create ODR Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className='sm:max-w-xl'>
          <form onSubmit={handleCreateOdr}>
            <DialogHeader>
              <DialogTitle>New eODR Entry</DialogTitle>
              <DialogDescription>
                Record operational flight occurrence and crew duty details.
              </DialogDescription>
            </DialogHeader>

            <div className='grid gap-3 py-3 text-xs'>
              <div className='grid grid-cols-3 gap-3'>
                <div className='space-y-1'>
                  <Label>Flight No.</Label>
                  <Input
                    value={newOdr.fltNbr}
                    onChange={(e) =>
                      setNewOdr({ ...newOdr, fltNbr: e.target.value })
                    }
                    className='h-8 text-xs'
                  />
                </div>
                <div className='space-y-1'>
                  <Label>Aircraft Reg</Label>
                  <Input
                    value={newOdr.acRegNbr}
                    onChange={(e) =>
                      setNewOdr({ ...newOdr, acRegNbr: e.target.value })
                    }
                    className='h-8 text-xs'
                  />
                </div>
                <div className='space-y-1'>
                  <Label>Date</Label>
                  <Input
                    type='date'
                    value={newOdr.fltDate}
                    onChange={(e) =>
                      setNewOdr({ ...newOdr, fltDate: e.target.value })
                    }
                    className='h-8 text-xs'
                  />
                </div>
              </div>

              <div className='grid grid-cols-2 gap-3'>
                <div className='space-y-1'>
                  <Label>Origin Station</Label>
                  <Input
                    value={newOdr.depStn}
                    onChange={(e) =>
                      setNewOdr({ ...newOdr, depStn: e.target.value })
                    }
                    className='h-8 text-xs'
                  />
                </div>
                <div className='space-y-1'>
                  <Label>Destination Station</Label>
                  <Input
                    value={newOdr.arrStn}
                    onChange={(e) =>
                      setNewOdr({ ...newOdr, arrStn: e.target.value })
                    }
                    className='h-8 text-xs'
                  />
                </div>
              </div>

              <div className='grid grid-cols-2 gap-3'>
                <div className='space-y-1'>
                  <Label>Captain Name</Label>
                  <Input
                    value={newOdr.cptName}
                    onChange={(e) =>
                      setNewOdr({ ...newOdr, cptName: e.target.value })
                    }
                    className='h-8 text-xs'
                  />
                </div>
                <div className='space-y-1'>
                  <Label>First Officer Name</Label>
                  <Input
                    value={newOdr.foName}
                    onChange={(e) =>
                      setNewOdr({ ...newOdr, foName: e.target.value })
                    }
                    className='h-8 text-xs'
                  />
                </div>
              </div>

              <div className='space-y-1'>
                <Label>Occurrence Remarks / Discrepancies</Label>
                <Textarea
                  rows={3}
                  value={newOdr.remarks}
                  onChange={(e) =>
                    setNewOdr({ ...newOdr, remarks: e.target.value })
                  }
                  placeholder='Enter operational remarks or technical discrepancies...'
                  className='text-xs'
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                type='button'
                variant='outline'
                onClick={() => setCreateOpen(false)}
              >
                Cancel
              </Button>
              <Button variant='success' type='submit'>
                Save eODR
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </FlightOpsPage>
  )
}
