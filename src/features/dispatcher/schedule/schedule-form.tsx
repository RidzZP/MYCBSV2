import { useState } from 'react'
import { format, parseISO } from 'date-fns'
import { Plane, Save, Trash2, Users } from 'lucide-react'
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
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Pill } from '../components/shared'
import { flightTitle, segmentCrews, timePart, toLocal } from '../data/logic'
import { currentDispatcher, nextScheduleId, roster } from '../data/mock'
import { useDispatcherStore } from '../data/store'
import {
  crewKeyOf,
  itemTypeLabel,
  type Pickup,
  type Schedule,
  type ScheduleFlight,
} from '../data/types'
import { CrewPickup } from './crew-pickup'
import {
  emptyForm,
  eventKeyOf,
  type FormState,
  formFromSchedule,
  planLabel,
  prunePlans,
  validateForm,
} from './form-logic'
import { ItemPicker } from './item-picker'

/** Builds the schedule record that the form saves. */
function buildSchedule(
  form: FormState,
  editing: Schedule | null,
  all: Schedule[]
): Schedule {
  const now = toLocal(new Date())
  const flights = [...form.flights]
    .sort((a, b) => a.departureAt.localeCompare(b.departureAt))
    .map((f, i) => ({ ...f, sequence: i + 1 }))
  const pickups: Pickup[] = form.plans.map((p) => ({
    ...p,
    crewKeys: Object.keys(form.assign).filter((k) => form.assign[k] === p.id),
    status: editing?.pickups.find((x) => x.id === p.id)?.status ?? 'PLANNED',
  }))
  const scheduleDate = flights[0].departureAt.slice(0, 10)
  if (editing) {
    const changed =
      editing.status !== form.status
        ? ` (${editing.status} → ${form.status})`
        : ''
    return {
      ...editing,
      flights,
      crews: form.crews,
      pickups,
      status: form.status,
      scheduleDate,
      updatedAt: now,
      updatedBy: currentDispatcher.name,
      history: [
        {
          at: now,
          by: currentDispatcher.name,
          action: 'UPDATED',
          summary: `Schedule updated${changed}`,
        },
        ...editing.history,
      ],
    }
  }
  const id = nextScheduleId()
  const sourceKey = flights.find((f) => f.flightType === 'FLIGHT')?.key ?? id
  const revisionNumber =
    Math.max(
      0,
      ...all
        .filter((s) => s.sourceKey === sourceKey)
        .map((s) => s.revisionNumber)
    ) + 1
  return {
    id,
    sourceKey,
    revisionNumber,
    scheduleDate,
    status: form.status,
    flights,
    crews: form.crews,
    pickups,
    createdAt: now,
    createdBy: currentDispatcher.name,
    updatedAt: null,
    updatedBy: null,
    deleted: false,
    deletedAt: null,
    deletedBy: null,
    history: [
      {
        at: now,
        by: currentDispatcher.name,
        action: 'CREATED',
        summary: `Schedule created (${form.status})`,
      },
    ],
  }
}

/** Add / Edit Schedule (full-width modal of the legacy page). */
export function ScheduleFormDialog({
  editing,
  onClose,
}: {
  editing: Schedule | null
  onClose: () => void
}) {
  const { schedules, drivers, update } = useDispatcherStore()
  const [form, setFormState] = useState<FormState>(() =>
    editing ? formFromSchedule(editing) : emptyForm()
  )
  const [confirming, setConfirming] = useState(false)
  const setForm = (fn: (f: FormState) => FormState) => setFormState(fn)

  const addItems = (items: ScheduleFlight[], autoCrew: boolean) => {
    setForm((f) => ({
      ...f,
      flights: [...f.flights, ...items],
      crews: autoCrew
        ? [...f.crews, ...items.flatMap((i) => segmentCrews(i.key, roster))]
        : f.crews,
    }))
  }

  const removeItem = (flight: ScheduleFlight) => {
    const keys = flight.legType
      ? form.flights
          .filter((f) => eventKeyOf(f) === eventKeyOf(flight))
          .map((f) => f.key)
      : [flight.key]
    setForm((f) => {
      const assign = { ...f.assign }
      for (const k of Object.keys(assign))
        if (keys.some((x) => k.startsWith(`${x}|`))) delete assign[k]
      return prunePlans({
        ...f,
        flights: f.flights.filter((x) => !keys.includes(x.key)),
        crews: f.crews.filter((c) => !keys.includes(c.flightKey)),
        assign,
      })
    })
  }

  const trySave = () => {
    const error = validateForm(form)
    if (error) {
      toast.error(error)
      return
    }
    setConfirming(true)
  }

  const submit = () => {
    const saved = buildSchedule(form, editing, schedules)
    update((s) => ({
      schedules: editing
        ? s.schedules.map((x) => (x.id === saved.id ? saved : x))
        : [saved, ...s.schedules],
    }))
    const drv = new Set(
      saved.pickups.filter((p) => p.mode === 'COMPANY').map((p) => p.driverId)
    ).size
    toast.success(
      editing
        ? 'Schedule updated successfully.'
        : `Schedule revision ${saved.revisionNumber} saved successfully.`,
      saved.status === 'READY' && drv
        ? {
            description: `WhatsApp to ${drv} driver(s) will be sent once the backend is connected.`,
          }
        : undefined
    )
    onClose()
  }

  const items = form.flights.filter(
    (f, i, arr) =>
      !f.legType || arr.findIndex((x) => eventKeyOf(x) === eventKeyOf(f)) === i
  )

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className='max-h-[94vh] overflow-y-auto sm:max-w-[min(1200px,calc(100vw-2rem))]'>
        <DialogHeader>
          <DialogTitle>
            {editing
              ? `Edit Schedule · Rev. ${editing.revisionNumber}`
              : 'Add Schedule'}
          </DialogTitle>
          <DialogDescription>
            A schedule can mix MY Indo flights, extra-crew flights and Medex /
            Simulator / Staff pickups.
          </DialogDescription>
        </DialogHeader>

        <section className='rounded-md border'>
          <div className='flex items-center gap-2 border-b bg-muted/40 px-3 py-2 text-sm font-semibold'>
            <Plane className='size-4 text-primary' /> Schedule Details
          </div>
          <div className='grid gap-4 p-3'>
            <ItemPicker
              selected={form.flights}
              editingId={editing?.id ?? null}
              onAdd={addItems}
            />
            <div>
              <Label className='mb-2'>Selected Flights</Label>
              {items.length === 0 ? (
                <p className='text-sm text-muted-foreground'>
                  Nothing selected yet.
                </p>
              ) : (
                <div
                  className='flex flex-wrap gap-2'
                  data-testid='selected-flights'
                >
                  {items.map((f) => (
                    <div
                      key={f.key}
                      className='flex items-center gap-2 rounded-md border px-2 py-1 text-sm'
                    >
                      <Pill tone='info'>{itemTypeLabel[f.flightType]}</Pill>
                      <span className='font-medium'>
                        {f.legType
                          ? f.legLocation
                          : `${f.flightNumber} ${f.depStn}-${f.arrStn}`}
                      </span>
                      <span className='text-xs text-muted-foreground'>
                        {format(parseISO(f.departureAt), 'dd MMM')}{' '}
                        {timePart(f.departureAt)}
                      </span>
                      <Button
                        size='icon'
                        variant='ghost'
                        className='size-6 text-destructive'
                        aria-label={`Remove ${flightTitle(f)}`}
                        onClick={() => removeItem(f)}
                      >
                        <Trash2 className='size-3.5' />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        <section className='rounded-md border'>
          <div className='flex items-center gap-2 border-b bg-muted/40 px-3 py-2 text-sm font-semibold'>
            <Users className='size-4 text-primary' /> Crew &amp; Driver Pickup
          </div>
          <div className='p-3'>
            <CrewPickup
              form={form}
              setForm={setForm}
              editingId={editing?.id ?? null}
            />
          </div>
        </section>

        <DialogFooter className='items-center gap-3 sm:justify-between'>
          <div className='flex items-center gap-2'>
            <Label htmlFor='schedule-status'>
              Status<span className='text-destructive'>*</span>
            </Label>
            <Select
              value={form.status}
              onValueChange={(v) =>
                setForm((f) => ({ ...f, status: v as FormState['status'] }))
              }
            >
              <SelectTrigger id='schedule-status' className='w-32'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value='DRAFT'>DRAFT</SelectItem>
                <SelectItem value='READY'>READY</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className='flex gap-2'>
            <Button variant='outline' onClick={onClose}>
              Cancel
            </Button>
            <Button variant='success' onClick={trySave}>
              <Save /> Save Schedule
            </Button>
          </div>
        </DialogFooter>

        {confirming && (
          <Dialog open onOpenChange={(o) => !o && setConfirming(false)}>
            <DialogContent className='max-h-[85vh] overflow-y-auto sm:max-w-3xl'>
              <DialogHeader>
                <DialogTitle>
                  {editing ? 'Confirm Schedule Update' : 'Confirm Schedule'}
                </DialogTitle>
                <DialogDescription>
                  Status <b>{form.status}</b> · {form.flights.length}{' '}
                  flight/leg(s) · {form.plans.length} pickup(s)
                </DialogDescription>
              </DialogHeader>
              <div className='grid gap-2 text-sm'>
                {form.plans.map((p) => (
                  <div key={p.id} className='rounded-md border p-2'>
                    <div className='font-semibold'>{planLabel(p, drivers)}</div>
                    <div className='text-xs text-muted-foreground'>
                      {form.crews
                        .filter((c) => form.assign[crewKeyOf(c)] === p.id)
                        .map((c) => `${c.position} ${c.name}`)
                        .join(', ')}
                    </div>
                  </div>
                ))}
              </div>
              <DialogFooter>
                <Button variant='outline' onClick={() => setConfirming(false)}>
                  Review Again
                </Button>
                <Button variant='warning' onClick={submit}>
                  {editing ? 'Update Schedule' : 'Save Schedule'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </DialogContent>
    </Dialog>
  )
}
