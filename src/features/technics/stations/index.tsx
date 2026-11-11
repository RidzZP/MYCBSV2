import { useState } from 'react'
import {
  ChevronRight,
  FolderTree,
  MapPin,
  Pencil,
  Plus,
  Save,
  Trash2,
  TriangleAlert,
  Warehouse,
} from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { useSimulatedLoading } from '@/hooks/use-simulated-loading'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { CommercialPage as Page } from '@/features/commercial/components/commercial-page'
import { Field } from '../components/field'
import { useDebouncedValue } from '../components/lib'
import { ActiveBadge, NoAccess } from '../components/ui'
import { newId } from '../data/mock'
import { useTechnicsAccess, useTechnicsStore } from '../data/store'
import { type RecordStatus } from '../data/types'

type Level = 'station' | 'main' | 'sub'
const levelLabel: Record<Level, string> = {
  station: 'Station',
  main: 'Main Location',
  sub: 'Sub Location',
}

type EditState = {
  level: Level
  id: string
  name: string
  remarks: string
  status: RecordStatus
}

type Item = {
  id: string
  name: string
  sub?: string
  status: RecordStatus
  canMutate: boolean
  noAccess?: boolean
}

/** One column of the Stations › Main Locations › Sub Locations finder. */
function FinderColumn({
  title,
  icon,
  items,
  selectedId,
  onSelect,
  search,
  onSearch,
  placeholder,
  emptyText,
  onAdd,
  addDisabled,
  onEdit,
  onDelete,
}: {
  title: string
  icon: React.ReactNode
  items: Item[]
  selectedId?: string
  onSelect?: (id: string) => void
  search: string
  onSearch: (v: string) => void
  placeholder: string
  emptyText: string
  onAdd?: () => void
  addDisabled?: boolean
  onEdit: (id: string) => void
  onDelete: (id: string) => void
}) {
  return (
    <Card className='gap-3 py-4'>
      <CardHeader className='flex items-center justify-between gap-2 px-4'>
        <CardTitle className='flex items-center gap-2 text-base'>
          {icon}
          {title}
          <span className='text-xs font-normal text-muted-foreground'>
            ({items.length})
          </span>
        </CardTitle>
        {onAdd && (
          <Button
            variant='success'
            size='sm'
            onClick={onAdd}
            disabled={addDisabled}
          >
            <Plus /> Add
          </Button>
        )}
      </CardHeader>
      <CardContent className='flex flex-col gap-2 px-4'>
        <Input
          placeholder={placeholder}
          value={search}
          onChange={(e) => onSearch(e.target.value)}
        />
        <div className='flex h-[28rem] flex-col gap-1 overflow-y-auto rounded-md border p-1'>
          {items.length === 0 && (
            <p className='m-auto px-4 text-center text-sm text-muted-foreground'>
              {emptyText}
            </p>
          )}
          {items.map((it) => (
            <div
              key={it.id}
              role={onSelect ? 'button' : undefined}
              tabIndex={onSelect ? 0 : undefined}
              data-testid='finder-item'
              onClick={() => onSelect?.(it.id)}
              onKeyDown={(e) => e.key === 'Enter' && onSelect?.(it.id)}
              className={cn(
                'group flex items-center gap-2 rounded-md px-2 py-1.5 text-sm',
                onSelect && 'cursor-pointer hover:bg-muted',
                it.id === selectedId && 'bg-primary/10 font-medium'
              )}
            >
              <div className='min-w-0 flex-1'>
                <div className='flex items-center gap-1.5'>
                  <span className='truncate'>{it.name}</span>
                  {it.noAccess && (
                    <span title='You are not assigned to this station. Visible for search/filter only; actions are blocked.'>
                      <TriangleAlert
                        className='size-3.5 shrink-0 text-amber-500'
                        aria-label='Not assigned to this station'
                      />
                    </span>
                  )}
                </div>
                {it.sub && (
                  <div className='truncate text-xs text-muted-foreground'>
                    {it.sub}
                  </div>
                )}
              </div>
              {it.status === 'INACTIVE' && <ActiveBadge status={it.status} />}
              {it.canMutate && (
                <div className='flex shrink-0 gap-0.5'>
                  <Button
                    size='icon'
                    variant='ghost'
                    className='size-7 text-orange-500'
                    aria-label={`Edit ${it.name}`}
                    onClick={(e) => {
                      e.stopPropagation()
                      onEdit(it.id)
                    }}
                  >
                    <Pencil />
                  </Button>
                  {it.status === 'ACTIVE' && (
                    <Button
                      size='icon'
                      variant='ghost'
                      className='size-7 text-destructive'
                      aria-label={`Deactivate ${it.name}`}
                      onClick={(e) => {
                        e.stopPropagation()
                        onDelete(it.id)
                      }}
                    >
                      <Trash2 />
                    </Button>
                  )}
                </div>
              )}
              {onSelect && (
                <ChevronRight className='size-4 shrink-0 text-muted-foreground' />
              )}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

export function Stations() {
  const loading = useSimulatedLoading('technics-stations')
  const { can, canUseStation } = useTechnicsAccess()
  const stations = useTechnicsStore((s) => s.stations)
  const mains = useTechnicsStore((s) => s.mainLocations)
  const subs = useTechnicsStore((s) => s.subLocations)
  const update = useTechnicsStore((s) => s.update)

  const [stationId, setStationId] = useState('')
  const [mainId, setMainId] = useState('')
  const [q, setQ] = useState({ station: '', main: '', sub: '' })
  const dq = {
    station: useDebouncedValue(q.station).toLowerCase(),
    main: useDebouncedValue(q.main).toLowerCase(),
    sub: useDebouncedValue(q.sub).toLowerCase(),
  }
  const [adding, setAdding] = useState<{
    level: Level
    name: string
    remarks: string
  } | null>(null)
  const [addError, setAddError] = useState('')
  const [editing, setEditing] = useState<EditState | null>(null)
  const [editError, setEditError] = useState('')
  const [deleting, setDeleting] = useState<{
    level: Level
    id: string
    name: string
  } | null>(null)

  if (!can('TECHNICS.STATIONS.VIEW'))
    return (
      <Page title='Stations'>
        <NoAccess feature='Stations' />
      </Page>
    )

  const station = stations.find((s) => s.id === stationId)
  const main = mains.find((m) => m.id === mainId)
  const canStation = (id: string, perm: string) =>
    can(perm) && canUseStation(id)

  const stationItems: Item[] = stations
    .filter((s) => `${s.name} ${s.remarks}`.toLowerCase().includes(dq.station))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((s) => ({
      id: s.id,
      name: s.name,
      sub: s.remarks,
      status: s.status,
      canMutate:
        canStation(s.id, 'TECHNICS.STATIONS.EDIT_STATION') ||
        canStation(s.id, 'TECHNICS.STATIONS.DELETE_STATION'),
      noAccess: !canUseStation(s.id),
    }))
  const mainItems: Item[] = mains
    .filter(
      (m) => m.stationId === stationId && m.name.toLowerCase().includes(dq.main)
    )
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((m) => ({
      id: m.id,
      name: m.name,
      sub: `${subs.filter((b) => b.mainLocationId === m.id).length} sub location(s)`,
      status: m.status,
      canMutate: canStation(m.stationId, 'TECHNICS.STATIONS.EDIT_LOCATION'),
    }))
  const subItems: Item[] = subs
    .filter(
      (b) =>
        b.mainLocationId === mainId && b.name.toLowerCase().includes(dq.sub)
    )
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((b) => ({
      id: b.id,
      name: b.name,
      status: b.status,
      canMutate: canStation(b.stationId, 'TECHNICS.STATIONS.EDIT_LOCATION'),
    }))

  const saveNew = () => {
    if (!adding) return
    const name = adding.name.trim().toUpperCase()
    if (!name)
      return setAddError(`${levelLabel[adding.level]} name is required.`)
    if (adding.level === 'station') {
      const dup = stations.find((s) => s.name.toUpperCase() === name)
      if (dup?.status === 'ACTIVE')
        return setAddError('Station name or code already exists and is ACTIVE.')
      update((s) => ({
        stations: dup
          ? s.stations.map((x) =>
              x.id === dup.id
                ? { ...x, status: 'ACTIVE', remarks: adding.remarks.trim() }
                : x
            )
          : [
              ...s.stations,
              {
                id: newId('WH'),
                name,
                remarks: adding.remarks.trim(),
                status: 'ACTIVE',
              },
            ],
      }))
    } else if (adding.level === 'main') {
      if (station?.status !== 'ACTIVE')
        return setAddError('Selected station is no longer active.')
      const dup = mains.find(
        (m) => m.stationId === stationId && m.name.toUpperCase() === name
      )
      if (dup?.status === 'ACTIVE')
        return setAddError(
          'Main Location already exists and is ACTIVE in this Station.'
        )
      update((s) => ({
        mainLocations: dup
          ? s.mainLocations.map((x) =>
              x.id === dup.id ? { ...x, status: 'ACTIVE' } : x
            )
          : [
              ...s.mainLocations,
              { id: newId('RK'), stationId, name, status: 'ACTIVE' },
            ],
      }))
    } else {
      if (main?.status !== 'ACTIVE')
        return setAddError(
          'Selected Station and Main Location are invalid or inactive.'
        )
      const dup = subs.find(
        (b) => b.mainLocationId === mainId && b.name.toUpperCase() === name
      )
      if (dup?.status === 'ACTIVE')
        return setAddError(
          'Sub Location already exists and is ACTIVE in this Main Location.'
        )
      update((s) => ({
        subLocations: dup
          ? s.subLocations.map((x) =>
              x.id === dup.id ? { ...x, status: 'ACTIVE' } : x
            )
          : [
              ...s.subLocations,
              {
                id: newId('BN'),
                stationId,
                mainLocationId: mainId,
                name,
                status: 'ACTIVE',
              },
            ],
      }))
    }
    toast.success(`${levelLabel[adding.level]} ${name} saved`)
    setAdding(null)
  }

  const saveEdit = () => {
    if (!editing) return
    const name = editing.name.trim().toUpperCase()
    if (!name)
      return setEditError(`${levelLabel[editing.level]} name is required.`)
    const patch = { name, status: editing.status }
    update((s) =>
      editing.level === 'station'
        ? {
            stations: s.stations.map((x) =>
              x.id === editing.id
                ? { ...x, ...patch, remarks: editing.remarks.trim() }
                : x
            ),
          }
        : editing.level === 'main'
          ? {
              mainLocations: s.mainLocations.map((x) =>
                x.id === editing.id ? { ...x, ...patch } : x
              ),
            }
          : {
              subLocations: s.subLocations.map((x) =>
                x.id === editing.id ? { ...x, ...patch } : x
              ),
            }
    )
    toast.success(`${levelLabel[editing.level]} updated`)
    setEditing(null)
  }

  const openEdit = (level: Level, id: string) => {
    setEditError('')
    if (level === 'station') {
      const s = stations.find((x) => x.id === id)!
      setEditing({
        level,
        id,
        name: s.name,
        remarks: s.remarks,
        status: s.status,
      })
    } else if (level === 'main') {
      const m = mains.find((x) => x.id === id)!
      setEditing({ level, id, name: m.name, remarks: '', status: m.status })
    } else {
      const b = subs.find((x) => x.id === id)!
      setEditing({ level, id, name: b.name, remarks: '', status: b.status })
    }
  }

  const openAdd = (level: Level) => {
    setAddError('')
    setAdding({ level, name: '', remarks: '' })
  }

  const parentText =
    adding?.level === 'main'
      ? `Station: ${station?.name}`
      : adding?.level === 'sub'
        ? `${station?.name} › ${main?.name}`
        : 'Stations are the top level of the storage hierarchy.'

  return (
    <Page
      title='Stations'
      description='Storage hierarchy: Station › Main Location (rack) › Sub Location (bin).'
    >
      {loading ? (
        <div className='grid gap-4 lg:grid-cols-3'>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className='h-[34rem] w-full' />
          ))}
        </div>
      ) : (
        <div className='grid gap-4 lg:grid-cols-3'>
          <FinderColumn
            title='Stations'
            icon={<Warehouse className='size-4' />}
            items={stationItems}
            selectedId={stationId}
            onSelect={(id) => {
              setStationId(id)
              setMainId('')
            }}
            search={q.station}
            onSearch={(v) => setQ({ ...q, station: v })}
            placeholder='Search station...'
            emptyText='No stations found'
            onAdd={
              can('TECHNICS.STATIONS.CREATE_STATION')
                ? () => openAdd('station')
                : undefined
            }
            onEdit={(id) => openEdit('station', id)}
            onDelete={(id) =>
              setDeleting({
                level: 'station',
                id,
                name: stations.find((s) => s.id === id)!.name,
              })
            }
          />
          <FinderColumn
            title='Main Locations'
            icon={<FolderTree className='size-4' />}
            items={mainItems}
            selectedId={mainId}
            onSelect={setMainId}
            search={q.main}
            onSearch={(v) => setQ({ ...q, main: v })}
            placeholder='Search main locations...'
            emptyText={
              stationId ? 'No main locations' : 'Select a station first'
            }
            onAdd={
              can('TECHNICS.STATIONS.CREATE_LOCATION')
                ? () => openAdd('main')
                : undefined
            }
            addDisabled={
              !stationId ||
              !canUseStation(stationId) ||
              station?.status !== 'ACTIVE'
            }
            onEdit={(id) => openEdit('main', id)}
            onDelete={(id) =>
              setDeleting({
                level: 'main',
                id,
                name: mains.find((m) => m.id === id)!.name,
              })
            }
          />
          <FinderColumn
            title='Sub Locations'
            icon={<MapPin className='size-4' />}
            items={subItems}
            search={q.sub}
            onSearch={(v) => setQ({ ...q, sub: v })}
            placeholder='Search sub locations...'
            emptyText={
              mainId ? 'No sub locations' : 'Select a main location first'
            }
            onAdd={
              can('TECHNICS.STATIONS.CREATE_LOCATION')
                ? () => openAdd('sub')
                : undefined
            }
            addDisabled={
              !mainId || !canUseStation(stationId) || main?.status !== 'ACTIVE'
            }
            onEdit={(id) => openEdit('sub', id)}
            onDelete={(id) =>
              setDeleting({
                level: 'sub',
                id,
                name: subs.find((b) => b.id === id)!.name,
              })
            }
          />
        </div>
      )}

      <Dialog
        open={adding !== null}
        onOpenChange={(o) => !o && setAdding(null)}
      >
        <DialogContent className='sm:max-w-md'>
          <DialogHeader>
            <DialogTitle>Add {adding && levelLabel[adding.level]}</DialogTitle>
            <DialogDescription>{parentText}</DialogDescription>
          </DialogHeader>
          {adding && (
            <div className='grid gap-3'>
              <Field
                label={
                  adding.level === 'station'
                    ? 'Station Name'
                    : `${levelLabel[adding.level]} Name / Code`
                }
                required
                htmlFor='loc-new-name'
                error={addError}
              >
                <Input
                  id='loc-new-name'
                  autoFocus
                  placeholder={
                    adding.level === 'station'
                      ? 'e.g. CAWANG, BALIKPAPAN'
                      : adding.level === 'main'
                        ? 'e.g. RK-1A, SHELF-2B'
                        : 'e.g. BIN-A, BOX-12'
                  }
                  value={adding.name}
                  onChange={(e) =>
                    setAdding({ ...adding, name: e.target.value })
                  }
                  onKeyDown={(e) => e.key === 'Enter' && saveNew()}
                />
              </Field>
              {adding.level === 'station' && (
                <Field label='Remarks' htmlFor='loc-new-remarks'>
                  <Textarea
                    id='loc-new-remarks'
                    rows={2}
                    placeholder='e.g. Main terminal location'
                    value={adding.remarks}
                    onChange={(e) =>
                      setAdding({ ...adding, remarks: e.target.value })
                    }
                  />
                </Field>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant='outline' onClick={() => setAdding(null)}>
              Cancel
            </Button>
            <Button variant='success' onClick={saveNew}>
              <Save /> Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={editing !== null}
        onOpenChange={(o) => !o && setEditing(null)}
      >
        <DialogContent className='sm:max-w-md'>
          <DialogHeader>
            <DialogTitle>
              Edit {editing && levelLabel[editing.level]}
            </DialogTitle>
            <DialogDescription>ID: {editing?.id}</DialogDescription>
          </DialogHeader>
          {editing && (
            <div className='grid gap-3'>
              <Field
                label='Name / Code'
                required
                htmlFor='loc-edit-name'
                error={editError}
              >
                <Input
                  id='loc-edit-name'
                  value={editing.name}
                  onChange={(e) =>
                    setEditing({ ...editing, name: e.target.value })
                  }
                />
              </Field>
              {editing.level === 'station' && (
                <Field label='Remarks' htmlFor='loc-edit-remarks'>
                  <Textarea
                    id='loc-edit-remarks'
                    rows={2}
                    value={editing.remarks}
                    onChange={(e) =>
                      setEditing({ ...editing, remarks: e.target.value })
                    }
                  />
                </Field>
              )}
              <Field label='Status'>
                <Select
                  value={editing.status}
                  onValueChange={(v) =>
                    setEditing({ ...editing, status: v as RecordStatus })
                  }
                >
                  <SelectTrigger className='w-40'>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value='ACTIVE'>ACTIVE</SelectItem>
                    <SelectItem value='INACTIVE'>INACTIVE</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            </div>
          )}
          <DialogFooter>
            <Button variant='outline' onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button variant='warning' onClick={saveEdit}>
              <Save /> Update
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Deactivate ${deleting ? levelLabel[deleting.level] : ''}`}
        desc={`Deactivate ${deleting?.name}? It stays in history but can no longer be selected for new stock.`}
        destructive
        confirmText='Deactivate'
        handleConfirm={() => {
          if (!deleting) return
          const { level, id } = deleting
          update((s) =>
            level === 'station'
              ? {
                  stations: s.stations.map((x) =>
                    x.id === id ? { ...x, status: 'INACTIVE' } : x
                  ),
                }
              : level === 'main'
                ? {
                    mainLocations: s.mainLocations.map((x) =>
                      x.id === id ? { ...x, status: 'INACTIVE' } : x
                    ),
                  }
                : {
                    subLocations: s.subLocations.map((x) =>
                      x.id === id ? { ...x, status: 'INACTIVE' } : x
                    ),
                  }
          )
          toast.success(`${deleting.name} deactivated`)
          setDeleting(null)
        }}
      />
    </Page>
  )
}
