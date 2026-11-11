import { useMemo, useState } from 'react'
import { format } from 'date-fns'
import {
  CalendarDays,
  CheckCircle2,
  Clock,
  Fuel,
  Pencil,
  Plane,
  Save,
  Users,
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
import { type FltMovementLeg } from '../data/schema'
import { useFlightOpsStore } from '../data/store'

export function FltMovement() {
  const [selectedDate, setSelectedDate] = useState<Date>(new Date('2026-11-10'))
  const [selectedTail, setSelectedTail] = useState<string>('PK-MYB')
  const [editingLeg, setEditingLeg] = useState<FltMovementLeg | null>(null)

  const legs = useFlightOpsStore((s) => s.legs)
  const updateLeg = useFlightOpsStore((s) => s.updateLeg)

  const dateStr = format(selectedDate, 'yyyy-MM-dd')

  const availableTails = useMemo(() => {
    return Array.from(new Set(legs.map((l) => l.tailNbr))).sort()
  }, [legs])

  const filteredLegs = useMemo(() => {
    return legs
      .filter((l) => l.date === dateStr && l.tailNbr === selectedTail)
      .sort((a, b) => a.legNbr - b.legNbr)
  }, [legs, dateStr, selectedTail])

  const handleSaveLeg = (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingLeg) return

    // Calculate Trip Fuel: Block Fuel - Remain Fuel
    const blockFuel = Number(editingLeg.blockFuel) || 0
    const remainFuel = Number(editingLeg.remainFuel) || 0
    const tripFuel = Math.max(0, blockFuel - remainFuel)

    updateLeg(editingLeg.id, {
      ...editingLeg,
      tripFuel,
    })

    toast.success(
      `Updated flight movement for ${editingLeg.fltNbr} Leg ${editingLeg.legNbr}`
    )
    setEditingLeg(null)
  }

  return (
    <FlightOpsPage
      title='Flight Ops - Aircraft Movement (FOO)'
      description='Flight Operations Officer log: flight times, block/flight hours, fuel metrics, and crew.'
    >
      <div className='grid items-start gap-4 lg:grid-cols-12'>
        {/* Left Column: Date & Aircraft Selection */}
        <div className='flex flex-col gap-4 lg:col-span-4'>
          <Card className='gap-2 py-4'>
            <CardHeader className='px-4 pb-0'>
              <CardTitle className='text-sm font-semibold'>
                Select Flight Date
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

          <Card className='gap-3 py-4'>
            <CardHeader className='px-4 pb-0'>
              <CardTitle className='text-sm font-semibold'>
                Aircraft Registration
              </CardTitle>
              <CardDescription>
                Select tail number for leg movements
              </CardDescription>
            </CardHeader>
            <CardContent className='px-4'>
              <Select value={selectedTail} onValueChange={setSelectedTail}>
                <SelectTrigger>
                  <SelectValue placeholder='Select Tail Reg' />
                </SelectTrigger>
                <SelectContent>
                  {availableTails.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Leg Movement Table */}
        <div className='lg:col-span-8'>
          <Card className='gap-3 py-4'>
            <CardHeader className='flex flex-row items-center justify-between px-4 pb-0'>
              <div>
                <CardTitle className='text-base font-semibold'>
                  {selectedTail} — Movement Schedule (
                  {format(selectedDate, 'dd MMM yyyy')})
                </CardTitle>
                <CardDescription>
                  {filteredLegs.length} flight leg(s) registered for this date
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent className='px-4'>
              {filteredLegs.length === 0 ? (
                <div className='flex flex-col items-center justify-center rounded-lg border border-dashed py-12 text-center text-muted-foreground'>
                  <Plane className='mb-2 size-8 text-muted-foreground/50' />
                  <p className='text-sm font-medium'>
                    No flight legs scheduled for this date and tail.
                  </p>
                  <p className='text-xs'>
                    Select a different aircraft registration or date.
                  </p>
                </div>
              ) : (
                <div className='overflow-x-auto rounded-md border'>
                  <Table className='text-xs'>
                    <TableHeader>
                      <TableRow className='bg-muted/50'>
                        <TableHead className='w-px text-center'>
                          Action
                        </TableHead>
                        <TableHead className='w-12 text-center'>Leg</TableHead>
                        <TableHead>Flight</TableHead>
                        <TableHead>Route</TableHead>
                        <TableHead>STD / STA</TableHead>
                        <TableHead>ATD / ATA</TableHead>
                        <TableHead>Block / Flt Hrs</TableHead>
                        <TableHead>Fuel (Uplift/Trip)</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredLegs.map((leg) => (
                        <TableRow key={leg.id}>
                          <TableCell className='w-px border-e'>
                            <div className='flex items-center gap-0.5'>
                              <Button
                                size='icon'
                                variant='ghost'
                                className='size-7 text-orange-500'
                                onClick={() => setEditingLeg(leg)}
                                title='Edit Leg Movement'
                              >
                                <Pencil className='size-3.5' />
                              </Button>
                            </div>
                          </TableCell>
                          <TableCell className='text-center font-bold'>
                            {leg.legNbr}
                          </TableCell>
                          <TableCell className='font-semibold'>
                            {leg.fltNbr}
                          </TableCell>
                          <TableCell>
                            {leg.depStn} → {leg.arrStn}
                          </TableCell>
                          <TableCell>
                            {leg.std} - {leg.sta}
                          </TableCell>
                          <TableCell>
                            {leg.atd || '-'} / {leg.ata || '-'}
                          </TableCell>
                          <TableCell>
                            {leg.actualBlockHrs
                              ? `${leg.actualBlockHrs}h`
                              : '-'}{' '}
                            / {leg.actualFltHrs ? `${leg.actualFltHrs}h` : '-'}
                          </TableCell>
                          <TableCell>
                            +{leg.fuelUplifted?.toLocaleString() || 0} /{' '}
                            {leg.tripFuel?.toLocaleString() || 0} kg
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                leg.status === 'ARRIVED'
                                  ? 'default'
                                  : leg.status === 'DEPARTED'
                                    ? 'secondary'
                                    : 'outline'
                              }
                              className='text-[10px]'
                            >
                              {leg.status}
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

      {/* Edit Movement Dialog */}
      {editingLeg && (
        <Dialog
          open={true}
          onOpenChange={(open) => !open && setEditingLeg(null)}
        >
          <DialogContent className='sm:max-w-2xl'>
            <form onSubmit={handleSaveLeg}>
              <DialogHeader>
                <DialogTitle>
                  Edit Movement — {editingLeg.fltNbr} ({editingLeg.depStn} →{' '}
                  {editingLeg.arrStn})
                </DialogTitle>
                <DialogDescription>
                  Update actual block times, flight hours, fuel quantities, and
                  crew assignment.
                </DialogDescription>
              </DialogHeader>

              <div className='grid gap-4 py-4 text-xs'>
                {/* Actual Times */}
                <div className='rounded-lg border p-3'>
                  <div className='mb-2 flex items-center gap-1.5 font-semibold text-foreground'>
                    <Clock className='size-3.5 text-blue-500' /> Actual Times
                    (UTC)
                  </div>
                  <div className='grid grid-cols-2 gap-3 sm:grid-cols-4'>
                    <div className='space-y-1'>
                      <Label htmlFor='blockOff' className='text-[11px]'>
                        Block Off
                      </Label>
                      <Input
                        id='blockOff'
                        value={editingLeg.blockOff || ''}
                        onChange={(e) =>
                          setEditingLeg({
                            ...editingLeg,
                            blockOff: e.target.value,
                            atd: e.target.value,
                          })
                        }
                        placeholder='hh:mm'
                        className='h-8 text-xs'
                      />
                    </div>
                    <div className='space-y-1'>
                      <Label htmlFor='takeOff' className='text-[11px]'>
                        Take Off
                      </Label>
                      <Input
                        id='takeOff'
                        value={editingLeg.takeOff || ''}
                        onChange={(e) =>
                          setEditingLeg({
                            ...editingLeg,
                            takeOff: e.target.value,
                          })
                        }
                        placeholder='hh:mm'
                        className='h-8 text-xs'
                      />
                    </div>
                    <div className='space-y-1'>
                      <Label htmlFor='landing' className='text-[11px]'>
                        Landing
                      </Label>
                      <Input
                        id='landing'
                        value={editingLeg.landing || ''}
                        onChange={(e) =>
                          setEditingLeg({
                            ...editingLeg,
                            landing: e.target.value,
                          })
                        }
                        placeholder='hh:mm'
                        className='h-8 text-xs'
                      />
                    </div>
                    <div className='space-y-1'>
                      <Label htmlFor='blockOn' className='text-[11px]'>
                        Block On
                      </Label>
                      <Input
                        id='blockOn'
                        value={editingLeg.blockOn || ''}
                        onChange={(e) =>
                          setEditingLeg({
                            ...editingLeg,
                            blockOn: e.target.value,
                            ata: e.target.value,
                          })
                        }
                        placeholder='hh:mm'
                        className='h-8 text-xs'
                      />
                    </div>
                  </div>
                </div>

                {/* Fuel Metrics */}
                <div className='rounded-lg border p-3'>
                  <div className='mb-2 flex items-center gap-1.5 font-semibold text-foreground'>
                    <Fuel className='size-3.5 text-amber-500' /> Fuel Metrics
                    (kg)
                  </div>
                  <div className='grid grid-cols-2 gap-3 sm:grid-cols-4'>
                    <div className='space-y-1'>
                      <Label htmlFor='blockFuel' className='text-[11px]'>
                        Block Fuel
                      </Label>
                      <Input
                        id='blockFuel'
                        type='number'
                        value={editingLeg.blockFuel || ''}
                        onChange={(e) =>
                          setEditingLeg({
                            ...editingLeg,
                            blockFuel: Number(e.target.value),
                          })
                        }
                        className='h-8 text-xs'
                      />
                    </div>
                    <div className='space-y-1'>
                      <Label htmlFor='fuelUplifted' className='text-[11px]'>
                        Fuel Uplifted
                      </Label>
                      <Input
                        id='fuelUplifted'
                        type='number'
                        value={editingLeg.fuelUplifted || ''}
                        onChange={(e) =>
                          setEditingLeg({
                            ...editingLeg,
                            fuelUplifted: Number(e.target.value),
                          })
                        }
                        className='h-8 text-xs'
                      />
                    </div>
                    <div className='space-y-1'>
                      <Label htmlFor='remainFuel' className='text-[11px]'>
                        Remain Fuel
                      </Label>
                      <Input
                        id='remainFuel'
                        type='number'
                        value={editingLeg.remainFuel || ''}
                        onChange={(e) =>
                          setEditingLeg({
                            ...editingLeg,
                            remainFuel: Number(e.target.value),
                          })
                        }
                        className='h-8 text-xs'
                      />
                    </div>
                    <div className='space-y-1'>
                      <Label htmlFor='tripFuel' className='text-[11px]'>
                        Est. Trip Fuel
                      </Label>
                      <Input
                        id='tripFuel'
                        disabled
                        value={Math.max(
                          0,
                          (editingLeg.blockFuel || 0) -
                            (editingLeg.remainFuel || 0)
                        )}
                        className='h-8 bg-muted text-xs'
                      />
                    </div>
                  </div>
                </div>

                {/* Crew Assignment */}
                <div className='rounded-lg border p-3'>
                  <div className='mb-2 flex items-center gap-1.5 font-semibold text-foreground'>
                    <Users className='size-3.5 text-purple-500' /> Crew
                    Assignment
                  </div>
                  <div className='grid grid-cols-1 gap-3 sm:grid-cols-3'>
                    <div className='space-y-1'>
                      <Label htmlFor='cpt1' className='text-[11px]'>
                        Captain (CPT 1)
                      </Label>
                      <Input
                        id='cpt1'
                        value={editingLeg.cpt1 || ''}
                        onChange={(e) =>
                          setEditingLeg({ ...editingLeg, cpt1: e.target.value })
                        }
                        placeholder='Capt. Name'
                        className='h-8 text-xs'
                      />
                    </div>
                    <div className='space-y-1'>
                      <Label htmlFor='fo1' className='text-[11px]'>
                        First Officer (FO 1)
                      </Label>
                      <Input
                        id='fo1'
                        value={editingLeg.fo1 || ''}
                        onChange={(e) =>
                          setEditingLeg({ ...editingLeg, fo1: e.target.value })
                        }
                        placeholder='FO Name'
                        className='h-8 text-xs'
                      />
                    </div>
                    <div className='space-y-1'>
                      <Label htmlFor='eob' className='text-[11px]'>
                        Engineer On Board (EOB)
                      </Label>
                      <Input
                        id='eob'
                        value={editingLeg.eob || ''}
                        onChange={(e) =>
                          setEditingLeg({ ...editingLeg, eob: e.target.value })
                        }
                        placeholder='EOB Name'
                        className='h-8 text-xs'
                      />
                    </div>
                  </div>
                </div>
              </div>

              <DialogFooter>
                <Button
                  type='button'
                  variant='outline'
                  onClick={() => setEditingLeg(null)}
                >
                  Cancel
                </Button>
                <Button variant='success' type='submit'>
                  <Save className='mr-1.5 size-4' /> Save Movement
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </FlightOpsPage>
  )
}
