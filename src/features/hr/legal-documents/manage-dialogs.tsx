import { useState } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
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
import { departments } from '@/features/commercial/data/constants'
import { FormRow, StatusBadge } from '../components/shared'
import { nextId } from '../data/mock'
import { type LegalRule } from '../data/schema'
import { useHrStore } from '../data/store'
import { isEmail } from '../form'

function ActiveSelect({
  id,
  value,
  onChange,
}: {
  id: string
  value: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <Select value={String(value)} onValueChange={(x) => onChange(x === 'true')}>
      <SelectTrigger id={id} className='w-full'>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value='true'>Active</SelectItem>
        <SelectItem value='false'>Inactive</SelectItem>
      </SelectContent>
    </Select>
  )
}

const ActiveBadge = ({ active }: { active: boolean }) => (
  <StatusBadge
    bucket={active ? 'A' : 'I'}
    label={active ? 'Active' : 'Inactive'}
  />
)

// ------------------------------------------------------------ types
/** Legal document types: add / edit inline (no delete in the legacy page). */
export function TypesDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
}) {
  const types = useHrStore((s) => s.legalTypes)
  const update = useHrStore((s) => s.update)
  const empty = {
    id: null as string | null,
    code: '',
    name: '',
    isActive: true,
    description: '',
  }
  const [d, setD] = useState(empty)
  const [error, setError] = useState('')

  const save = () => {
    const code = d.code.trim()
    const name = d.name.trim()
    if (!code) return setError('Document code is required.')
    if (!name) return setError('Document type name is required.')
    if (code.length > 50)
      return setError('Document code must be 50 characters or fewer.')
    if (name.length > 200)
      return setError('Document type name must be 200 characters or fewer.')
    if (
      types.some(
        (t) => t.id !== d.id && t.code.toUpperCase() === code.toUpperCase()
      )
    )
      return setError(
        'This document code is already used by another document type. Use a unique code.'
      )
    if (
      types.some(
        (t) => t.id !== d.id && t.name.toUpperCase() === name.toUpperCase()
      )
    )
      return setError('A document type with this name already exists.')
    setError('')
    const row = {
      code,
      name,
      description: d.description.trim(),
      isActive: d.isActive,
    }
    update((s) => ({
      legalTypes: d.id
        ? s.legalTypes.map((t) => (t.id === d.id ? { ...t, ...row } : t))
        : [
            ...s.legalTypes,
            {
              ...row,
              id: nextId('legal-type'),
              isRequired: false,
              validityMonths: null,
            },
          ],
    }))
    toast.success(d.id ? 'Document type updated.' : 'Document type added.')
    setD(empty)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-3xl'>
        <DialogHeader>
          <DialogTitle>Document Types</DialogTitle>
        </DialogHeader>
        <div className='grid items-end gap-3 sm:grid-cols-[8rem_1fr_8rem]'>
          <FormRow label='Code' htmlFor='lt-code' required>
            <Input
              id='lt-code'
              value={d.code}
              maxLength={50}
              onChange={(e) => setD({ ...d, code: e.target.value })}
            />
          </FormRow>
          <FormRow label='Name' htmlFor='lt-name' required>
            <Input
              id='lt-name'
              value={d.name}
              maxLength={200}
              onChange={(e) => setD({ ...d, name: e.target.value })}
            />
          </FormRow>
          <FormRow label='Status' htmlFor='lt-act'>
            <ActiveSelect
              id='lt-act'
              value={d.isActive}
              onChange={(isActive) => setD({ ...d, isActive })}
            />
          </FormRow>
          <FormRow
            label='Description'
            htmlFor='lt-desc'
            className='sm:col-span-2'
          >
            <Input
              id='lt-desc'
              value={d.description}
              onChange={(e) => setD({ ...d, description: e.target.value })}
            />
          </FormRow>
          <div className='flex gap-2'>
            <Button variant='warning' type='button' onClick={save}>
              {d.id ? 'Update Type' : 'Add Type'}
            </Button>
            {d.id && (
              <Button
                type='button'
                variant='outline'
                onClick={() => setD(empty)}
              >
                Cancel
              </Button>
            )}
          </div>
        </div>
        {error && <p className='text-xs text-destructive'>{error}</p>}
        <div className='max-h-80 overflow-auto rounded-md border'>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className='w-px text-center'>Action</TableHead>
                <TableHead>Code</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {[...types]
                .sort((a, b) => a.name.localeCompare(b.name))
                .map((t) => (
                  <TableRow key={t.id}>
                    <TableCell className='w-px border-e'>
                      <div className={rowActionsGrid}>
                        <Button
                          className='text-orange-500'
                          size='icon'
                          variant='ghost'
                          aria-label='Edit document type'
                          onClick={() =>
                            setD({
                              id: t.id,
                              code: t.code,
                              name: t.name,
                              isActive: t.isActive,
                              description: t.description,
                            })
                          }
                        >
                          <Pencil />
                        </Button>
                      </div>
                    </TableCell>
                    <TableCell className='font-medium'>{t.code}</TableCell>
                    <TableCell>{t.name}</TableCell>
                    <TableCell className='max-w-56 truncate'>
                      {t.description || '-'}
                    </TableCell>
                    <TableCell>
                      <ActiveBadge active={t.isActive} />
                    </TableCell>
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        </div>
        <DialogFooter>
          <Button variant='outline' onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ------------------------------------------------------------ settlements
export function SettlementsDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
}) {
  const settlements = useHrStore((s) => s.settlements)
  const docs = useHrStore((s) => s.legalDocs)
  const update = useHrStore((s) => s.update)
  const empty = { id: null as string | null, name: '', isActive: true }
  const [d, setD] = useState(empty)
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState<string | null>(null)

  const save = () => {
    const name = d.name.trim()
    if (!name) return setError('Settlement name is required.')
    if (name.length > 200)
      return setError('Settlement name must be 200 characters or fewer.')
    if (
      settlements.some(
        (s) => s.id !== d.id && s.name.toUpperCase() === name.toUpperCase()
      )
    )
      return setError('A settlement with this name already exists.')
    setError('')
    update((s) => ({
      settlements: d.id
        ? s.settlements.map((x) =>
            x.id === d.id ? { ...x, name, isActive: d.isActive } : x
          )
        : [...s.settlements, { id: nextId('stl'), name, isActive: d.isActive }],
    }))
    toast.success(d.id ? 'Settlement updated.' : 'Settlement added.')
    setD(empty)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-xl'>
        <DialogHeader>
          <DialogTitle>Settlements</DialogTitle>
        </DialogHeader>
        <div className='grid items-end gap-3 sm:grid-cols-[1fr_8rem_auto]'>
          <FormRow label='Name' htmlFor='sl-name' required>
            <Input
              id='sl-name'
              value={d.name}
              maxLength={200}
              onChange={(e) => setD({ ...d, name: e.target.value })}
            />
          </FormRow>
          <FormRow label='Status' htmlFor='sl-act'>
            <ActiveSelect
              id='sl-act'
              value={d.isActive}
              onChange={(isActive) => setD({ ...d, isActive })}
            />
          </FormRow>
          <div className='flex gap-2'>
            <Button variant='warning' type='button' onClick={save}>
              {d.id ? 'Update' : 'Add Settlement'}
            </Button>
            {d.id && (
              <Button
                type='button'
                variant='outline'
                onClick={() => setD(empty)}
              >
                Cancel
              </Button>
            )}
          </div>
        </div>
        {error && <p className='text-xs text-destructive'>{error}</p>}
        <div className='max-h-72 overflow-auto rounded-md border'>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className='w-px text-center'>Action</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {[...settlements]
                .sort((a, b) => a.name.localeCompare(b.name))
                .map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className='w-px border-e'>
                      <div className={rowActionsGrid}>
                        <Button
                          className='text-orange-500'
                          size='icon'
                          variant='ghost'
                          aria-label='Edit settlement'
                          onClick={() =>
                            setD({
                              id: s.id,
                              name: s.name,
                              isActive: s.isActive,
                            })
                          }
                        >
                          <Pencil />
                        </Button>
                        <Button
                          size='icon'
                          variant='ghost'
                          className='text-destructive'
                          aria-label='Delete settlement'
                          onClick={() => setDeleting(s.id)}
                        >
                          <Trash2 />
                        </Button>
                      </div>
                    </TableCell>
                    <TableCell>{s.name}</TableCell>
                    <TableCell>
                      <ActiveBadge active={s.isActive} />
                    </TableCell>
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        </div>
        <DialogFooter>
          <Button variant='outline' onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
        <ConfirmDialog
          open={deleting !== null}
          onOpenChange={(o) => !o && setDeleting(null)}
          title='Delete settlement'
          desc='Delete this settlement?'
          destructive
          confirmText='Delete'
          handleConfirm={() => {
            if (!deleting) return
            if (docs.some((x) => x.settlementId === deleting)) {
              toast.error(
                'This settlement is used by existing documents and cannot be deleted. Set it to inactive instead.'
              )
            } else {
              update((s) => ({
                settlements: s.settlements.filter((x) => x.id !== deleting),
              }))
              toast.success('Settlement deleted.')
            }
            setDeleting(null)
          }}
        />
      </DialogContent>
    </Dialog>
  )
}

// ------------------------------------------------------------ settings
/** Recipient bit mask: 1 Legal, 2 Department, 4 Partner. */
const recipientBits = [
  { bit: 1, label: 'Legal' },
  { bit: 2, label: 'Department' },
  { bit: 4, label: 'Partner' },
] as const
const maskText = (mask: number) =>
  recipientBits
    .filter((r) => mask & r.bit)
    .map((r) => r.label)
    .join(', ')
const timingLabel = ['Before expiry', 'After expiry'] as const

/** Per-department notification rules and alert e-mail addresses. */
export function SettingsDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
}) {
  const rules = useHrStore((s) => s.legalRules)
  const contacts = useHrStore((s) => s.alertContacts)
  const update = useHrStore((s) => s.update)
  const [dept, setDept] = useState<number>(departments[0].id)
  const emptyRule = {
    id: null as string | null,
    timing: 0 as 0 | 1,
    days: '30',
    mask: 3,
    isActive: true,
  }
  const [r, setR] = useState(emptyRule)
  const [ruleError, setRuleError] = useState('')
  const [email, setEmail] = useState('')
  const [emailError, setEmailError] = useState('')
  const [deletingRule, setDeletingRule] = useState<LegalRule | null>(null)

  const deptRules = rules
    .filter((x) => x.departmentId === dept)
    .sort((a, b) => a.timing - b.timing || a.daysOffset - b.daysOffset)
  const deptContacts = contacts.filter((c) => c.departmentId === dept)

  const saveRule = () => {
    const days = Number(r.days)
    if (
      r.days.trim() === '' ||
      !Number.isInteger(days) ||
      days < 0 ||
      days > 3650
    )
      return setRuleError('Days offset must be between 0 and 3650.')
    if (r.mask < 1) return setRuleError('Select at least one recipient.')
    if (
      deptRules.some(
        (x) => x.id !== r.id && x.timing === r.timing && x.daysOffset === days
      )
    )
      return setRuleError(
        'A rule with this timing and days offset already exists for this department.'
      )
    setRuleError('')
    const rule: LegalRule = {
      id: r.id ?? nextId('lr'),
      departmentId: dept,
      timing: r.timing,
      daysOffset: days,
      recipientMask: r.mask,
      isActive: r.isActive,
    }
    update((s) => ({
      legalRules: r.id
        ? s.legalRules.map((x) => (x.id === r.id ? rule : x))
        : [...s.legalRules, rule],
    }))
    toast.success(
      r.id ? 'Notification rule updated.' : 'Notification rule added.'
    )
    setR(emptyRule)
  }

  const addContact = () => {
    const address = email.trim()
    if (!isEmail(address)) return setEmailError('Enter a valid e-mail address.')
    if (
      deptContacts.some((c) => c.email.toLowerCase() === address.toLowerCase())
    )
      return setEmailError('This e-mail address is already in the list.')
    setEmailError('')
    update((s) => ({
      alertContacts: [
        ...s.alertContacts,
        { id: nextId('ac'), departmentId: dept, email: address },
      ],
    }))
    setEmail('')
    toast.success('E-mail address added.')
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-3xl'>
        <DialogHeader>
          <DialogTitle>Notification Settings</DialogTitle>
          <DialogDescription>
            Expiry alerts are configured per department.
          </DialogDescription>
        </DialogHeader>
        <FormRow label='Department' htmlFor='ls-dept' className='sm:w-72'>
          <Select
            value={String(dept)}
            onValueChange={(x) => {
              setDept(Number(x))
              setR(emptyRule)
            }}
          >
            <SelectTrigger id='ls-dept' className='w-full'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {departments.map((d) => (
                <SelectItem key={d.id} value={String(d.id)}>
                  {d.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormRow>

        <h4 className='text-sm font-semibold'>Notification Rules</h4>
        <div className='grid items-end gap-3 sm:grid-cols-[1fr_7rem_8rem_auto]'>
          <FormRow label='Timing' htmlFor='ls-timing'>
            <Select
              value={String(r.timing)}
              onValueChange={(x) => setR({ ...r, timing: Number(x) as 0 | 1 })}
            >
              <SelectTrigger id='ls-timing' className='w-full'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {timingLabel.map((l, i) => (
                  <SelectItem key={l} value={String(i)}>
                    {l}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormRow>
          <FormRow label='Days offset' htmlFor='ls-days'>
            <Input
              id='ls-days'
              type='number'
              min={0}
              max={3650}
              value={r.days}
              onChange={(e) => setR({ ...r, days: e.target.value })}
            />
          </FormRow>
          <FormRow label='Status' htmlFor='ls-act'>
            <ActiveSelect
              id='ls-act'
              value={r.isActive}
              onChange={(isActive) => setR({ ...r, isActive })}
            />
          </FormRow>
          <div className='flex gap-2'>
            <Button variant='warning' type='button' onClick={saveRule}>
              {r.id ? 'Update Rule' : 'Add Rule'}
            </Button>
            {r.id && (
              <Button
                type='button'
                variant='outline'
                onClick={() => setR(emptyRule)}
              >
                Cancel
              </Button>
            )}
          </div>
        </div>
        <div className='flex flex-wrap items-center gap-4 text-sm'>
          <span className='text-muted-foreground'>Send to:</span>
          {recipientBits.map((b) => (
            <label
              key={b.bit}
              className='flex items-center gap-2'
              htmlFor={`ls-bit-${b.bit}`}
            >
              <Checkbox
                id={`ls-bit-${b.bit}`}
                checked={(r.mask & b.bit) !== 0}
                onCheckedChange={(c) =>
                  setR({
                    ...r,
                    mask: c === true ? r.mask | b.bit : r.mask & ~b.bit,
                  })
                }
              />
              {b.label}
              {b.bit === 4 && (
                <span className='text-xs text-muted-foreground'>
                  (their own e-mail)
                </span>
              )}
            </label>
          ))}
        </div>
        {ruleError && <p className='text-xs text-destructive'>{ruleError}</p>}
        <div className='rounded-md border'>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className='w-px text-center'>Action</TableHead>
                <TableHead>Notification</TableHead>
                <TableHead>Days Offset</TableHead>
                <TableHead>Send To</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {deptRules.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className='text-center text-muted-foreground'
                  >
                    No rules for this department.
                  </TableCell>
                </TableRow>
              )}
              {deptRules.map((x) => (
                <TableRow key={x.id}>
                  <TableCell className='w-px border-e'>
                    <div className={rowActionsGrid}>
                      <Button
                        className='text-orange-500'
                        size='icon'
                        variant='ghost'
                        aria-label='Edit rule'
                        onClick={() =>
                          setR({
                            id: x.id,
                            timing: x.timing,
                            days: String(x.daysOffset),
                            mask: x.recipientMask,
                            isActive: x.isActive,
                          })
                        }
                      >
                        <Pencil />
                      </Button>
                      <Button
                        size='icon'
                        variant='ghost'
                        className='text-destructive'
                        aria-label='Delete rule'
                        onClick={() => setDeletingRule(x)}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </TableCell>
                  <TableCell>{timingLabel[x.timing]}</TableCell>
                  <TableCell>{x.daysOffset} day(s)</TableCell>
                  <TableCell>{maskText(x.recipientMask)}</TableCell>
                  <TableCell>
                    <ActiveBadge active={x.isActive} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        <Separator />
        <h4 className='text-sm font-semibold'>Alert E-mail Addresses</h4>
        <div className='flex gap-2'>
          <Input
            type='email'
            aria-label='E-mail address'
            value={email}
            maxLength={256}
            placeholder='name@company.com'
            onChange={(e) => setEmail(e.target.value)}
          />
          <Button variant='success' type='button' onClick={addContact}>
            Add Address
          </Button>
        </div>
        {emailError && <p className='text-xs text-destructive'>{emailError}</p>}
        <div className='rounded-md border'>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className='w-px text-center'>Action</TableHead>
                <TableHead>E-mail</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {deptContacts.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={2}
                    className='text-center text-muted-foreground'
                  >
                    No addresses for this department.
                  </TableCell>
                </TableRow>
              )}
              {deptContacts.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className='w-px border-e'>
                    <div className={rowActionsGrid}>
                      <Button
                        size='icon'
                        variant='ghost'
                        className='text-destructive'
                        aria-label='Remove address'
                        onClick={() => {
                          update((s) => ({
                            alertContacts: s.alertContacts.filter(
                              (x) => x.id !== c.id
                            ),
                          }))
                          toast.success('E-mail address removed.')
                        }}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </TableCell>
                  <TableCell>{c.email}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <DialogFooter>
          <Button variant='outline' onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
        <ConfirmDialog
          open={deletingRule !== null}
          onOpenChange={(o) => !o && setDeletingRule(null)}
          title='Delete notification rule'
          desc='Delete this notification rule?'
          destructive
          confirmText='Delete'
          handleConfirm={() => {
            if (!deletingRule) return
            update((s) => ({
              legalRules: s.legalRules.filter((x) => x.id !== deletingRule.id),
            }))
            if (r.id === deletingRule.id) setR(emptyRule)
            toast.success('Notification rule deleted.')
            setDeletingRule(null)
          }}
        />
      </DialogContent>
    </Dialog>
  )
}
