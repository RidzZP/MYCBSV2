import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

export type FieldDef = { id: string; label: string; disabled?: boolean }

/** Departure modal — crew column (flightMvt.aspx #crewSection). */
const depCrewFields: FieldDef[] = [
  { id: 'cpt1', label: 'Captain 1' },
  { id: 'cpt2', label: 'Captain 2' },
  { id: 'fo1', label: 'FO 1' },
  { id: 'fo2', label: 'FO 2' },
  { id: 'foo', label: 'FOO' },
  { id: 'eob', label: 'EOB' },
  { id: 'obs', label: 'OBS' },
  { id: 'ec1', label: 'EC 1' },
  { id: 'ec2', label: 'EC 2' },
  { id: 'ec3', label: 'EC 3' },
  { id: 'ec4', label: 'EC 4' },
]

/** Departure modal — time / fuel column (#timeSection). */
const depTimeFields: FieldDef[] = [
  { id: 'dep', label: 'Departure Stn' },
  { id: 'std', label: 'STD' },
  { id: 'rtd', label: 'RTD' },
  { id: 'atd', label: 'ATD (Block Off)' },
  { id: 'eet', label: 'EET' },
  { id: 'eta', label: 'ETA' },
  { id: 'ddl', label: 'Delay Hrs (Dep)' },
  { id: 'ddlcode', label: 'Delay Code' },
  { id: 'bfuom', label: 'Block Fuel UOM' },
  { id: 'bf', label: 'Block Fuel', disabled: true },
  { id: 'fu1', label: 'Fuel Uplifted 1' },
  { id: 'docket1', label: 'Docket Nbr 1' },
  { id: 'fu2', label: 'Fuel Uplifted 2' },
  { id: 'docket2', label: 'Docket Nbr 2' },
  { id: 'acstat', label: 'AC Status' },
  { id: 'acstatremarks', label: 'AC Status Remarks' },
  { id: 'opsstat', label: 'Ops Status' },
  { id: 'cargostat', label: 'Cargo Status' },
  { id: 'blockoff', label: 'Block Off' },
  { id: 'fustn', label: 'Fuel Stn Uplifted' },
  { id: 'ddlarr', label: 'Delay Hrs (Arr)' },
]

/** Arrival modal (#arrSection). */
const arrFields: FieldDef[] = [
  { id: 'arr', label: 'Arrival Stn', disabled: true },
  { id: 'sta', label: 'STA' },
  { id: 'ata', label: 'ATA (Block On)' },
  { id: 'acstand', label: 'AC Stand' },
  { id: 'blockon', label: 'Block On' },
  { id: 'takeoff', label: 'Take Off' },
  { id: 'landing', label: 'Landing' },
  { id: 'remainfuel', label: 'Remain Fuel' },
  { id: 'arracstat', label: 'AC Status' },
  { id: 'arracstatremarks', label: 'AC Status Remarks' },
  { id: 'arropsstat', label: 'Ops Status' },
  { id: 'arrcargostat', label: 'Cargo Status' },
  { id: 'tripfuel', label: 'Trip Fuel' },
  { id: 'flthours', label: 'Flight Hours' },
  { id: 'blohours', label: 'Block Hours' },
  { id: 'ddlhours', label: 'Delay Hours' },
]

function FieldGrid({
  fields,
  values,
  onChange,
}: {
  fields: FieldDef[]
  values: Record<string, string>
  onChange: (id: string, v: string) => void
}) {
  return (
    <div className='grid gap-3 sm:grid-cols-2'>
      {fields.map((f) => (
        <div key={f.id} className='space-y-1'>
          <Label htmlFor={`mvt-${f.id}`} className='text-xs'>
            {f.label}
          </Label>
          <Input
            id={`mvt-${f.id}`}
            value={values[f.id] ?? ''}
            disabled={f.disabled}
            onChange={(e) => onChange(f.id, e.target.value)}
            className='h-8 text-sm'
          />
        </div>
      ))}
    </div>
  )
}

export function MvtConfirmDialog({
  open,
  type,
  flightLabel,
  values,
  onChange,
  onCancel,
  onSave,
}: {
  open: boolean
  type: 'dep' | 'arr'
  flightLabel: string
  values: Record<string, string>
  onChange: (id: string, v: string) => void
  onCancel: () => void
  onSave: () => void
}) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onCancel()}>
      <DialogContent className='flex max-h-[90vh] flex-col sm:max-w-3xl'>
        <DialogHeader>
          <DialogTitle>
            {type === 'dep' ? 'Departure Movement' : 'Arrival Movement'}
            <span className='ms-2 font-mono text-sm font-normal text-muted-foreground'>
              {flightLabel}
            </span>
          </DialogTitle>
        </DialogHeader>
        <div className='-mx-6 flex-1 space-y-5 overflow-y-auto px-6 py-1'>
          {type === 'dep' ? (
            <>
              <section className='space-y-2'>
                <h4 className='text-sm font-semibold'>Crew</h4>
                <FieldGrid
                  fields={depCrewFields}
                  values={values}
                  onChange={onChange}
                />
              </section>
              <section className='space-y-2'>
                <h4 className='text-sm font-semibold'>Time, Fuel & Status</h4>
                <FieldGrid
                  fields={depTimeFields}
                  values={values}
                  onChange={onChange}
                />
              </section>
            </>
          ) : (
            <FieldGrid fields={arrFields} values={values} onChange={onChange} />
          )}
        </div>
        <DialogFooter>
          <Button variant='outline' onClick={onCancel}>
            Close
          </Button>
          <Button variant='success' onClick={onSave}>
            Save changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
