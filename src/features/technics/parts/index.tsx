import { useMemo, useState } from 'react'
import { format, parseISO } from 'date-fns'
import { GitBranch, Pencil, Plus, Save, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { useSimulatedLoading } from '@/hooks/use-simulated-loading'
import { Badge } from '@/components/ui/badge'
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { rowActionsGrid } from '@/components/row-actions'
import {
  CommercialPage as Page,
  TableSkeleton,
} from '@/features/commercial/components/commercial-page'
import { Field } from '../components/field'
import { type Errors, useDebouncedValue } from '../components/lib'
import { MultiPicker, NoAccess, Pager, SearchSelect } from '../components/ui'
import { aircraftRegs } from '../data/mock'
import { useTechnicsAccess, useTechnicsStore } from '../data/store'
import { type MasterPart, type TypeCode, typeCodes } from '../data/types'

const PAGE_SIZE = 20
const ALL = 'ALL'

type Form = Pick<
  MasterPart,
  'partNbr' | 'name' | 'minQty' | 'remarks' | 'type' | 'aircraft'
> & {
  isEdit: boolean
}

export function MasterParts() {
  const loading = useSimulatedLoading('technics-master-parts')
  const { can } = useTechnicsAccess()
  const masterParts = useTechnicsStore((s) => s.masterParts)
  const alternates = useTechnicsStore((s) => s.alternates)
  const parts = useTechnicsStore((s) => s.parts)
  const update = useTechnicsStore((s) => s.update)

  const [search, setSearch] = useState('')
  const [type, setType] = useState<string>(ALL)
  const [aircraft, setAircraft] = useState('')
  const [page, setPage] = useState(1)
  const [form, setForm] = useState<Form | null>(null)
  const [errors, setErrors] = useState<Errors>({})
  const [deleting, setDeleting] = useState<MasterPart | null>(null)
  const dSearch = useDebouncedValue(search).toLowerCase()

  const rows = useMemo(() => {
    const tokens = dSearch.split(/[\s,]+/).filter(Boolean)
    return masterParts
      .filter((m) => m.status === 'ACTIVE')
      .filter((m) => type === ALL || m.type === type)
      .filter((m) => !aircraft || m.aircraft.includes(aircraft))
      .filter((m) => {
        const text =
          `${m.partNbr} ${m.name} ${m.aircraft.join(' ')} ${m.type} ${m.remarks}`.toLowerCase()
        return tokens.every((t) => text.includes(t))
      })
      .sort(
        (a, b) =>
          b.createdAt.localeCompare(a.createdAt) ||
          a.partNbr.localeCompare(b.partNbr)
      )
  }, [masterParts, type, aircraft, dSearch])

  if (!can('TECHNICS.MASTER_PARTS.VIEW'))
    return (
      <Page title='Master Parts List'>
        <NoAccess feature='Master Parts List' />
      </Page>
    )
  const canSave = can('TECHNICS.MASTER_PARTS.SAVE')
  const pageRows = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const altOf = (pn: string) =>
    alternates.find((a) => a.altPartNbr === pn)?.mainPartNbr

  const save = () => {
    if (!form) return
    const partNbr = form.partNbr.trim().toUpperCase()
    const e: Errors = {}
    if (!partNbr) e.partNbr = 'Part Number is required.'
    else if (
      !form.isEdit &&
      masterParts.some((m) => m.partNbr === partNbr && m.status === 'ACTIVE')
    )
      e.partNbr = 'Part Number already exists in the catalog.'
    if (!form.name.trim()) e.name = 'Part Description is required.'
    if (!Number.isInteger(form.minQty) || form.minQty < 0)
      e.minQty = 'Min Qty must be greater than or equal to 0.'
    setErrors(e)
    if (Object.keys(e).length) return
    const existing = masterParts.find((m) => m.partNbr === partNbr)
    const saved: MasterPart = {
      ataCode: existing?.ataCode ?? '',
      createdAt: existing?.createdAt ?? format(new Date(), 'yyyy-MM-dd'),
      partNbr,
      name: form.name.trim().toUpperCase(),
      minQty: form.minQty,
      remarks: form.remarks.trim(),
      type: form.type,
      aircraft: form.aircraft,
      // saving an inactive Part Number again restores it (legacy SaveMasterPart)
      status: 'ACTIVE',
    }
    update((s) => ({
      masterParts: existing
        ? s.masterParts.map((m) => (m.partNbr === partNbr ? saved : m))
        : [...s.masterParts, saved],
    }))
    toast.success(
      existing && existing.status === 'INACTIVE'
        ? `${partNbr} restored to the catalog`
        : `${partNbr} saved`
    )
    setForm(null)
  }

  return (
    <Page
      title='Master Parts List'
      description='Catalog definitions used by Inventory: part type, minimum stock and aircraft applicability.'
      actions={
        canSave && (
          <Button
            variant='success'
            onClick={() => {
              setErrors({})
              setForm({
                partNbr: '',
                name: '',
                minQty: 0,
                remarks: '',
                type: 'ROT',
                aircraft: [],
                isEdit: false,
              })
            }}
          >
            <Plus /> Add Part
          </Button>
        )
      }
    >
      <Card className='gap-3 py-4'>
        <CardHeader className='px-4'>
          <CardTitle className='text-base'>
            Advanced Search &amp; Filter
          </CardTitle>
        </CardHeader>
        <CardContent className='grid gap-3 px-4 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto] md:items-end'>
          <Field label='Part Search' htmlFor='mp-search'>
            <Input
              id='mp-search'
              placeholder='Search part number, description, aircraft, or type...'
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
            />
          </Field>
          <Field label='Part Type'>
            <Select
              value={type}
              onValueChange={(v) => {
                setType(v)
                setPage(1)
              }}
            >
              <SelectTrigger className='w-full'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All Type Codes</SelectItem>
                {typeCodes.map((t) => (
                  <SelectItem key={t.code} value={t.code}>
                    {t.name} ({t.code})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label='Aircraft Applicability'>
            <SearchSelect
              value={aircraft}
              onChange={(v) => {
                setAircraft(v)
                setPage(1)
              }}
              allLabel='All Aircraft'
              options={aircraftRegs.map((r) => ({ value: r, label: r }))}
            />
          </Field>
          <Button
            variant='outline'
            onClick={() => {
              setSearch('')
              setType(ALL)
              setAircraft('')
              setPage(1)
            }}
          >
            Clear
          </Button>
        </CardContent>
      </Card>

      <Card className='gap-3 py-4'>
        <CardHeader className='flex items-center justify-between px-4'>
          <CardTitle className='text-base'>Catalog Recordset</CardTitle>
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
                      <TableHead className='text-end'>Min Qty</TableHead>
                      <TableHead>Remarks</TableHead>
                      <TableHead>Aircraft Applicability</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Created At</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pageRows.length === 0 && (
                      <TableRow>
                        <TableCell
                          colSpan={9}
                          className='h-24 text-center text-muted-foreground'
                        >
                          No catalog parts found.
                        </TableCell>
                      </TableRow>
                    )}
                    {pageRows.map((m, i) => (
                      <TableRow key={m.partNbr} data-testid='master-row'>
                        <TableCell className='w-px border-e'>
                          <div className={rowActionsGrid}>
                            {canSave && (
                              <div className='flex gap-1'>
                                <Button
                                  size='icon'
                                  variant='ghost'
                                  className='size-7 text-orange-500'
                                  aria-label={`Edit ${m.partNbr}`}
                                  onClick={() => {
                                    setErrors({})
                                    setForm({ ...m, isEdit: true })
                                  }}
                                >
                                  <Pencil />
                                </Button>
                                <Button
                                  size='icon'
                                  variant='ghost'
                                  className='size-7 text-destructive'
                                  aria-label={`Delete ${m.partNbr}`}
                                  onClick={() => setDeleting(m)}
                                >
                                  <Trash2 />
                                </Button>
                              </div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>{(page - 1) * PAGE_SIZE + i + 1}</TableCell>

                        <TableCell className='font-semibold whitespace-nowrap'>
                          {m.partNbr}
                          {altOf(m.partNbr) && (
                            <Badge
                              variant='outline'
                              className='ms-2 gap-1 font-normal'
                              title={`Alternate of ${altOf(m.partNbr)}`}
                            >
                              <GitBranch className='size-3' />
                              Alt of {altOf(m.partNbr)}
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className='max-w-64 whitespace-normal'>
                          {m.name}
                        </TableCell>
                        <TableCell className='text-end'>{m.minQty}</TableCell>
                        <TableCell
                          className='max-w-48 truncate text-muted-foreground'
                          title={m.remarks}
                        >
                          {m.remarks || '-'}
                        </TableCell>
                        <TableCell className='max-w-72 whitespace-normal'>
                          <div className='flex flex-wrap gap-1'>
                            {m.aircraft.length === aircraftRegs.length ? (
                              <Badge variant='secondary'>All aircraft</Badge>
                            ) : m.aircraft.length ? (
                              m.aircraft.map((a) => (
                                <Badge key={a} variant='secondary'>
                                  {a}
                                </Badge>
                              ))
                            ) : (
                              <span className='text-muted-foreground'>
                                Not specified
                              </span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant='outline'>{m.type}</Badge>
                        </TableCell>
                        <TableCell className='whitespace-nowrap'>
                          {format(parseISO(m.createdAt), 'dd MMM yyyy')}
                        </TableCell>
                      </TableRow>
                    ))}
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

      <Dialog open={form !== null} onOpenChange={(o) => !o && setForm(null)}>
        <DialogContent className='sm:max-w-xl'>
          <DialogHeader>
            <DialogTitle>
              {form?.isEdit
                ? 'Edit Catalog Definition'
                : 'Add Catalog Definition'}
            </DialogTitle>
            <DialogDescription>
              Part Number and Description are maintained here and used by every
              inventory record.
            </DialogDescription>
          </DialogHeader>
          {form && (
            <div className='grid gap-3 sm:grid-cols-2'>
              <Field
                label='Part Number'
                required
                htmlFor='mp-pn'
                error={errors.partNbr}
              >
                <Input
                  id='mp-pn'
                  placeholder='e.g. 140N2138-1'
                  disabled={form.isEdit}
                  value={form.partNbr}
                  onChange={(e) =>
                    setForm({ ...form, partNbr: e.target.value.toUpperCase() })
                  }
                />
              </Field>
              <Field label='Part Type' required>
                <Select
                  value={form.type}
                  onValueChange={(v) =>
                    setForm({ ...form, type: v as TypeCode })
                  }
                >
                  <SelectTrigger className='w-full'>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {typeCodes.map((t) => (
                      <SelectItem key={t.code} value={t.code}>
                        {t.short} ({t.code})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field
                label='Part Description'
                required
                htmlFor='mp-name'
                error={errors.name}
                className='sm:col-span-2'
              >
                <Input
                  id='mp-name'
                  placeholder='e.g. RADOME, FLAP ACTUATOR'
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </Field>
              <Field
                label='Min Qty'
                required
                htmlFor='mp-min'
                error={errors.minQty}
                hint='Low stock alert threshold per station.'
              >
                <Input
                  id='mp-min'
                  type='number'
                  min={0}
                  step={1}
                  placeholder='e.g. 5'
                  value={Number.isNaN(form.minQty) ? '' : form.minQty}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      minQty:
                        e.target.value === '' ? NaN : Number(e.target.value),
                    })
                  }
                />
              </Field>
              <Field label='Remarks' htmlFor='mp-remarks'>
                <Input
                  id='mp-remarks'
                  placeholder='e.g. Add notes...'
                  value={form.remarks}
                  onChange={(e) =>
                    setForm({ ...form, remarks: e.target.value })
                  }
                />
              </Field>
              <Field label='Aircraft Applicability' className='sm:col-span-2'>
                <MultiPicker
                  values={form.aircraft}
                  onChange={(aircraft) => setForm({ ...form, aircraft })}
                  options={aircraftRegs.map((r) => ({ value: r, label: r }))}
                  placeholder='-- Search & Select Aircraft Applicability --'
                  emptyText='No aircraft applicability selected.'
                  bulk
                />
              </Field>
            </div>
          )}
          <DialogFooter>
            <Button variant='outline' onClick={() => setForm(null)}>
              Cancel
            </Button>
            <Button variant='success' onClick={save}>
              <Save /> Save Definition
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title='Delete part definition'
        desc={`Delete ${deleting?.partNbr} (${deleting?.name}) from the catalog?`}
        destructive
        confirmText='Delete'
        handleConfirm={() => {
          if (!deleting) return
          const active = parts.filter(
            (p) => p.partNbr === deleting.partNbr && !p.unused
          ).length
          if (active > 0) {
            toast.error(
              `Part Number ${deleting.partNbr} still has ${active} active inventory record(s). Scrap or remove the stock before deleting this definition.`
            )
          } else {
            update((s) => ({
              masterParts: s.masterParts.map((m) =>
                m.partNbr === deleting.partNbr
                  ? { ...m, status: 'INACTIVE' }
                  : m
              ),
            }))
            toast.success(`${deleting.partNbr} deleted`)
          }
          setDeleting(null)
        }}
      />
    </Page>
  )
}
