import { useState } from 'react'
import z from 'zod'
import { Button } from '@/components/ui/button'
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Combobox, DateField, FormRow } from '../components/shared'
import { hrDepartmentName } from '../data/mock'
import {
  type DocumentType,
  type EmployeeDocument,
  type Staff,
} from '../data/schema'
import { fieldErrors } from '../form'
import { expiryFromValidity } from '../lib'

export type DocValues = Omit<EmployeeDocument, 'id' | 'isActive'>

const schema = z
  .object({
    staffId: z.number().min(1, 'Employee is required.'),
    typeId: z.string().min(1, 'Document Type is required.'),
    number: z
      .string()
      .trim()
      .min(1, 'Document Number is required.')
      .max(100, 'Document Number must be 100 characters or fewer.'),
    name: z.string().max(200, 'Description must be 200 characters or fewer.'),
    remarks: z.string().max(1000, 'Remarks must be 1000 characters or fewer.'),
    issueDate: z.string(),
    expiryDate: z.string(),
    openEnded: z.boolean(),
  })
  .refine(
    (v) =>
      v.openEnded ||
      !v.issueDate ||
      !v.expiryDate ||
      v.expiryDate >= v.issueDate,
    {
      path: ['expiryDate'],
      message: 'Expiry Date cannot be earlier than Issue Date.',
    }
  )

/** Add / edit an employee document (HrdDocuments "documentModal"). */
export function DocumentDialog({
  open,
  onOpenChange,
  doc,
  presetStaffId,
  staff,
  types,
  onSave,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  doc: EmployeeDocument | null
  presetStaffId: number | null
  staff: Staff[]
  types: DocumentType[]
  onSave: (values: DocValues) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-2xl'>
        {open && (
          <DocForm
            doc={doc}
            presetStaffId={presetStaffId}
            staff={staff}
            types={types}
            onSave={onSave}
            onCancel={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function DocForm({
  doc,
  presetStaffId,
  staff,
  types,
  onSave,
  onCancel,
}: {
  doc: EmployeeDocument | null
  presetStaffId: number | null
  staff: Staff[]
  types: DocumentType[]
  onSave: (values: DocValues) => void
  onCancel: () => void
}) {
  const [v, setV] = useState<DocValues>(() => ({
    staffId: doc?.staffId ?? presetStaffId ?? 0,
    typeId: doc?.typeId ?? '',
    number: doc?.number ?? '',
    name:
      doc && doc.name !== types.find((t) => t.id === doc.typeId)?.name
        ? doc.name
        : '',
    issueDate: doc?.issueDate ?? '',
    expiryDate: doc?.expiryDate ?? '',
    openEnded: doc?.openEnded ?? false,
    remarks: doc?.remarks ?? '',
  }))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const set = <K extends keyof DocValues>(k: K, value: DocValues[K]) =>
    setV((s) => ({ ...s, [k]: value }))

  // only active types can be picked; keep the current one when editing
  const typeOptions = types.filter((t) => t.isActive || t.id === doc?.typeId)
  const type = types.find((t) => t.id === v.typeId)

  /** Legacy: expiry = issue + validity months when not open ended. */
  const autoExpiry = (next: DocValues) => {
    const t = types.find((x) => x.id === next.typeId)
    if (next.openEnded || !t || t.validityMonths === null || !next.issueDate)
      return next
    return {
      ...next,
      expiryDate: expiryFromValidity(next.issueDate, t.validityMonths),
    }
  }

  const submit = () => {
    const errs = fieldErrors(schema, v)
    setErrors(errs)
    if (Object.keys(errs).length) return
    onSave({
      ...v,
      number: v.number.trim(),
      name: v.name.trim() || type?.name || '',
      remarks: v.remarks.trim(),
      expiryDate: v.openEnded ? '' : v.expiryDate,
    })
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      <DialogHeader>
        <DialogTitle>
          {doc ? 'Edit Employee Document' : 'Add Employee Document'}
        </DialogTitle>
      </DialogHeader>
      <div className='grid gap-4 py-4 sm:grid-cols-2'>
        <FormRow
          label='Employee'
          htmlFor='doc-emp'
          required
          error={errors.staffId}
          className='sm:col-span-2'
        >
          <Combobox
            id='doc-emp'
            value={v.staffId ? String(v.staffId) : ''}
            placeholder='-- Select Employee --'
            options={staff.map((s) => ({
              value: String(s.id),
              label: `${s.name} - ${hrDepartmentName(s.departmentId)}`,
              hint: s.staffNbr,
            }))}
            onChange={(x) => set('staffId', Number(x))}
          />
        </FormRow>
        <FormRow
          label='Document Type'
          htmlFor='doc-type'
          required
          error={errors.typeId}
        >
          <Select
            value={v.typeId}
            onValueChange={(x) => setV((s) => autoExpiry({ ...s, typeId: x }))}
          >
            <SelectTrigger id='doc-type' className='w-full'>
              <SelectValue placeholder='-- Select Document Type --' />
            </SelectTrigger>
            <SelectContent>
              {typeOptions.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.name} ({t.code})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormRow>
        <FormRow
          label='Document Number'
          htmlFor='doc-nbr'
          required
          error={errors.number}
        >
          <Input
            id='doc-nbr'
            value={v.number}
            maxLength={100}
            placeholder='e.g. ID card no. / license no.'
            onChange={(e) => set('number', e.target.value)}
          />
        </FormRow>
        <FormRow
          label='Description'
          htmlFor='doc-desc'
          error={errors.name}
          className='sm:col-span-2'
        >
          <Input
            id='doc-desc'
            value={v.name}
            maxLength={200}
            placeholder='Optional. Defaults to the document type name.'
            onChange={(e) => set('name', e.target.value)}
          />
        </FormRow>
        <FormRow label='Issue Date' htmlFor='doc-issue'>
          <DateField
            id='doc-issue'
            value={v.issueDate}
            onChange={(x) => setV((s) => autoExpiry({ ...s, issueDate: x }))}
          />
        </FormRow>
        <FormRow
          label='Expiry Date'
          htmlFor='doc-exp'
          error={errors.expiryDate}
        >
          <DateField
            id='doc-exp'
            value={v.openEnded ? '' : v.expiryDate}
            disabled={v.openEnded}
            placeholder={v.openEnded ? 'No expiry' : 'Pick a date'}
            onChange={(x) => set('expiryDate', x)}
          />
          {type?.validityMonths != null && !v.openEnded && (
            <span className='text-xs text-muted-foreground'>
              Auto-filled from issue date + {type.validityMonths} months
            </span>
          )}
        </FormRow>
        <label
          className='flex items-center gap-2 text-sm sm:col-span-2'
          htmlFor='doc-open'
        >
          <Checkbox
            id='doc-open'
            checked={v.openEnded}
            onCheckedChange={(c) =>
              setV((s) => ({ ...s, openEnded: c === true }))
            }
          />
          Open ended (valid for life, no expiry date, e.g. e-KTP)
        </label>
        <FormRow
          label='Remarks'
          htmlFor='doc-rem'
          error={errors.remarks}
          className='sm:col-span-2'
        >
          <Textarea
            id='doc-rem'
            rows={2}
            maxLength={1000}
            value={v.remarks}
            onChange={(e) => set('remarks', e.target.value)}
          />
        </FormRow>
      </div>
      <DialogFooter>
        <Button type='button' variant='outline' onClick={onCancel}>
          Cancel
        </Button>
        <Button variant='success' type='submit'>
          Save Document
        </Button>
      </DialogFooter>
    </form>
  )
}
