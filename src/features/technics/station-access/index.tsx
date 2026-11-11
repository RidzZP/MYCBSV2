import { useMemo, useState } from 'react'
import { Save, UserRound } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { useSimulatedLoading } from '@/hooks/use-simulated-loading'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { CommercialPage as Page } from '@/features/commercial/components/commercial-page'
import { Field } from '../components/field'
import { useDebouncedValue } from '../components/lib'
import { NoAccess, SearchSelect } from '../components/ui'
import {
  ALL_STATIONS,
  hasRoleManager,
  STATION_SCOPED,
} from '../data/permissions'
import { useTechnicsAccess, useTechnicsStore } from '../data/store'

export function StationAccess() {
  const loading = useSimulatedLoading('technics-station-access')
  const { can } = useTechnicsAccess()
  const staff = useTechnicsStore((s) => s.staff)
  const roles = useTechnicsStore((s) => s.roles)
  const stations = useTechnicsStore((s) => s.stations)
  const staffAccess = useTechnicsStore((s) => s.staffAccess)
  const update = useTechnicsStore((s) => s.update)

  const [staffSearch, setStaffSearch] = useState('')
  const [stationSearch, setStationSearch] = useState('')
  const dStaff = useDebouncedValue(staffSearch).toLowerCase()
  const dStation = useDebouncedValue(stationSearch).toLowerCase()
  const [staffId, setStaffId] = useState<number | null>(null)
  const [roleId, setRoleId] = useState('')
  const [stationIds, setStationIds] = useState<string[]>([])

  const activeRoles = roles.filter((r) => r.isActive)
  const activeStations = stations.filter((s) => s.status === 'ACTIVE')
  const roleOf = (id: number) => {
    const a = staffAccess.find((x) => x.staffId === id)
    return roles.find((r) => r.id === a?.roleId)
  }

  const staffRows = useMemo(
    () =>
      staff
        .filter((s) =>
          `${s.name} ${s.loginId} ${s.designation}`
            .toLowerCase()
            .includes(dStaff)
        )
        .sort((a, b) => a.name.localeCompare(b.name)),
    [staff, dStaff]
  )

  if (!can('TECHNICS.STATION_ACCESS.VIEW'))
    return (
      <Page title='Station Access'>
        <NoAccess feature='Station Access' />
      </Page>
    )

  const role = roles.find((r) => r.id === roleId)
  const scoped = !!role?.permissions.includes(STATION_SCOPED)
  const selected = staff.find((s) => s.id === staffId)

  const pickStaff = (id: number) => {
    const a = staffAccess.find((x) => x.staffId === id)
    setStaffId(id)
    setRoleId(a?.roleId ?? '')
    setStationIds(a?.stationIds ?? [])
    setStationSearch('')
  }

  const save = () => {
    if (!staffId) return
    if (!can('TECHNICS.STATION_ACCESS.ASSIGN_ROLE'))
      return toast.error('You are not allowed to assign roles.')
    if (!role) return toast.error('Select a Technics role.')
    if (scoped && !can('TECHNICS.STATION_ACCESS.ASSIGN_STATION'))
      return toast.error('You are not allowed to assign stations.')
    const next = staffAccess.some((a) => a.staffId === staffId)
      ? staffAccess.map((a) =>
          a.staffId === staffId
            ? { ...a, roleId, stationIds: scoped ? stationIds : [] }
            : a
        )
      : [
          ...staffAccess,
          { staffId, roleId, stationIds: scoped ? stationIds : [] },
        ]
    if (!hasRoleManager(roles, next))
      return toast.error(
        'At least one active assigned role manager must remain.'
      )
    update(() => ({ staffAccess: next }))
    toast.success(`Access saved for ${selected?.name}`)
  }

  const scopeText = (permissions: string[]) =>
    permissions.includes(ALL_STATIONS)
      ? 'All stations'
      : permissions.includes(STATION_SCOPED)
        ? 'Assigned stations only'
        : 'No station scope'

  const stationRows = activeStations.filter((s) =>
    `${s.name} ${s.remarks}`.toLowerCase().includes(dStation)
  )

  return (
    <Page
      title='Station Access'
      description='Assign a Technics role and, for station-scoped roles, the stations a user may act on.'
    >
      {loading ? (
        <div className='grid gap-4 lg:grid-cols-[24rem_1fr]'>
          <Skeleton className='h-[36rem]' />
          <Skeleton className='h-[36rem]' />
        </div>
      ) : (
        <div className='grid items-start gap-4 lg:grid-cols-[24rem_minmax(0,1fr)]'>
          <Card className='gap-3 py-4'>
            <CardHeader className='px-4'>
              <CardTitle className='text-base'>Staff User</CardTitle>
            </CardHeader>
            <CardContent className='flex flex-col gap-2 px-4'>
              <Input
                placeholder='Search staff...'
                value={staffSearch}
                onChange={(e) => setStaffSearch(e.target.value)}
              />
              <div className='flex h-[30rem] flex-col gap-1 overflow-y-auto'>
                {staffRows.map((s) => {
                  const r = roleOf(s.id)
                  return (
                    <button
                      key={s.id}
                      type='button'
                      data-testid='staff-item'
                      onClick={() => pickStaff(s.id)}
                      className={cn(
                        'flex items-center gap-3 rounded-md border px-3 py-2 text-start text-sm hover:bg-muted',
                        staffId === s.id && 'border-primary bg-primary/10'
                      )}
                    >
                      <UserRound className='size-4 shrink-0 text-muted-foreground' />
                      <span className='min-w-0 flex-1'>
                        <span className='block truncate font-medium'>
                          {s.name}
                        </span>
                        <span className='block truncate text-xs text-muted-foreground'>
                          {s.loginId} · {s.designation}
                        </span>
                      </span>
                      {r && (
                        <Badge
                          variant={
                            r.code === 'NO_ACCESS' ? 'outline' : 'secondary'
                          }
                          className='shrink-0'
                        >
                          {r.name}
                        </Badge>
                      )}
                    </button>
                  )
                })}
              </div>
            </CardContent>
          </Card>

          <Card className='gap-3 py-4'>
            <CardHeader className='flex items-center justify-between gap-2 px-4'>
              <CardTitle className='text-base'>
                Technics Role &amp; Station Access
              </CardTitle>
              <Button
                variant='success'
                size='sm'
                onClick={save}
                disabled={!selected}
              >
                <Save /> Save
              </Button>
            </CardHeader>
            <CardContent className='flex flex-col gap-4 px-4'>
              {!selected ? (
                <p className='py-16 text-center text-sm text-muted-foreground'>
                  Select staff user
                </p>
              ) : (
                <>
                  <div>
                    <div className='font-semibold'>{selected.name}</div>
                    <p className='text-xs text-muted-foreground'>
                      Choose a Technics role. Station assignments appear for
                      station-scoped roles.
                    </p>
                  </div>
                  <Field label='Technics Role' htmlFor='sa-role'>
                    <SearchSelect
                      id='sa-role'
                      value={roleId}
                      onChange={setRoleId}
                      placeholder='Select role...'
                      options={activeRoles.map((r) => ({
                        value: r.id,
                        label: r.name,
                        hint: scopeText(r.permissions),
                      }))}
                    />
                  </Field>
                  {role && !scoped && (
                    <p className='rounded-md border border-dashed p-4 text-sm text-muted-foreground'>
                      Station assignment is not required for this role (
                      {scopeText(role.permissions).toLowerCase()}).
                    </p>
                  )}
                  {scoped && (
                    <div className='flex flex-col gap-2'>
                      <div className='flex flex-wrap items-center gap-2'>
                        <Input
                          placeholder='Search station...'
                          value={stationSearch}
                          onChange={(e) => setStationSearch(e.target.value)}
                          className='max-w-xs'
                        />
                        <Button
                          size='sm'
                          variant='outline'
                          onClick={() =>
                            setStationIds(activeStations.map((s) => s.id))
                          }
                        >
                          All
                        </Button>
                        <Button
                          size='sm'
                          variant='outline'
                          onClick={() => setStationIds([])}
                        >
                          Clear
                        </Button>
                        <span className='text-sm text-muted-foreground'>
                          {stationIds.length} station(s) assigned
                        </span>
                      </div>
                      <div className='grid max-h-[22rem] gap-1 overflow-y-auto rounded-md border p-2 sm:grid-cols-2'>
                        {stationRows.map((s) => (
                          <label
                            key={s.id}
                            className='flex items-start gap-2 rounded-md p-2 text-sm hover:bg-muted'
                          >
                            <Checkbox
                              checked={stationIds.includes(s.id)}
                              onCheckedChange={(c) =>
                                setStationIds(
                                  c === true
                                    ? [...stationIds, s.id]
                                    : stationIds.filter((x) => x !== s.id)
                                )
                              }
                            />
                            <span>
                              <span className='block font-medium'>
                                {s.name}
                              </span>
                              <span className='block text-xs text-muted-foreground'>
                                {s.remarks}
                              </span>
                            </span>
                          </label>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </Page>
  )
}
