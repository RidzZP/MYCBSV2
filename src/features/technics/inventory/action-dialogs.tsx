import { useState } from 'react'
import {
  ArrowLeftRight,
  PackageCheck,
  PlaneLanding,
  PlaneTakeoff,
  Recycle,
  Save,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Field } from '../components/field'
import { type Errors } from '../components/lib'
import { MultiPicker, SearchSelect } from '../components/ui'
import { aircraftRegs } from '../data/mock'
import { useTechnicsAccess, useTechnicsStore } from '../data/store'
import { type Part, type TypeCode, typeCodes } from '../data/types'
import {
  acceptRelocate,
  installPart,
  rejectRelocate,
  removePart,
  requestRelocate,
  saveAlternates,
  stationHasReceiver,
  todayIso,
  uninstallPart,
} from './lib'
import { type Loc, LocationFields } from './location-fields'

const partLabel = (p: Part) =>
  `${p.partNbr}${p.serialNbr && p.serialNbr !== '-' ? ` (S/N ${p.serialNbr})` : ''}`

function PartInfo({ items }: { items: [string, React.ReactNode][] }) {
  return (
    <dl className='grid grid-cols-2 gap-3 rounded-md border bg-muted/40 p-3 text-sm'>
      {items.map(([k, v]) => (
        <div key={k}>
          <dt className='text-xs font-semibold text-muted-foreground uppercase'>
            {k}
          </dt>
          <dd className='font-medium'>{v}</dd>
        </div>
      ))}
    </dl>
  )
}

function useLocationText() {
  const stations = useTechnicsStore((s) => s.stations)
  const mains = useTechnicsStore((s) => s.mainLocations)
  const subs = useTechnicsStore((s) => s.subLocations)
  return (p: Pick<Part, 'stationId' | 'mainLocationId' | 'subLocationId'>) =>
    [
      stations.find((x) => x.id === p.stationId)?.name,
      mains.find((x) => x.id === p.mainLocationId)?.name,
      subs.find((x) => x.id === p.subLocationId)?.name,
    ]
      .filter(Boolean)
      .join(' › ') || '-'
}

/** modalMoveForm in "request" mode — relocate to another station. */
export function RelocateDialog({
  part,
  onClose,
}: {
  part: Part
  onClose: () => void
}) {
  const state = useTechnicsStore()
  const locText = useLocationText()
  const isCon = part.type === 'CON'
  const [target, setTarget] = useState('')
  const [qty, setQty] = useState(isCon ? part.qty : 1)
  const [date, setDate] = useState(todayIso())
  const [errors, setErrors] = useState<Errors>({})
  const targets = state.stations.filter(
    (s) => s.status === 'ACTIVE' && s.id !== part.stationId
  )

  const submit = () => {
    const e: Errors = {}
    if (!target) e.target = 'Target station is required.'
    else if (!stationHasReceiver(state, target))
      e.target =
        'Target station has no active user assigned to accept this relocation.'
    if (isCon && (!Number.isInteger(qty) || qty < 1 || qty > part.qty))
      e.qty = 'Relocate quantity is invalid or exceeds available stock.'
    if (!date) e.date = 'Relocate Date is required.'
    setErrors(e)
    if (Object.keys(e).length) return
    state.update(requestRelocate(part, target, isCon ? qty : 1, date))
    toast.success(
      'Relocation requested — waiting for target station acceptance'
    )
    onClose()
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className='sm:max-w-lg'>
        <DialogHeader>
          <DialogTitle>Relocate Part Location</DialogTitle>
          <DialogDescription>
            The target station must accept the relocation before the stock
            moves.
          </DialogDescription>
        </DialogHeader>
        <PartInfo
          items={[
            ['Part Number', partLabel(part)],
            ['Current Stock', isCon ? part.qty : 1],
            ['Current Location', locText(part)],
          ]}
        />
        <div className='grid gap-3 sm:grid-cols-2'>
          {isCon && (
            <Field
              label='Quantity to Relocate'
              required
              htmlFor='mv-qty'
              error={errors.qty}
              hint={`Remaining stock in current location: ${Math.max(0, part.qty - (qty || 0))}`}
              className='sm:col-span-2'
            >
              <Input
                id='mv-qty'
                type='number'
                min={1}
                max={part.qty}
                value={Number.isNaN(qty) ? '' : qty}
                onChange={(e) =>
                  setQty(
                    e.target.value === ''
                      ? NaN
                      : Math.trunc(Number(e.target.value))
                  )
                }
              />
            </Field>
          )}
          <Field
            label='Target Station'
            required
            htmlFor='mv-station'
            error={errors.target}
          >
            <SearchSelect
              id='mv-station'
              value={target}
              onChange={setTarget}
              placeholder='-- Select Station --'
              options={targets.map((s) => ({
                value: s.id,
                label: s.name,
                hint: s.remarks,
              }))}
            />
          </Field>
          <Field
            label='Relocate Date'
            required
            htmlFor='mv-date'
            error={errors.date}
          >
            <Input
              id='mv-date'
              type='date'
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </Field>
        </div>
        <DialogFooter>
          <Button variant='outline' onClick={onClose}>
            Cancel
          </Button>
          <Button variant='success' onClick={submit}>
            <ArrowLeftRight /> Request Relocation
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** modalMoveForm in "accept" mode — target station picks the location. */
export function AcceptRelocateDialog({
  part,
  onClose,
}: {
  part: Part
  onClose: () => void
}) {
  const stations = useTechnicsStore((s) => s.stations)
  const update = useTechnicsStore((s) => s.update)
  const locText = useLocationText()
  const req = part.pendingRelocate!
  const [loc, setLoc] = useState<Loc>({
    stationId: req.targetStationId,
    mainLocationId: '',
    subLocationId: '',
  })
  const [errors, setErrors] = useState<Errors>({})
  const target = stations.find((s) => s.id === req.targetStationId)

  const submit = () => {
    if (!loc.mainLocationId)
      return setErrors({ mainLocationId: 'Main Location is required.' })
    update(acceptRelocate(part, loc.mainLocationId, loc.subLocationId))
    toast.success(`Relocation accepted at ${target?.name}`)
    onClose()
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className='sm:max-w-2xl'>
        <DialogHeader>
          <DialogTitle>Accept Relocation</DialogTitle>
          <DialogDescription>
            Requested by {req.requestedBy} — choose where the part is stored at{' '}
            {target?.name}.
          </DialogDescription>
        </DialogHeader>
        <PartInfo
          items={[
            ['Part Number', partLabel(part)],
            ['Relocate Qty', req.qty],
            ['From', locText(part)],
            ['To Station', target?.name ?? '-'],
          ]}
        />
        <LocationFields
          idPrefix='acc'
          value={loc}
          onChange={setLoc}
          stations={target ? [target] : []}
          lockStation
          errors={errors}
        />
        <DialogFooter>
          <Button variant='outline' onClick={onClose}>
            Cancel
          </Button>
          <Button variant='success' onClick={submit}>
            <PackageCheck /> Accept
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function RejectRelocateDialog({
  part,
  onClose,
}: {
  part: Part
  onClose: () => void
}) {
  const update = useTechnicsStore((s) => s.update)
  const [reason, setReason] = useState('')
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className='sm:max-w-md'>
        <DialogHeader>
          <DialogTitle>Reject Relocation</DialogTitle>
          <DialogDescription>
            Reject relocation of {partLabel(part)}? The part stays at its
            current station.
          </DialogDescription>
        </DialogHeader>
        <Field label='Reason' htmlFor='rj-reason'>
          <Textarea
            id='rj-reason'
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </Field>
        <DialogFooter>
          <Button variant='outline' onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant='destructive'
            onClick={() => {
              update(rejectRelocate(part, reason.trim()))
              toast.success('Relocation rejected')
              onClose()
            }}
          >
            Reject
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** modalScrapForm — remarks + Exchange (ROT/TLS) or Scrap. */
export function RemovalDialog({
  part,
  onClose,
}: {
  part: Part
  onClose: () => void
}) {
  const update = useTechnicsStore((s) => s.update)
  const [remarks, setRemarks] = useState('')
  const [error, setError] = useState('')
  const canExchange = part.type !== 'CON'
  const act = (action: 'SCRAPPED' | 'EXCHANGED') => {
    if (!remarks.trim()) return setError('Remarks are required.')
    update(removePart(part, action, remarks.trim()))
    toast.success(
      `${partLabel(part)} ${action === 'SCRAPPED' ? 'scrapped' : 'exchanged'}`
    )
    onClose()
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className='sm:max-w-md'>
        <DialogHeader>
          <DialogTitle>
            {canExchange ? 'Remove Part' : 'Scrap / Dispose Part'}
          </DialogTitle>
          <DialogDescription>
            {canExchange
              ? 'Enter remarks, then choose Exchange or Scrap.'
              : 'Enter remarks to scrap this stock record.'}{' '}
            The record leaves active inventory.
          </DialogDescription>
        </DialogHeader>
        <Field label='Remarks' required htmlFor='rm-remarks' error={error}>
          <Textarea
            id='rm-remarks'
            rows={3}
            placeholder='Write remarks...'
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
          />
        </Field>
        <DialogFooter>
          <Button variant='outline' onClick={onClose}>
            Cancel
          </Button>
          {canExchange && (
            <Button variant='secondary' onClick={() => act('EXCHANGED')}>
              <Recycle /> Exchange
            </Button>
          )}
          <Button variant='destructive' onClick={() => act('SCRAPPED')}>
            <Trash2 /> Scrap
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function InstallDialog({
  part,
  onClose,
}: {
  part: Part
  onClose: () => void
}) {
  const update = useTechnicsStore((s) => s.update)
  const staff = useTechnicsStore((s) => s.staff)
  const vendors = useTechnicsStore((s) => s.vendors)
  const [ac, setAc] = useState('')
  const [by, setBy] = useState('')
  const [date, setDate] = useState(todayIso())
  const [errors, setErrors] = useState<Errors>({})
  const submit = () => {
    const e: Errors = {}
    if (!ac) e.ac = 'Aircraft Registration is required.'
    if (!by) e.by = 'Installed By is required.'
    if (!date) e.date = 'Installation Date is required.'
    setErrors(e)
    if (Object.keys(e).length) return
    update(installPart(part, ac, by, date))
    toast.success(`${partLabel(part)} installed on ${ac}`)
    onClose()
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className='sm:max-w-lg'>
        <DialogHeader>
          <DialogTitle>Install Part to Aircraft</DialogTitle>
          <DialogDescription>Part: {partLabel(part)}</DialogDescription>
        </DialogHeader>
        <div className='grid gap-3'>
          <Field label='Aircraft Registration' required error={errors.ac}>
            <SearchSelect
              value={ac}
              onChange={setAc}
              placeholder='-- Select Aircraft --'
              options={aircraftRegs.map((r) => ({ value: r, label: r }))}
            />
          </Field>
          <Field label='Installed By Staff / Vendor' required error={errors.by}>
            <SearchSelect
              value={by}
              onChange={setBy}
              placeholder='-- Select Staff / Vendor --'
              options={[
                ...staff.map((s) => ({
                  value: s.name,
                  label: s.name,
                  hint: 'Staff',
                })),
                ...vendors
                  .filter((v) => v.status === 'ACTIVE' && v.isMaintenance)
                  .map((v) => ({
                    value: v.name,
                    label: v.name,
                    hint: 'Vendor',
                  })),
              ]}
            />
          </Field>
          <Field
            label='Installation Date'
            required
            htmlFor='in-date'
            error={errors.date}
          >
            <Input
              id='in-date'
              type='date'
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </Field>
        </div>
        <DialogFooter>
          <Button variant='outline' onClick={onClose}>
            Cancel
          </Button>
          <Button variant='success' onClick={submit}>
            <PlaneLanding /> Install
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function UninstallDialog({
  part,
  onClose,
}: {
  part: Part
  onClose: () => void
}) {
  const { canUseStation } = useTechnicsAccess()
  const stations = useTechnicsStore((s) => s.stations)
  const update = useTechnicsStore((s) => s.update)
  const [loc, setLoc] = useState<Loc>({
    stationId: '',
    mainLocationId: '',
    subLocationId: '',
  })
  const [date, setDate] = useState(todayIso())
  const [errors, setErrors] = useState<Errors>({})
  const submit = () => {
    const e: Errors = {}
    if (!loc.stationId) e.stationId = 'Station is required.'
    if (!loc.mainLocationId) e.mainLocationId = 'Main Location is required.'
    if (!date) e.date = 'Uninstall Date is required.'
    setErrors(e)
    if (Object.keys(e).length) return
    update(uninstallPart(part, loc, date))
    toast.success(`${partLabel(part)} removed from ${part.liveAcReg}`)
    onClose()
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className='sm:max-w-2xl'>
        <DialogHeader>
          <DialogTitle>Uninstall Part from Aircraft</DialogTitle>
          <DialogDescription>
            The part returns to a station as Unserviceable (As Removed).
          </DialogDescription>
        </DialogHeader>
        <PartInfo
          items={[
            ['Part', partLabel(part)],
            ['Installed On', part.liveAcReg],
          ]}
        />
        <LocationFields
          idPrefix='un'
          value={loc}
          onChange={setLoc}
          stations={stations.filter(
            (s) => s.status === 'ACTIVE' && canUseStation(s.id)
          )}
          errors={errors}
        />
        <Field
          label='Uninstall Date'
          required
          htmlFor='un-date'
          error={errors.date}
          className='sm:w-1/3'
        >
          <Input
            id='un-date'
            type='date'
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </Field>
        <DialogFooter>
          <Button variant='outline' onClick={onClose}>
            Cancel
          </Button>
          <Button variant='destructive' onClick={submit}>
            <PlaneTakeoff /> Uninstall
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** modalAlternatePartForm — main PN with its alternate PNs. */
export function AlternateDialog({
  type,
  onClose,
}: {
  type: TypeCode
  onClose: () => void
}) {
  const masterParts = useTechnicsStore((s) => s.masterParts)
  const alternates = useTechnicsStore((s) => s.alternates)
  const update = useTechnicsStore((s) => s.update)
  const [main, setMain] = useState('')
  const [alts, setAlts] = useState<string[]>([])
  const [errors, setErrors] = useState<Errors>({})
  const catalog = masterParts.filter(
    (m) => m.status === 'ACTIVE' && m.type === type
  )
  const options = catalog.map((m) => ({
    value: m.partNbr,
    label: m.partNbr,
    hint: m.name,
  }))

  const submit = () => {
    const e: Errors = {}
    if (!main) e.main = 'Main Part Number is required.'
    if (!alts.length) e.alts = 'Select at least one alternate part.'
    setErrors(e)
    if (Object.keys(e).length) return
    update(saveAlternates(type, main, alts))
    toast.success(`${alts.length} alternate(s) saved for ${main}`)
    onClose()
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className='sm:max-w-lg'>
        <DialogHeader>
          <DialogTitle>Add New Alternate Part</DialogTitle>
          <DialogDescription>
            {typeCodes.find((t) => t.code === type)?.name} catalog
          </DialogDescription>
        </DialogHeader>
        <div className='grid gap-3'>
          <Field label='Main Part Number' required error={errors.main}>
            <SearchSelect
              value={main}
              onChange={(v) => {
                setMain(v)
                setAlts(
                  alternates
                    .filter((a) => a.mainPartNbr === v)
                    .map((a) => a.altPartNbr)
                )
              }}
              placeholder='-- Search / Select Main Part Number --'
              options={options}
            />
          </Field>
          <Field label='Alternate Part Numbers' required error={errors.alts}>
            <MultiPicker
              values={alts}
              onChange={setAlts}
              options={options.filter((o) => o.value !== main)}
              placeholder='-- Search & Select Alternate Part --'
              emptyText='No alternate part selected.'
            />
          </Field>
        </div>
        <DialogFooter>
          <Button variant='outline' onClick={onClose}>
            Cancel
          </Button>
          <Button variant='success' onClick={submit}>
            <Save /> Save Alternates
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
