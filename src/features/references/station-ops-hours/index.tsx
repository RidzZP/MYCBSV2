import { useMemo, useState } from 'react'
import { Clock, FileBadge, Pencil } from 'lucide-react'
import { toast } from 'sonner'
import { useSimulatedLoading } from '@/hooks/use-simulated-loading'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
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
import { rowActionsGrid } from '@/components/row-actions'
import {
  CommercialPage,
  TableSkeleton,
} from '@/features/commercial/components/commercial-page'
import { type Airport } from '../data/airports'
import { useReferencesStore } from '../data/store'

/** StnOpHrs.aspx — Station Permits image + operating hours per country. */
export function StationOpsHours() {
  const [showPermits, setShowPermits] = useState(false)
  const [showHours, setShowHours] = useState(false)

  return (
    <CommercialPage title='Station Operations'>
      <Card className='py-4'>
        <CardContent className='flex flex-wrap gap-2 px-4'>
          <Button
            variant={showPermits ? 'default' : 'outline'}
            aria-pressed={showPermits}
            onClick={() => setShowPermits((v) => !v)}
          >
            <FileBadge /> Permits
          </Button>
          <Button
            variant={showHours ? 'default' : 'outline'}
            aria-pressed={showHours}
            onClick={() => setShowHours((v) => !v)}
          >
            <Clock /> Stn Operating Hrs
          </Button>
        </CardContent>
      </Card>

      {showPermits && (
        <Card className='py-4'>
          <CardHeader className='px-4'>
            <CardTitle>Station Permits</CardTitle>
          </CardHeader>
          <CardContent className='overflow-x-auto px-4'>
            <img
              src='/images/references/permit.png'
              alt='NS23 permits per station'
              className='w-full min-w-[56rem] rounded-md border'
            />
          </CardContent>
        </Card>
      )}

      {showHours && <OperatingHours />}

      {!showPermits && !showHours && (
        <p className='py-8 text-center text-sm text-muted-foreground'>
          Choose <b>Permits</b> or <b>Stn Operating Hrs</b> to show the
          reference.
        </p>
      )}
    </CommercialPage>
  )
}

function OperatingHours() {
  const airports = useReferencesStore((s) => s.airports)
  const update = useReferencesStore((s) => s.update)
  const countries = useMemo(
    () =>
      [
        ...new Set(airports.filter((a) => a.active).map((a) => a.country)),
      ].sort(),
    [airports]
  )
  const [country, setCountry] = useState(countries[0] ?? '')
  const loading = useSimulatedLoading(`stn|${country}`)
  const [editing, setEditing] = useState<Airport | null>(null)

  // legacy: active stations of the country ORDER BY Timezone, Area, City
  const rows = useMemo(
    () =>
      airports
        .filter((a) => a.active && a.country === country)
        .sort(
          (a, b) =>
            a.timezone.localeCompare(b.timezone) ||
            a.area.localeCompare(b.area) ||
            a.city.localeCompare(b.city)
        ),
    [airports, country]
  )

  return (
    <Card className='py-4'>
      <CardHeader className='flex flex-wrap items-center justify-between gap-3 px-4'>
        <CardTitle>Operational Hours</CardTitle>
        <div className='flex items-center gap-2'>
          <Label htmlFor='stn-country'>Country</Label>
          <Select value={country} onValueChange={setCountry}>
            <SelectTrigger id='stn-country' className='w-48'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {countries.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </CardHeader>
      <CardContent className='px-4'>
        {loading ? (
          <TableSkeleton rows={5} withToolbar={false} />
        ) : (
          <div className='overflow-hidden rounded-md border'>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className='w-px text-center'>Action</TableHead>
                  <TableHead>IATA</TableHead>
                  <TableHead className='text-center'>Timezone</TableHead>
                  <TableHead>City</TableHead>
                  <TableHead>Area</TableHead>
                  <TableHead>Operating Hours</TableHead>
                  <TableHead>Curfew Hours</TableHead>
                  <TableHead>NOTAM</TableHead>
                  <TableHead>Handler</TableHead>
                  <TableHead className='text-center'>Active</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.length === 0 && (
                  <TableRow>
                    <TableCell
                      colSpan={10}
                      className='h-16 text-center text-muted-foreground'
                    >
                      No active stations.
                    </TableCell>
                  </TableRow>
                )}
                {rows.map((a) => (
                  <TableRow key={a.airportId} data-testid='stn-row'>
                    <TableCell className='w-px border-e'>
                      <div className={rowActionsGrid}>
                        <Button
                          size='icon'
                          variant='ghost'
                          className='size-7 text-orange-500'
                          aria-label={`Edit ${a.iata}`}
                          onClick={() => setEditing(a)}
                        >
                          <Pencil />
                        </Button>
                      </div>
                    </TableCell>
                    <TableCell className='font-semibold'>{a.iata}</TableCell>
                    <TableCell className='text-center'>{a.timezone}</TableCell>
                    <TableCell>{a.city}</TableCell>
                    <TableCell>{a.area}</TableCell>
                    <TableCell>{a.operatingHours}</TableCell>
                    <TableCell>{a.curfewHours}</TableCell>
                    <TableCell>{a.notam}</TableCell>
                    <TableCell>{a.handler}</TableCell>
                    <TableCell className='text-center'>
                      <Checkbox
                        checked={a.active}
                        disabled
                        aria-label='Active'
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>

      {editing && (
        <EditStationDialog
          key={editing.airportId}
          airport={editing}
          onClose={() => setEditing(null)}
          onSave={(next) => {
            update((s) => ({
              airports: s.airports.map((a) =>
                a.airportId === next.airportId ? next : a
              ),
            }))
            toast.success(`${next.iata} updated`)
            setEditing(null)
          }}
        />
      )}
    </Card>
  )
}

const editFields = [
  ['iata', 'IATA', 4],
  ['timezone', 'Timezone', 6],
  ['city', 'City', 60],
  ['area', 'Area', 60],
  ['operatingHours', 'Operating Hours', 60],
  ['curfewHours', 'Curfew Hours', 60],
  ['notam', 'NOTAM', 200],
  ['handler', 'Handler', 100],
] as const

function EditStationDialog({
  airport,
  onClose,
  onSave,
}: {
  airport: Airport
  onClose: () => void
  onSave: (a: Airport) => void
}) {
  const [form, setForm] = useState(airport)
  const [error, setError] = useState<string | null>(null)

  const save = () => {
    if (!/^[A-Z]{3}$/.test(form.iata.trim().toUpperCase()))
      return setError('IATA must be 3 letters.')
    // legacy UPDATE wrote Name = NULL (column hidden); keep the stored name
    onSave({ ...form, iata: form.iata.trim().toUpperCase() })
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className='sm:max-w-lg'>
        <DialogHeader>
          <DialogTitle>Edit {airport.iata}</DialogTitle>
          <DialogDescription>
            {airport.name} · {airport.country}
          </DialogDescription>
        </DialogHeader>
        <div className='grid gap-3 sm:grid-cols-2'>
          {editFields.map(([k, label, max]) => (
            <div key={k} className='grid gap-1.5'>
              <Label htmlFor={`stn-${k}`}>{label}</Label>
              <Input
                id={`stn-${k}`}
                value={form[k]}
                maxLength={max}
                onChange={(e) =>
                  setForm((f) => ({ ...f, [k]: e.target.value }))
                }
              />
            </div>
          ))}
          <label
            className='flex items-center gap-2 text-sm'
            htmlFor='stn-active'
          >
            <Checkbox
              id='stn-active'
              checked={form.active}
              onCheckedChange={(v) =>
                setForm((f) => ({ ...f, active: v === true }))
              }
            />
            Active
          </label>
        </div>
        {error && <p className='text-sm text-destructive'>{error}</p>}
        <DialogFooter>
          <Button variant='outline' onClick={onClose}>
            Cancel
          </Button>
          <Button variant='warning' onClick={save}>
            Update
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
