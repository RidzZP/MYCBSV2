import { useMemo, useState } from 'react'
import { format } from 'date-fns'
import {
  ArrowLeftRight,
  ArrowUpDown,
  Ban,
  Eye,
  FileSpreadsheet,
  FilterX,
  GitBranch,
  History,
  PackageCheck,
  Pencil,
  Plane,
  PlaneLanding,
  PlaneTakeoff,
  Plus,
  Trash2,
  TriangleAlert,
} from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { useScrollAfterLoad } from '@/hooks/use-scroll-after-load'
import { useSimulatedLoading } from '@/hooks/use-simulated-loading'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { rowActionsGrid } from '@/components/row-actions'
import { TableSkeleton } from '@/features/commercial/components/commercial-page'
import { Field } from '../components/field'
import { downloadCsv, useDebouncedValue } from '../components/lib'
import { Pager, SearchSelect, StatusBadge, ToneBadge } from '../components/ui'
import { useTechnicsAccess, useTechnicsStore } from '../data/store'
import { type Part, type TypeCode, typeCodes } from '../data/types'
import {
  AcceptRelocateDialog,
  AlternateDialog,
  InstallDialog,
  RejectRelocateDialog,
  RelocateDialog,
  RemovalDialog,
  UninstallDialog,
} from './action-dialogs'
import { ConsInOutDialog } from './cons-inout-dialog'
import { HistoryDialog } from './history-dialog'
import {
  daysUntil,
  fmtDate,
  isInstalled,
  nextCalibration,
  PAGE_SIZE,
} from './lib'
import { PartFormDialog } from './part-form-dialog'

type DialogState =
  | { kind: 'form'; part: Part | null; readOnly: boolean }
  | {
      kind:
        | 'history'
        | 'relocate'
        | 'accept'
        | 'reject'
        | 'remove'
        | 'install'
        | 'uninstall'
      part: Part
    }
  | { kind: 'alternate' | 'inout' }
  | null

const emptyFilters = {
  stationId: '',
  mainId: '',
  subId: '',
  vendorId: '',
  stateId: '',
}

function ActionButton({
  label,
  onClick,
  className,
  children,
}: {
  label: string
  onClick: () => void
  className?: string
  children: React.ReactNode
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          size='icon'
          variant='ghost'
          className={cn('size-7', className)}
          aria-label={label}
          onClick={onClick}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

/** One inventory tab (Rotables / Consumables / Tools & Assets). */
export function InventoryTab({ type }: { type: TypeCode }) {
  const access = useTechnicsAccess()
  const { can, canUseStation } = access
  const s = useTechnicsStore()
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState(emptyFilters)
  const [page, setPage] = useState(1)
  const [sortAsc, setSortAsc] = useState(false)
  const [dialog, setDialog] = useState<DialogState>(null)
  const dSearch = useDebouncedValue(search)

  const filterKey = `${type}|${dSearch}|${Object.values(filters).join('|')}`
  const loading = useSimulatedLoading(`inventory|${filterKey}`)
  const { ref: resultRef, requestScroll } = useScrollAfterLoad(loading)

  const lookup = useMemo(() => {
    const m = <T extends { id: string }>(xs: T[]) =>
      new Map(xs.map((x) => [x.id, x]))
    return {
      stations: m(s.stations),
      mains: m(s.mainLocations),
      subs: m(s.subLocations),
      vendors: m(s.vendors),
      states: m(s.states),
      subStates: m(s.subStates),
      master: new Map(s.masterParts.map((x) => [x.partNbr, x])),
      altOf: new Map(s.alternates.map((a) => [a.altPartNbr, a.mainPartNbr])),
    }
  }, [
    s.stations,
    s.mainLocations,
    s.subLocations,
    s.vendors,
    s.states,
    s.subStates,
    s.masterParts,
    s.alternates,
  ])

  /** Total serviceable stock per PN + station (low stock reminder). */
  const svcTotals = useMemo(() => {
    const t = new Map<string, number>()
    for (const p of s.parts)
      if (
        !p.unused &&
        p.type === 'CON' &&
        lookup.states.get(p.stateId)?.code === 'SVC'
      ) {
        const k = `${p.partNbr}|${p.stationId}`
        t.set(k, (t.get(k) ?? 0) + p.qty)
      }
    return t
  }, [s.parts, lookup])

  const rows = useMemo(() => {
    const tokens = dSearch.toLowerCase().split(/\s+/).filter(Boolean)
    const out = s.parts.filter((p) => {
      if (p.unused || p.type !== type) return false
      if (filters.stationId && p.stationId !== filters.stationId) return false
      if (filters.mainId && p.mainLocationId !== filters.mainId) return false
      if (filters.subId && p.subLocationId !== filters.subId) return false
      if (filters.vendorId && p.vendorId !== filters.vendorId) return false
      if (filters.stateId && p.stateId !== filters.stateId) return false
      if (!tokens.length) return true
      const text = [
        p.partNbr,
        lookup.master.get(p.partNbr)?.name,
        p.serialNbr,
        p.poNbr,
        p.liveAcReg,
        p.usedToAircraft,
        lookup.stations.get(p.stationId)?.name,
        lookup.mains.get(p.mainLocationId)?.name,
        lookup.subs.get(p.subLocationId)?.name,
        lookup.states.get(p.stateId)?.name,
        lookup.states.get(p.stateId)?.code,
        lookup.subStates.get(p.subStateId)?.name,
        lookup.vendors.get(p.vendorId)?.name,
      ]
        .join(' ')
        .toLowerCase()
      return tokens.every((t) => text.includes(t))
    })
    return out.sort(
      (a, b) => (sortAsc ? 1 : -1) * a.updatedAt.localeCompare(b.updatedAt)
    )
  }, [s.parts, type, filters, dSearch, lookup, sortAsc])

  const pageRows = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const typeStates = s.states.filter((x) => x.types.includes(type))
  const typeInfo = typeCodes.find((t) => t.code === type)!

  const setFilter = (patch: Partial<typeof emptyFilters>) => {
    setFilters((f) => ({ ...f, ...patch }))
    setPage(1)
    requestScroll()
  }

  const name = (id: string, m: Map<string, { name: string }>) =>
    m.get(id)?.name ?? '-'
  const canSave = can('TECHNICS.INVENTORY.SAVE_PART')
  const actionStations = s.stations.filter(
    (x) => x.status === 'ACTIVE' && canUseStation(x.id)
  )

  const exportCsv = () => {
    const header = [
      'No.',
      'Part Number',
      'Part Description',
      'Serial Number',
      'Status',
      'Condition',
      'PO / RO Ref',
      'Qty',
      'Station',
      'Main Location',
      'Sub Location',
      'Live AC Reg',
      'Vendor',
      'Expiry Date',
      'Next Calibration Due',
      'Remarks',
    ]
    downloadCsv(
      `Inventory_${type}_${format(new Date(), 'yyyyMMdd_HHmmss')}.csv`,
      header,
      rows.map((p, i) => [
        i + 1,
        p.partNbr,
        lookup.master.get(p.partNbr)?.name ?? '',
        p.serialNbr,
        lookup.states.get(p.stateId)?.code ?? '',
        lookup.subStates.get(p.subStateId)?.code ?? '',
        p.poNbr,
        p.qty,
        name(p.stationId, lookup.stations),
        name(p.mainLocationId, lookup.mains),
        p.subLocationId ? name(p.subLocationId, lookup.subs) : '',
        p.liveAcReg || p.usedToAircraft,
        p.vendorId ? name(p.vendorId, lookup.vendors) : '',
        p.expiryDate,
        nextCalibration(p) ? format(nextCalibration(p)!, 'yyyy-MM-dd') : '',
        p.remarks,
      ])
    )
    toast.success(`Exported ${rows.length} ${typeInfo.name.toLowerCase()}`)
  }

  const statusCell = (p: Part) => {
    if (p.pendingRelocate)
      return (
        <ToneBadge
          tone='warning'
          title={`Waiting for ${name(p.pendingRelocate.targetStationId, lookup.stations)} acceptance`}
        >
          Relocation In Process
        </ToneBadge>
      )
    const st = lookup.states.get(p.stateId)
    const sub = lookup.subStates.get(p.subStateId)
    return (
      <div className='flex flex-wrap items-center gap-1'>
        <StatusBadge code={st?.code ?? '-'} name={st?.name ?? ''} />
        {sub && (
          <Badge variant='outline' className='font-normal' title={sub.name}>
            {sub.code}
          </Badge>
        )}
      </div>
    )
  }

  const dateTone = (d: Date | null, warnDays = 30) => {
    if (!d) return null
    const n = daysUntil(d)
    return n < 0 ? 'danger' : n <= warnDays ? 'warning' : 'muted'
  }

  const actions = (p: Part) => {
    const pending = !!p.pendingRelocate
    const installed = isInstalled(p, s)
    const canMutate = !pending && canUseStation(p.stationId)
    const out: React.ReactNode[] = [
      <ActionButton
        key='h'
        label='View Audit Trail Timeline'
        className='text-sky-600 dark:text-sky-400'
        onClick={() => setDialog({ kind: 'history', part: p })}
      >
        <History />
      </ActionButton>,
      <ActionButton
        key='e'
        label={canMutate && canSave ? 'Edit Specifications' : 'View Detail'}
        className={
          canMutate && canSave
            ? 'text-orange-500'
            : 'text-sky-600 dark:text-sky-400'
        }
        onClick={() =>
          setDialog({
            kind: 'form',
            part: p,
            readOnly: !(canMutate && canSave),
          })
        }
      >
        {canMutate && canSave ? <Pencil /> : <Eye />}
      </ActionButton>,
    ]
    if (
      pending &&
      can('TECHNICS.INVENTORY.ACCEPT_RELOCATION') &&
      canUseStation(p.pendingRelocate!.targetStationId)
    )
      out.push(
        <ActionButton
          key='a'
          label='Accept relocation'
          className='text-emerald-600 dark:text-emerald-400'
          onClick={() => setDialog({ kind: 'accept', part: p })}
        >
          <PackageCheck />
        </ActionButton>,
        <ActionButton
          key='r'
          label='Reject relocation'
          className='text-destructive'
          onClick={() => setDialog({ kind: 'reject', part: p })}
        >
          <Ban />
        </ActionButton>
      )
    if (type === 'ROT' && can('TECHNICS.INVENTORY.SAVE_PART')) {
      if (installed && !pending && actionStations.length)
        out.push(
          <ActionButton
            key='u'
            label='Uninstall from Aircraft'
            className='text-destructive'
            onClick={() => setDialog({ kind: 'uninstall', part: p })}
          >
            <PlaneTakeoff />
          </ActionButton>
        )
      else if (!installed && canMutate)
        out.push(
          <ActionButton
            key='i'
            label='Install to Aircraft'
            className='text-emerald-600 dark:text-emerald-400'
            onClick={() => setDialog({ kind: 'install', part: p })}
          >
            <PlaneLanding />
          </ActionButton>
        )
    }
    if (canMutate && !installed && can('TECHNICS.INVENTORY.MOVE_RELOCATE'))
      out.push(
        <ActionButton
          key='m'
          label='Relocate Part'
          className='text-sky-600 dark:text-sky-400'
          onClick={() => setDialog({ kind: 'relocate', part: p })}
        >
          <ArrowLeftRight />
        </ActionButton>
      )
    if (canMutate && can('TECHNICS.INVENTORY.SCRAP_EXCHANGE'))
      out.push(
        <ActionButton
          key='x'
          label={
            type === 'CON'
              ? 'Scrap / Dispose Part'
              : 'Remove Part: Scrap or Exchange'
          }
          className='text-destructive'
          onClick={() => setDialog({ kind: 'remove', part: p })}
        >
          <Trash2 />
        </ActionButton>
      )
    return <div className={rowActionsGrid}>{out}</div>
  }

  const locCells = (p: Part) => {
    if (isInstalled(p, s))
      return (
        <>
          <TableCell>
            <ToneBadge
              tone='warning'
              title={`Currently installed on aircraft ${p.liveAcReg}`}
            >
              <Plane className='size-3' /> On Aircraft
            </ToneBadge>
          </TableCell>
          <TableCell>-</TableCell>
          <TableCell>-</TableCell>
        </>
      )
    return (
      <>
        <TableCell className='font-medium'>
          {name(p.stationId, lookup.stations)}
        </TableCell>
        <TableCell>{name(p.mainLocationId, lookup.mains)}</TableCell>
        <TableCell>
          {p.subLocationId ? name(p.subLocationId, lookup.subs) : '-'}
        </TableCell>
      </>
    )
  }

  const colCount = type === 'CON' ? 14 : type === 'TLS' ? 13 : 11

  return (
    <div className='flex flex-col gap-4'>
      <Card className='gap-3 py-4'>
        <CardHeader className='flex flex-wrap items-center justify-between gap-2 px-4'>
          <CardTitle className='text-base'>
            {type === 'ROT'
              ? 'Advanced Search & Filter'
              : `${typeInfo.name} Search & Filter`}
          </CardTitle>
          <div className='flex flex-wrap gap-2'>
            {canSave && actionStations.length > 0 && (
              <Button
                variant='success'
                size='sm'
                onClick={() =>
                  setDialog({ kind: 'form', part: null, readOnly: false })
                }
              >
                <Plus /> Add New Part
              </Button>
            )}
            {can('TECHNICS.INVENTORY.MANAGE_ALTERNATES') && (
              <Button
                size='sm'
                variant='success'
                onClick={() => setDialog({ kind: 'alternate' })}
              >
                <GitBranch /> Add New Alternate
              </Button>
            )}
            {type === 'CON' &&
              (can('TECHNICS.INVENTORY.STOCK_IN') ||
                can('TECHNICS.INVENTORY.ISSUE_CONSUMABLE')) && (
                <Button
                  size='sm'
                  variant='secondary'
                  onClick={() => setDialog({ kind: 'inout' })}
                >
                  <ArrowUpDown /> Parts In / Out
                </Button>
              )}
          </div>
        </CardHeader>
        <CardContent className='flex flex-col gap-3 px-4'>
          <div className='grid gap-3 md:grid-cols-3 xl:grid-cols-[minmax(0,2fr)_repeat(5,minmax(0,1fr))]'>
            <Field label='Part Search' htmlFor={`inv-${type}-search`}>
              <Input
                id={`inv-${type}-search`}
                placeholder={
                  type === 'CON'
                    ? 'Search part number, description, vendor, location...'
                    : type === 'TLS'
                      ? 'Search tool part number, description, serial, location...'
                      : 'Search part number, description, serial, aircraft, location, or condition...'
                }
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setPage(1)
                }}
              />
            </Field>
            <Field label='Station'>
              <SearchSelect
                value={filters.stationId}
                onChange={(v) =>
                  setFilter({ stationId: v, mainId: '', subId: '' })
                }
                allLabel='All Stations'
                options={s.stations.map((x) => ({
                  value: x.id,
                  label: x.name,
                }))}
              />
            </Field>
            <Field label='Main Location'>
              <SearchSelect
                value={filters.mainId}
                onChange={(v) => setFilter({ mainId: v, subId: '' })}
                allLabel='All Main Locations'
                disabled={!filters.stationId}
                options={s.mainLocations
                  .filter((m) => m.stationId === filters.stationId)
                  .map((m) => ({ value: m.id, label: m.name }))}
              />
            </Field>
            <Field label='Sub Location'>
              <SearchSelect
                value={filters.subId}
                onChange={(v) => setFilter({ subId: v })}
                allLabel='All Sub Locations'
                disabled={!filters.mainId}
                options={s.subLocations
                  .filter((b) => b.mainLocationId === filters.mainId)
                  .map((b) => ({ value: b.id, label: b.name }))}
              />
            </Field>
            <Field label='Vendor'>
              <SearchSelect
                value={filters.vendorId}
                onChange={(v) => setFilter({ vendorId: v })}
                allLabel='All Vendors'
                options={s.vendors.map((v) => ({ value: v.id, label: v.name }))}
              />
            </Field>
            <Field label='Status'>
              <SearchSelect
                value={filters.stateId}
                onChange={(v) => setFilter({ stateId: v })}
                allLabel='All Statuses'
                options={typeStates.map((x) => ({
                  value: x.id,
                  label: x.code,
                  hint: x.name,
                }))}
              />
            </Field>
          </div>
          <div className='flex justify-end gap-2'>
            <Button
              variant='outline'
              size='sm'
              onClick={() => {
                setSearch('')
                setFilters(emptyFilters)
                setPage(1)
              }}
            >
              <FilterX /> Clear Filters
            </Button>
            <Button
              size='sm'
              variant='outline'
              onClick={exportCsv}
              disabled={!rows.length}
            >
              <FileSpreadsheet /> Export Excel
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card ref={resultRef} className='scroll-mt-20 gap-3 py-4'>
        <CardHeader className='flex items-center justify-between px-4'>
          <CardTitle className='text-base'>
            {type === 'ROT'
              ? 'Inventory Recordset'
              : `${typeInfo.name} Recordset`}
          </CardTitle>
          <span className='text-sm text-muted-foreground'>
            Total: {rows.length} parts
          </span>
        </CardHeader>
        <CardContent className='flex flex-col gap-3 px-4'>
          {loading ? (
            <TableSkeleton rows={10} withToolbar={false} />
          ) : (
            <>
              <div className='rounded-md border'>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className='w-px text-center'>Action</TableHead>
                      <TableHead className='w-12'>No.</TableHead>
                      <TableHead>Part Number</TableHead>
                      <TableHead>Part Description</TableHead>
                      {type !== 'CON' && <TableHead>Serial Number</TableHead>}
                      <TableHead>Status</TableHead>
                      <TableHead>PO / RO Ref</TableHead>
                      {type === 'CON' && (
                        <TableHead className='text-end'>Qty</TableHead>
                      )}
                      {type === 'TLS' && <TableHead>Type</TableHead>}
                      <TableHead>Station</TableHead>
                      <TableHead>Main Location</TableHead>
                      <TableHead>Sub Location</TableHead>
                      {type === 'ROT' && <TableHead>Live AC Reg</TableHead>}
                      {type === 'CON' && (
                        <>
                          <TableHead>Used To Aircraft</TableHead>
                          <TableHead>Used Date</TableHead>
                          <TableHead>Used By</TableHead>
                          <TableHead>Expiry Date</TableHead>
                        </>
                      )}
                      {type === 'TLS' && (
                        <>
                          <TableHead>Next Calibration Due</TableHead>
                          <TableHead>
                            <button
                              type='button'
                              className='flex items-center gap-1'
                              onClick={() => setSortAsc(!sortAsc)}
                            >
                              Update Date <ArrowUpDown className='size-3.5' />
                            </button>
                          </TableHead>
                        </>
                      )}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pageRows.length === 0 && (
                      <TableRow>
                        <TableCell
                          colSpan={colCount}
                          className='h-24 text-center text-muted-foreground'
                        >
                          No {typeInfo.name.toLowerCase()} found matching
                          filters.
                        </TableCell>
                      </TableRow>
                    )}
                    {pageRows.map((p, i) => {
                      const master = lookup.master.get(p.partNbr)
                      const altOf = lookup.altOf.get(p.partNbr)
                      const total =
                        svcTotals.get(`${p.partNbr}|${p.stationId}`) ?? 0
                      const low =
                        type === 'CON' &&
                        (master?.minQty ?? 0) > 0 &&
                        total <= (master?.minQty ?? 0)
                      const exp = p.expiryDate
                        ? dateTone(new Date(p.expiryDate))
                        : null
                      const cal = nextCalibration(p)
                      const calTone = dateTone(cal)
                      return (
                        <TableRow key={p.id} data-testid='inventory-row'>
                          <TableCell className='w-px border-e'>
                            {actions(p)}
                          </TableCell>
                          <TableCell>
                            {(page - 1) * PAGE_SIZE + i + 1}
                          </TableCell>
                          <TableCell className='font-semibold whitespace-nowrap'>
                            {p.partNbr}
                            {altOf && (
                              <Badge
                                variant='outline'
                                className='ms-2 gap-1 font-normal'
                                title={`Alternate of Main PN: ${altOf}`}
                              >
                                <GitBranch className='size-3' />
                                Alt of {altOf}
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className='max-w-56 whitespace-normal'>
                            {master?.name ?? '-'}
                          </TableCell>
                          {type !== 'CON' && (
                            <TableCell>{p.serialNbr}</TableCell>
                          )}
                          <TableCell>{statusCell(p)}</TableCell>
                          <TableCell>{p.poNbr || '-'}</TableCell>
                          {type === 'CON' && (
                            <TableCell className='text-end'>
                              {low ? (
                                <ToneBadge
                                  tone='warning'
                                  title={`Low Stock Alert! Total remaining in station is ${total} (Min Reminder Threshold: ${master?.minQty})`}
                                >
                                  <TriangleAlert className='size-3' />
                                  {p.qty}
                                </ToneBadge>
                              ) : (
                                p.qty
                              )}
                            </TableCell>
                          )}
                          {type === 'TLS' && <TableCell>Tool</TableCell>}
                          {locCells(p)}
                          {type === 'ROT' && (
                            <TableCell>{p.liveAcReg || '-'}</TableCell>
                          )}
                          {type === 'CON' && (
                            <>
                              <TableCell>{p.usedToAircraft || '-'}</TableCell>
                              <TableCell className='whitespace-nowrap'>
                                {fmtDate(p.usedDate)}
                              </TableCell>
                              <TableCell>{p.usedBy || '-'}</TableCell>
                              <TableCell className='whitespace-nowrap'>
                                {exp && exp !== 'muted' ? (
                                  <ToneBadge
                                    tone={exp}
                                    title={
                                      exp === 'danger'
                                        ? 'Expired'
                                        : 'Expiring within 30 days'
                                    }
                                  >
                                    {fmtDate(p.expiryDate)}
                                  </ToneBadge>
                                ) : (
                                  fmtDate(p.expiryDate)
                                )}
                              </TableCell>
                            </>
                          )}
                          {type === 'TLS' && (
                            <>
                              <TableCell className='whitespace-nowrap'>
                                {cal ? (
                                  <ToneBadge
                                    tone={calTone ?? 'muted'}
                                    title={
                                      calTone === 'danger'
                                        ? 'Calibration overdue'
                                        : undefined
                                    }
                                  >
                                    {format(cal, 'dd MMM yyyy')}
                                  </ToneBadge>
                                ) : (
                                  '-'
                                )}
                              </TableCell>
                              <TableCell className='whitespace-nowrap'>
                                {fmtDate(p.updatedAt.slice(0, 10))}
                              </TableCell>
                            </>
                          )}
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>
              <Pager
                page={page}
                pageSize={PAGE_SIZE}
                total={rows.length}
                onPage={setPage}
                unit='parts'
              />
            </>
          )}
        </CardContent>
      </Card>

      {dialog?.kind === 'form' && (
        <PartFormDialog
          type={type}
          part={dialog.part}
          readOnly={dialog.readOnly}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === 'history' && (
        <HistoryDialog part={dialog.part} onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === 'relocate' && (
        <RelocateDialog part={dialog.part} onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === 'accept' && (
        <AcceptRelocateDialog
          part={dialog.part}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === 'reject' && (
        <RejectRelocateDialog
          part={dialog.part}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === 'remove' && (
        <RemovalDialog part={dialog.part} onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === 'install' && (
        <InstallDialog part={dialog.part} onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === 'uninstall' && (
        <UninstallDialog part={dialog.part} onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === 'alternate' && (
        <AlternateDialog type={type} onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === 'inout' && (
        <ConsInOutDialog onClose={() => setDialog(null)} />
      )}
    </div>
  )
}
