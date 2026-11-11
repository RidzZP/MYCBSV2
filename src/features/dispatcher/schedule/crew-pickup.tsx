import { useMemo, useState } from 'react'
import { format, parseISO } from 'date-fns'
import {
  Car,
  Pencil,
  Plus,
  Ticket,
  Trash2,
  TriangleAlert,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { ErrorList, FormField, Pill } from '../components/shared'
import {
  activeUnitsOf,
  DEFAULT_VOUCHER_REASON,
  flightTitle,
  SALUTATIONS,
  sortCrews,
  suggestPickupTimes,
  timePart,
} from '../data/logic'
import { nextPickupId, roster } from '../data/mock'
import { useDispatcherStore } from '../data/store'
import {
  crewKeyOf,
  type ScheduleCrew,
  type ScheduleFlight,
  type TransportMode,
  transportModeLabel,
} from '../data/types'
import {
  crewsOf,
  driverOptions,
  eventKeyOf,
  type FormState,
  modeOf,
  type Plan,
  planError,
  planLabel,
  prunePlans,
} from './form-logic'

type Target = { flightKey: string; crewKeys: string[] }
type PlanDialogState =
  | { kind: 'new'; mode: TransportMode; target: Target }
  | { kind: 'edit'; plan: Plan }

const NONE = '__none'
const rolePrefix: Record<ScheduleFlight['flightType'], string> = {
  FLIGHT: 'EC',
  COMMERCIAL: 'EC',
  MEDEX: 'MDX',
  SIMULATOR: 'SIM',
  STAFF: 'STF',
}

/** "Crew & Driver Pickup": who picks up each crew, plus the pickup plans. */
export function CrewPickup({
  form,
  setForm,
  editingId,
}: {
  form: FormState
  setForm: (fn: (f: FormState) => FormState) => void
  editingId: string | null
}) {
  const drivers = useDispatcherStore((s) => s.drivers)
  const units = useDispatcherStore((s) => s.units)
  const [dialog, setDialog] = useState<PlanDialogState | null>(null)

  const assigned = form.crews.filter((c) => form.assign[crewKeyOf(c)]).length
  const plansSorted = [...form.plans].sort((a, b) =>
    a.pickupAt.localeCompare(b.pickupAt)
  )

  const flightsOfKeys = (keys: string[]) =>
    form.flights.filter((f) => keys.some((k) => k.startsWith(`${f.key}|`)))

  const choose = (target: Target, value: string) => {
    if (value === NONE) {
      setForm((f) => {
        const assign = { ...f.assign }
        target.crewKeys.forEach((k) => delete assign[k])
        return prunePlans({ ...f, assign })
      })
      return
    }
    const mode = modeOf(value)
    if (!mode) {
      setForm((f) => {
        const assign = { ...f.assign }
        target.crewKeys.forEach((k) => (assign[k] = value))
        return prunePlans({ ...f, assign })
      })
      return
    }
    if (mode === 'SELF') {
      // own vehicle needs no driver: reuse a KS plan with the same times
      const t = suggestPickupTimes(flightsOfKeys(target.crewKeys))
      setForm((f) => {
        let plan = f.plans.find(
          (p) =>
            p.mode === 'SELF' &&
            p.pickupAt === t.start &&
            p.finishAt === t.finish
        )
        const plans = [...f.plans]
        if (!plan) {
          plan = {
            id: nextPickupId(),
            mode: 'SELF',
            driverId: null,
            unitId: null,
            pickupAt: t.start,
            finishAt: t.finish,
            pickupAddress: '',
            destinationAddress: '',
            voucherReason: '',
          }
          plans.push(plan)
        }
        const assign = { ...f.assign }
        target.crewKeys.forEach((k) => (assign[k] = plan!.id))
        return prunePlans({ ...f, plans, assign })
      })
      return
    }
    setDialog({ kind: 'new', mode, target })
  }

  const removeCrew = (crew: ScheduleCrew, flight: ScheduleFlight) => {
    // an event person is on every leg of the event
    const keys = flight.legType
      ? form.flights
          .filter((f) => eventKeyOf(f) === eventKeyOf(flight))
          .map((f) => `${f.key}|${crew.position}`)
      : [crewKeyOf(crew)]
    setForm((f) => {
      const assign = { ...f.assign }
      keys.forEach((k) => delete assign[k])
      return prunePlans({
        ...f,
        crews: f.crews.filter((c) => !keys.includes(crewKeyOf(c))),
        assign,
      })
    })
  }

  if (!form.flights.length)
    return (
      <p className='rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground'>
        Add a flight or event above to plan crew pickups.
      </p>
    )

  return (
    <div className='grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]'>
      <div className='flex min-w-0 flex-col gap-3' data-testid='crew-pickup'>
        <div className='flex items-center justify-between text-sm'>
          <span className='text-muted-foreground'>
            Choose who picks up each crew
          </span>
          <Pill
            tone={
              assigned === form.crews.length && form.crews.length
                ? 'success'
                : 'warning'
            }
          >
            {assigned} / {form.crews.length} assigned
          </Pill>
        </div>
        {form.flights.map((flight) => {
          const crews = sortCrews(crewsOf(form, flight))
          const rest = crews.filter((c) => !form.assign[crewKeyOf(c)])
          return (
            <div key={flight.key} className='rounded-md border'>
              <div className='flex flex-wrap items-center justify-between gap-2 border-b bg-muted/40 px-3 py-2'>
                <div className='text-sm'>
                  <span className='font-semibold'>{flightTitle(flight)}</span>{' '}
                  <span className='text-muted-foreground'>
                    {format(parseISO(flight.departureAt), 'EEE dd MMM')}{' '}
                    {timePart(flight.departureAt)}
                    {flight.arrivalAt ? `–${timePart(flight.arrivalAt)}` : ''}
                    {flight.aircraftReg ? ` · ${flight.aircraftReg}` : ''}
                  </span>
                </div>
                <div className='flex flex-wrap items-center gap-2'>
                  {rest.length > 1 && (
                    <PickSelect
                      value=''
                      plans={plansSorted}
                      drivers={drivers}
                      placeholder={`Assign the rest (${rest.length})`}
                      onChange={(v) =>
                        choose(
                          {
                            flightKey: flight.key,
                            crewKeys: rest.map(crewKeyOf),
                          },
                          v
                        )
                      }
                      className='w-52'
                    />
                  )}
                  <AddCrew flight={flight} form={form} setForm={setForm} />
                </div>
              </div>
              {crews.length === 0 ? (
                <p className='px-3 py-3 text-sm text-destructive'>
                  Crew is empty — add crew manually.
                </p>
              ) : (
                <ul className='divide-y'>
                  {crews.map((c) => {
                    const key = crewKeyOf(c)
                    return (
                      <li
                        key={key}
                        className='flex flex-wrap items-center gap-2 px-3 py-2 text-sm'
                      >
                        <span className='w-12 font-semibold'>{c.position}</span>
                        <span className='min-w-40 flex-1'>
                          {c.salutation ? `${c.salutation} ` : ''}
                          {c.name}
                          <span className='block text-xs text-muted-foreground'>
                            {c.designation}
                            {c.whatsApp ? ` · ${c.whatsApp}` : ''}
                            {c.isExtra ? ' · Extra Crew' : ''}
                          </span>
                        </span>
                        <PickSelect
                          value={form.assign[key] ?? ''}
                          plans={plansSorted}
                          drivers={drivers}
                          placeholder='Pick up by...'
                          onChange={(v) =>
                            choose(
                              { flightKey: flight.key, crewKeys: [key] },
                              v
                            )
                          }
                          className={cn(
                            'w-60',
                            !form.assign[key] && 'border-amber-400'
                          )}
                        />
                        {(flight.flightType !== 'FLIGHT' || c.isExtra) && (
                          <Button
                            size='icon'
                            variant='ghost'
                            className='size-8 text-destructive'
                            aria-label={`Remove ${c.name}`}
                            onClick={() => removeCrew(c, flight)}
                          >
                            <X />
                          </Button>
                        )}
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          )
        })}
      </div>

      <div className='flex flex-col gap-2'>
        <div className='text-sm font-semibold'>
          Pickups{' '}
          <span className='text-muted-foreground'>({form.plans.length})</span>
        </div>
        {plansSorted.length === 0 && (
          <p className='rounded-md border border-dashed p-4 text-center text-xs text-muted-foreground'>
            No pickup yet. Use “Pick up by” on a crew.
          </p>
        )}
        {plansSorted.map((p) => {
          const crewNames = form.crews.filter(
            (c) => form.assign[crewKeyOf(c)] === p.id
          )
          const driver = drivers.find((d) => d.id === p.driverId)
          const unit = units.find((u) => u.id === p.unitId)
          const Icon =
            p.mode === 'COMPANY' ? Car : p.mode === 'GRAB' ? Ticket : Users
          return (
            <div
              key={p.id}
              className='rounded-md border p-2.5 text-sm'
              data-testid='pickup-card'
            >
              <div className='flex items-start justify-between gap-2'>
                <div className='flex items-center gap-2 font-semibold'>
                  <Icon className='size-4 text-primary' />
                  {p.mode === 'COMPANY'
                    ? (driver?.driverName ?? 'Driver')
                    : transportModeLabel[p.mode]}
                </div>
                <div className='flex'>
                  <Button
                    size='icon'
                    variant='ghost'
                    className='size-7 text-orange-500'
                    aria-label='Edit pickup'
                    onClick={() => setDialog({ kind: 'edit', plan: p })}
                  >
                    <Pencil />
                  </Button>
                  <Button
                    size='icon'
                    variant='ghost'
                    className='size-7 text-destructive'
                    aria-label='Delete pickup'
                    onClick={() =>
                      setForm((f) => {
                        const assign = { ...f.assign }
                        for (const k of Object.keys(assign))
                          if (assign[k] === p.id) delete assign[k]
                        return {
                          ...f,
                          assign,
                          plans: f.plans.filter((x) => x.id !== p.id),
                        }
                      })
                    }
                  >
                    <Trash2 />
                  </Button>
                </div>
              </div>
              <div className='text-xs text-muted-foreground'>
                {unit ? `${unit.unitCode} · ${unit.plateNumber} · ` : ''}
                {format(parseISO(p.pickupAt), 'dd MMM')} {timePart(p.pickupAt)}–
                {timePart(p.finishAt)}
              </div>
              {p.mode === 'GRAB' && (
                <div className='text-xs'>Reason: {p.voucherReason}</div>
              )}
              {(p.pickupAddress || p.destinationAddress) && (
                <div className='text-xs text-muted-foreground'>
                  {p.pickupAddress || '-'} → {p.destinationAddress || '-'}
                </div>
              )}
              <div className='mt-1 flex flex-wrap gap-1'>
                {crewNames.map((c) => (
                  <Pill key={crewKeyOf(c)} tone='muted'>
                    {c.position} {c.name.split(' ')[0]}
                  </Pill>
                ))}
              </div>
            </div>
          )
        })}
      </div>

      {dialog && (
        <PlanDialog
          state={dialog}
          form={form}
          editingId={editingId}
          onClose={() => setDialog(null)}
          onSave={(plan, target) => {
            setForm((f) => {
              const exists = f.plans.some((p) => p.id === plan.id)
              const plans = exists
                ? f.plans.map((p) => (p.id === plan.id ? plan : p))
                : [...f.plans, plan]
              const assign = { ...f.assign }
              target?.crewKeys.forEach((k) => (assign[k] = plan.id))
              return prunePlans({ ...f, plans, assign })
            })
            setDialog(null)
          }}
        />
      )}
    </div>
  )
}

function PickSelect({
  value,
  plans,
  drivers,
  placeholder,
  onChange,
  className,
}: {
  value: string
  plans: Plan[]
  drivers: ReturnType<typeof useDispatcherStore.getState>['drivers']
  placeholder: string
  onChange: (value: string) => void
  className?: string
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className={cn('h-8', className)} aria-label={placeholder}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {plans.length > 0 && (
          <SelectGroup>
            <SelectLabel>Pickups in this schedule</SelectLabel>
            {plans.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {planLabel(p, drivers)}
              </SelectItem>
            ))}
          </SelectGroup>
        )}
        {plans.length > 0 && <SelectSeparator />}
        <SelectItem value='new:COMPANY'>+ New driver pickup...</SelectItem>
        <SelectItem value='new:GRAB'>+ Voucher...</SelectItem>
        <SelectItem value='new:SELF'>+ Own vehicle (KS)</SelectItem>
        {value && (
          <>
            <SelectSeparator />
            <SelectItem value={NONE}>Not assigned</SelectItem>
          </>
        )}
      </SelectContent>
    </Select>
  )
}

/** Staff search (name, crew code, designation) to add crew manually. */
function AddCrew({
  flight,
  form,
  setForm,
}: {
  flight: ScheduleFlight
  form: FormState
  setForm: (fn: (f: FormState) => FormState) => void
}) {
  const [open, setOpen] = useState(false)
  const [salutation, setSalutation] = useState<string>('BPK')
  const [typed, setTyped] = useState('')
  const isEvent = flight.legType !== null
  const people = useMemo(
    () =>
      roster.filter((r) => (flight.flightType === 'STAFF' ? true : r.isCrew)),
    [flight.flightType]
  )
  const legs = isEvent
    ? form.flights.filter((f) => eventKeyOf(f) === eventKeyOf(flight))
    : [flight]
  const existing = new Set(crewsOf(form, flight).map((c) => c.name))

  const add = (person: {
    name: string
    designation: string
    whatsApp: string
  }) => {
    if (existing.has(person.name)) {
      toast.error(
        `${person.name} is already on this ${isEvent ? 'event' : 'flight'}.`
      )
      return
    }
    const prefix = rolePrefix[flight.flightType]
    const used = form.crews
      .filter(
        (c) =>
          legs.some((l) => l.key === c.flightKey) &&
          c.position.startsWith(prefix)
      )
      .map((c) => Number(c.position.slice(prefix.length)) || 0)
    const position = `${prefix}${Math.max(0, ...used) + 1}`
    setForm((f) => ({
      ...f,
      crews: [
        ...f.crews,
        ...legs.map((l) => ({
          flightKey: l.key,
          position,
          role: prefix,
          name: person.name,
          designation: person.designation,
          whatsApp: person.whatsApp,
          isExtra: prefix === 'EC',
          salutation: isEvent ? salutation : '',
        })),
      ],
    }))
    setOpen(false)
    setTyped('')
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button size='sm' variant='outline' className='h-8'>
          <UserPlus />{' '}
          {flight.flightType === 'FLIGHT' ? 'Add extra crew' : 'Add crew'}
        </Button>
      </PopoverTrigger>
      <PopoverContent className='w-80 p-0' align='end'>
        {isEvent && (
          <div className='flex items-center gap-2 border-b p-2 text-xs'>
            Salutation
            {SALUTATIONS.map((s) => (
              <Button
                key={s}
                size='sm'
                variant={salutation === s ? 'default' : 'outline'}
                className='h-6 px-2'
                onClick={() => setSalutation(s)}
              >
                {s}
              </Button>
            ))}
          </div>
        )}
        <Command>
          <CommandInput
            placeholder='Search name, crew code, or designation...'
            value={typed}
            onValueChange={setTyped}
          />
          <CommandList>
            <CommandEmpty>No staff found.</CommandEmpty>
            {flight.flightType === 'STAFF' && typed.trim() && (
              <CommandGroup heading='Not in Staff List'>
                <CommandItem
                  value={`free ${typed}`}
                  onSelect={() =>
                    add({
                      name: typed.trim().toUpperCase(),
                      designation: 'Guest',
                      whatsApp: '',
                    })
                  }
                >
                  <Plus /> Add “{typed.trim()}”
                </CommandItem>
              </CommandGroup>
            )}
            <CommandGroup>
              {people.map((p) => (
                <CommandItem
                  key={p.staffId}
                  value={`${p.name} ${p.crewCode} ${p.designation}`}
                  onSelect={() => add(p)}
                >
                  <div className='flex flex-col'>
                    <span>{p.name}</span>
                    <span className='text-xs text-muted-foreground'>
                      {p.crewCode ? `${p.crewCode} · ` : ''}
                      {p.designation}
                    </span>
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

function PlanDialog({
  state,
  form,
  editingId,
  onClose,
  onSave,
}: {
  state: PlanDialogState
  form: FormState
  editingId: string | null
  onClose: () => void
  onSave: (plan: Plan, target: Target | null) => void
}) {
  const { drivers, units, assignments, schedules, reports, settings } =
    useDispatcherStore()
  const [plan, setPlan] = useState<Plan>(() => {
    if (state.kind === 'edit') return state.plan
    const flights = form.flights.filter((f) =>
      state.target.crewKeys.some((k) => k.startsWith(`${f.key}|`))
    )
    const t = suggestPickupTimes(flights)
    return {
      id: nextPickupId(),
      mode: state.mode,
      driverId: null,
      unitId: null,
      pickupAt: t.start,
      finishAt: t.finish,
      pickupAddress: '',
      destinationAddress: '',
      voucherReason: state.mode === 'GRAB' ? DEFAULT_VOUCHER_REASON : '',
    }
  })
  const [error, setError] = useState('')
  const set = <K extends keyof Plan>(k: K, v: Plan[K]) =>
    setPlan((p) => ({ ...p, [k]: v }))
  const options = driverOptions({
    drivers,
    plans: form.plans,
    planId: plan.id,
    start: plan.pickupAt,
    finish: plan.finishAt,
    schedules,
    editingId,
    reports,
    maxDutyHours: settings.maxDutyHours,
  })
  const chosen = options.find((o) => o.driver.id === plan.driverId)

  const save = () => {
    const unit = plan.driverId
      ? activeUnitsOf(plan.driverId, assignments, units)[0]
      : undefined
    const next = {
      ...plan,
      unitId: plan.mode === 'COMPANY' ? (unit?.id ?? null) : null,
    }
    const err = planError(next, {
      hasUnit: !!unit,
      usedElsewhere: !!chosen?.disabled,
    })
    if (err) {
      setError(err)
      return
    }
    onSave(next, state.kind === 'new' ? state.target : null)
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className='sm:max-w-xl'>
        <DialogHeader>
          <DialogTitle>
            {state.kind === 'new' ? 'New' : 'Edit'}{' '}
            {transportModeLabel[plan.mode]} pickup
          </DialogTitle>
          <DialogDescription>
            {state.kind === 'new'
              ? `${state.target.crewKeys.length} crew will be assigned to this pickup.`
              : 'Changes apply to every crew of this pickup.'}
          </DialogDescription>
        </DialogHeader>
        <div className='grid gap-3 sm:grid-cols-2'>
          {plan.mode === 'COMPANY' && (
            <FormField
              label='Driver & Unit'
              htmlFor='plan-driver'
              required
              className='sm:col-span-2'
            >
              <Select
                value={plan.driverId ?? ''}
                onValueChange={(v) => set('driverId', v)}
              >
                <SelectTrigger id='plan-driver' className='w-full'>
                  <SelectValue placeholder='Select driver...' />
                </SelectTrigger>
                <SelectContent>
                  {options.map((o) => {
                    const unit = activeUnitsOf(
                      o.driver.id,
                      assignments,
                      units
                    )[0]
                    return (
                      <SelectItem
                        key={o.driver.id}
                        value={o.driver.id}
                        disabled={!!o.disabled}
                      >
                        <span>
                          {o.driver.driverName}
                          <span className='text-muted-foreground'>
                            {unit
                              ? ` · ${unit.unitCode} ${unit.plateNumber}`
                              : ' · no unit'}
                          </span>
                          {(o.disabled || o.warnings.length > 0) && (
                            <span className='ms-1 text-amber-600'>
                              ({o.disabled || o.warnings.join(', ')})
                            </span>
                          )}
                        </span>
                      </SelectItem>
                    )
                  })}
                </SelectContent>
              </Select>
              {chosen && chosen.warnings.length > 0 && (
                <p className='flex items-center gap-1 text-xs text-amber-600'>
                  <TriangleAlert className='size-3.5' />{' '}
                  {chosen.warnings.join(' · ')}
                </p>
              )}
            </FormField>
          )}
          {plan.mode === 'GRAB' && (
            <FormField
              label='Voucher Reason'
              htmlFor='plan-reason'
              required
              className='sm:col-span-2'
            >
              <Input
                id='plan-reason'
                maxLength={1000}
                value={plan.voucherReason}
                onChange={(e) => set('voucherReason', e.target.value)}
              />
            </FormField>
          )}
          <FormField label='Pickup' htmlFor='plan-start' required>
            <Input
              id='plan-start'
              type='datetime-local'
              value={plan.pickupAt}
              onChange={(e) => set('pickupAt', e.target.value)}
            />
          </FormField>
          <FormField label='Finish' htmlFor='plan-finish' required>
            <Input
              id='plan-finish'
              type='datetime-local'
              value={plan.finishAt}
              onChange={(e) => set('finishAt', e.target.value)}
            />
          </FormField>
          {plan.mode !== 'SELF' && (
            <>
              <FormField label='Pickup Address' htmlFor='plan-from'>
                <Input
                  id='plan-from'
                  maxLength={300}
                  value={plan.pickupAddress}
                  onChange={(e) => set('pickupAddress', e.target.value)}
                />
              </FormField>
              <FormField label='Destination Address' htmlFor='plan-to'>
                <Input
                  id='plan-to'
                  maxLength={300}
                  value={plan.destinationAddress}
                  onChange={(e) => set('destinationAddress', e.target.value)}
                />
              </FormField>
            </>
          )}
        </div>
        <ErrorList errors={error ? [error] : []} />
        <DialogFooter>
          <Button variant='outline' onClick={onClose}>
            Cancel
          </Button>
          <Button variant='success' onClick={save}>
            {state.kind === 'new' ? 'Create & Assign' : 'Save'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
