import { useMemo, useState } from 'react'
import { Pencil, Plus, Save, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { useSimulatedLoading } from '@/hooks/use-simulated-loading'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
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
import { NoAccess, SearchSelect, StatusBadge } from '../components/ui'
import { newId } from '../data/mock'
import { useTechnicsAccess, useTechnicsStore } from '../data/store'
import {
  type EquipmentState,
  type SubState,
  type TypeCode,
  typeCodes,
} from '../data/types'

type StateForm = {
  id: string
  name: string
  code: string
  types: TypeCode[]
  remarks: string
}
type SubForm = {
  id: string
  stateId: string
  name: string
  code: string
  types: TypeCode[]
}

function TypeBadges({ types }: { types: TypeCode[] }) {
  return (
    <div className='flex flex-wrap gap-1'>
      {types.map((t) => (
        <Badge key={t} variant='secondary'>
          {t}
        </Badge>
      ))}
    </div>
  )
}

function TypeChecks({
  value,
  onChange,
}: {
  value: TypeCode[]
  onChange: (v: TypeCode[]) => void
}) {
  return (
    <div className='flex flex-wrap gap-4'>
      {typeCodes.map((t) => (
        <label key={t.code} className='flex items-center gap-2 text-sm'>
          <Checkbox
            checked={value.includes(t.code)}
            onCheckedChange={(c) =>
              onChange(
                c === true
                  ? [...value, t.code]
                  : value.filter((x) => x !== t.code)
              )
            }
          />
          {t.name.replace(' & Assets', '')}
        </label>
      ))}
    </div>
  )
}

export function Statuses() {
  const loading = useSimulatedLoading('technics-statuses')
  const { can } = useTechnicsAccess()
  const states = useTechnicsStore((s) => s.states)
  const subStates = useTechnicsStore((s) => s.subStates)
  const parts = useTechnicsStore((s) => s.parts)
  const update = useTechnicsStore((s) => s.update)

  const [stateSearch, setStateSearch] = useState('')
  const [subSearch, setSubSearch] = useState('')
  const dState = useDebouncedValue(stateSearch).toLowerCase()
  const dSub = useDebouncedValue(subSearch).toLowerCase()
  const [stateForm, setStateForm] = useState<StateForm | null>(null)
  const [stateErrors, setStateErrors] = useState<Errors>({})
  const [subForm, setSubForm] = useState<SubForm | null>(null)
  const [subErrors, setSubErrors] = useState<Errors>({})
  const [deleting, setDeleting] = useState<
    | { kind: 'state'; row: EquipmentState }
    | { kind: 'sub'; row: SubState }
    | null
  >(null)

  const stateName = (id: string) => states.find((s) => s.id === id)?.name ?? '-'

  const stateRows = useMemo(
    () =>
      states.filter((s) =>
        `${s.name} ${s.code} ${s.types.join(' ')} ${s.remarks}`
          .toLowerCase()
          .includes(dState)
      ),
    [states, dState]
  )
  const subRows = useMemo(() => {
    const parent = new Map(states.map((s) => [s.id, s.name]))
    return subStates.filter((s) =>
      `${s.name} ${s.code} ${parent.get(s.stateId) ?? ''} ${s.types.join(' ')}`
        .toLowerCase()
        .includes(dSub)
    )
  }, [subStates, states, dSub])

  if (!can('TECHNICS.STATUS_CONDITION.VIEW'))
    return (
      <Page title='Status & Condition'>
        <NoAccess feature='Status & Condition' />
      </Page>
    )
  const canSave = can('TECHNICS.STATUS_CONDITION.SAVE')
  const canDelete = can('TECHNICS.STATUS_CONDITION.DELETE')

  const saveState = () => {
    if (!stateForm) return
    const f = {
      ...stateForm,
      name: stateForm.name.trim(),
      code: stateForm.code.trim().toUpperCase(),
    }
    const e: Errors = {}
    if (!f.name) e.name = 'Status name is required.'
    else if (
      states.some(
        (s) => s.id !== f.id && s.name.toLowerCase() === f.name.toLowerCase()
      )
    )
      e.name = 'Status name already exists.'
    if (!f.code) e.code = 'Status code is required.'
    if (!f.types.length) e.types = 'Select at least one category.'
    setStateErrors(e)
    if (Object.keys(e).length) return
    update((s) => ({
      states: f.id
        ? s.states.map((x) => (x.id === f.id ? { ...x, ...f } : x))
        : [...s.states, { ...f, id: newId('ST') }],
    }))
    toast.success(`Status ${f.code} saved`)
    setStateForm(null)
  }

  const saveSub = () => {
    if (!subForm) return
    const f = {
      ...subForm,
      name: subForm.name.trim(),
      code: subForm.code.trim().toUpperCase(),
    }
    const e: Errors = {}
    if (!f.stateId) e.stateId = 'Parent status is required.'
    if (!f.name) e.name = 'Condition name is required.'
    else if (
      subStates.some(
        (s) =>
          s.id !== f.id &&
          s.stateId === f.stateId &&
          s.name.toLowerCase() === f.name.toLowerCase()
      )
    )
      e.name = 'Condition already exists for selected status.'
    if (!f.code) e.code = 'Condition code is required.'
    if (!f.types.length) e.types = 'Select at least one category.'
    setSubErrors(e)
    if (Object.keys(e).length) return
    update((s) => ({
      subStates: f.id
        ? s.subStates.map((x) => (x.id === f.id ? { ...x, ...f } : x))
        : [...s.subStates, { ...f, id: newId('SS') }],
    }))
    toast.success(`Condition ${f.code} saved`)
    setSubForm(null)
  }

  const confirmDelete = () => {
    if (!deleting) return
    if (deleting.kind === 'state') {
      const id = deleting.row.id
      if (subStates.some((s) => s.stateId === id))
        toast.error('Status cannot be deleted because it still has conditions.')
      else if (parts.some((p) => p.stateId === id))
        toast.error(
          'Status cannot be deleted because it is already used by parts.'
        )
      else {
        update((s) => ({ states: s.states.filter((x) => x.id !== id) }))
        toast.success(`Status ${deleting.row.code} deleted`)
      }
    } else {
      const id = deleting.row.id
      if (parts.some((p) => p.subStateId === id))
        toast.error(
          'Condition cannot be deleted because it is already used by parts.'
        )
      else {
        update((s) => ({ subStates: s.subStates.filter((x) => x.id !== id) }))
        toast.success(`Condition ${deleting.row.code} deleted`)
      }
    }
    setDeleting(null)
  }

  const rowActions = (
    onEdit: () => void,
    onDelete: () => void,
    label: string
  ) => (
    <div className='flex gap-1'>
      {canSave && (
        <Button
          size='icon'
          variant='ghost'
          className='size-7 text-orange-500'
          aria-label={`Edit ${label}`}
          onClick={onEdit}
        >
          <Pencil />
        </Button>
      )}
      {canDelete && (
        <Button
          size='icon'
          variant='ghost'
          className='size-7 text-destructive'
          aria-label={`Delete ${label}`}
          onClick={onDelete}
        >
          <Trash2 />
        </Button>
      )}
    </div>
  )

  return (
    <Page
      title='Status & Condition'
      description='Inventory statuses and their conditions, scoped per part category.'
    >
      {loading ? (
        <TableSkeleton rows={8} />
      ) : (
        <div className='grid gap-4 xl:grid-cols-2'>
          <Card className='gap-3 py-4'>
            <CardHeader className='flex flex-wrap items-center justify-between gap-2 px-4'>
              <CardTitle className='text-base'>Statuses</CardTitle>
              {canSave && (
                <Button
                  variant='success'
                  size='sm'
                  onClick={() => {
                    setStateErrors({})
                    setStateForm({
                      id: '',
                      name: '',
                      code: '',
                      types: [],
                      remarks: '',
                    })
                  }}
                >
                  <Plus /> Add Status
                </Button>
              )}
            </CardHeader>
            <CardContent className='flex flex-col gap-3 px-4'>
              <Input
                placeholder='Search status, code, or type...'
                value={stateSearch}
                onChange={(e) => setStateSearch(e.target.value)}
              />
              <div className='rounded-md border'>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className='w-px text-center'>Action</TableHead>
                      <TableHead className='w-12'>No.</TableHead>

                      <TableHead>Status</TableHead>
                      <TableHead>Code</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Remarks</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {stateRows.length === 0 && (
                      <TableRow>
                        <TableCell
                          colSpan={6}
                          className='h-20 text-center text-muted-foreground'
                        >
                          No statuses found.
                        </TableCell>
                      </TableRow>
                    )}
                    {stateRows.map((s, i) => (
                      <TableRow key={s.id}>
                        <TableCell className='w-px border-e'>
                          <div className={rowActionsGrid}>
                            {rowActions(
                              () => {
                                setStateErrors({})
                                setStateForm({ ...s })
                              },
                              () => setDeleting({ kind: 'state', row: s }),
                              s.name
                            )}
                          </div>
                        </TableCell>
                        <TableCell>{i + 1}</TableCell>

                        <TableCell className='font-medium'>{s.name}</TableCell>
                        <TableCell>
                          <StatusBadge code={s.code} name={s.name} />
                        </TableCell>
                        <TableCell>
                          <TypeBadges types={s.types} />
                        </TableCell>
                        <TableCell
                          className='max-w-48 truncate text-muted-foreground'
                          title={s.remarks}
                        >
                          {s.remarks || '-'}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>

          <Card className='gap-3 py-4'>
            <CardHeader className='flex flex-wrap items-center justify-between gap-2 px-4'>
              <CardTitle className='text-base'>Conditions</CardTitle>
              {canSave && (
                <Button
                  variant='success'
                  size='sm'
                  onClick={() => {
                    setSubErrors({})
                    setSubForm({
                      id: '',
                      stateId: '',
                      name: '',
                      code: '',
                      types: [],
                    })
                  }}
                >
                  <Plus /> Add Condition
                </Button>
              )}
            </CardHeader>
            <CardContent className='flex flex-col gap-3 px-4'>
              <Input
                placeholder='Search condition, code, parent status, or category...'
                value={subSearch}
                onChange={(e) => setSubSearch(e.target.value)}
              />
              <div className='rounded-md border'>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className='w-px text-center'>Action</TableHead>
                      <TableHead className='w-12'>No.</TableHead>

                      <TableHead>Condition</TableHead>
                      <TableHead>Code</TableHead>
                      <TableHead>Parent Status</TableHead>
                      <TableHead>Type</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {subRows.length === 0 && (
                      <TableRow>
                        <TableCell
                          colSpan={6}
                          className='h-20 text-center text-muted-foreground'
                        >
                          No conditions found.
                        </TableCell>
                      </TableRow>
                    )}
                    {subRows.map((s, i) => (
                      <TableRow key={s.id}>
                        <TableCell className='w-px border-e'>
                          <div className={rowActionsGrid}>
                            {rowActions(
                              () => {
                                setSubErrors({})
                                setSubForm({ ...s })
                              },
                              () => setDeleting({ kind: 'sub', row: s }),
                              s.name
                            )}
                          </div>
                        </TableCell>
                        <TableCell>{i + 1}</TableCell>

                        <TableCell className='font-medium'>{s.name}</TableCell>
                        <TableCell>
                          <Badge variant='outline'>{s.code}</Badge>
                        </TableCell>
                        <TableCell>{stateName(s.stateId)}</TableCell>
                        <TableCell>
                          <TypeBadges types={s.types} />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <Dialog
        open={stateForm !== null}
        onOpenChange={(o) => !o && setStateForm(null)}
      >
        <DialogContent className='sm:max-w-md'>
          <DialogHeader>
            <DialogTitle>
              {stateForm?.id ? 'Edit Status' : 'Add Status'}
            </DialogTitle>
          </DialogHeader>
          {stateForm && (
            <div className='grid gap-3'>
              <Field
                label='Status Name'
                required
                htmlFor='st-name'
                error={stateErrors.name}
              >
                <Input
                  id='st-name'
                  placeholder='e.g. Serviceable, Installed, Repair'
                  value={stateForm.name}
                  onChange={(e) =>
                    setStateForm({ ...stateForm, name: e.target.value })
                  }
                />
              </Field>
              <Field
                label='Code'
                required
                htmlFor='st-code'
                error={stateErrors.code}
              >
                <Input
                  id='st-code'
                  maxLength={10}
                  placeholder='e.g. SVC, INS, RPR'
                  value={stateForm.code}
                  onChange={(e) =>
                    setStateForm({
                      ...stateForm,
                      code: e.target.value.toUpperCase(),
                    })
                  }
                />
              </Field>
              <Field label='Category' required error={stateErrors.types}>
                <TypeChecks
                  value={stateForm.types}
                  onChange={(types) => setStateForm({ ...stateForm, types })}
                />
              </Field>
              <Field label='Remarks' htmlFor='st-remarks'>
                <Input
                  id='st-remarks'
                  placeholder='Optional notes'
                  value={stateForm.remarks}
                  onChange={(e) =>
                    setStateForm({ ...stateForm, remarks: e.target.value })
                  }
                />
              </Field>
            </div>
          )}
          <DialogFooter>
            <Button variant='outline' onClick={() => setStateForm(null)}>
              Cancel
            </Button>
            <Button variant='success' onClick={saveState}>
              <Save /> Save Status
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={subForm !== null}
        onOpenChange={(o) => !o && setSubForm(null)}
      >
        <DialogContent className='sm:max-w-md'>
          <DialogHeader>
            <DialogTitle>
              {subForm?.id ? 'Edit Condition' : 'Add Condition'}
            </DialogTitle>
          </DialogHeader>
          {subForm && (
            <div className='grid gap-3'>
              <Field
                label='Parent Status'
                required
                htmlFor='ss-parent'
                error={subErrors.stateId}
              >
                <SearchSelect
                  id='ss-parent'
                  value={subForm.stateId}
                  onChange={(stateId) => setSubForm({ ...subForm, stateId })}
                  placeholder='-- Select Status --'
                  options={states.map((s) => ({
                    value: s.id,
                    label: `${s.code} - ${s.name}`,
                  }))}
                />
              </Field>
              <Field
                label='Condition Name'
                required
                htmlFor='ss-name'
                error={subErrors.name}
              >
                <Input
                  id='ss-name'
                  placeholder='e.g. Scrapped, In Fly Away Kit'
                  value={subForm.name}
                  onChange={(e) =>
                    setSubForm({ ...subForm, name: e.target.value })
                  }
                />
              </Field>
              <Field
                label='Code'
                required
                htmlFor='ss-code'
                error={subErrors.code}
              >
                <Input
                  id='ss-code'
                  maxLength={10}
                  placeholder='e.g. SCR, FAK'
                  value={subForm.code}
                  onChange={(e) =>
                    setSubForm({
                      ...subForm,
                      code: e.target.value.toUpperCase(),
                    })
                  }
                />
              </Field>
              <Field label='Category' required error={subErrors.types}>
                <TypeChecks
                  value={subForm.types}
                  onChange={(types) => setSubForm({ ...subForm, types })}
                />
              </Field>
            </div>
          )}
          <DialogFooter>
            <Button variant='outline' onClick={() => setSubForm(null)}>
              Cancel
            </Button>
            <Button variant='success' onClick={saveSub}>
              <Save /> Save Condition
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={
          deleting?.kind === 'state' ? 'Delete status' : 'Delete condition'
        }
        desc={`Delete ${deleting?.row.code} - ${deleting?.row.name}?`}
        destructive
        confirmText='Delete'
        handleConfirm={confirmDelete}
      />
    </Page>
  )
}
