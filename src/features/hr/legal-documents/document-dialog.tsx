import { useRef, useState } from 'react'
import z from 'zod'
import { Paperclip, Upload, X } from 'lucide-react'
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
import {
  agentTypeName,
  departments,
} from '@/features/commercial/data/constants'
import { Combobox, DateField, FormRow } from '../components/shared'
import { legalParties } from '../data/mock'
import {
  type DocumentType,
  type LegalDocument,
  type Settlement,
} from '../data/schema'
import { fieldErrors } from '../form'
import { fmtSize } from '../lib'

export type LegalDocValues = Omit<LegalDocument, 'id' | 'isActive'>

const UPLOAD_MAX_MB = 10
const UPLOAD_EXTENSIONS = ['pdf', 'doc', 'docx', 'jpg', 'jpeg', 'png']

const schema = z
  .object({
    departmentId: z
      .number()
      .min(1, 'Select the department the document belongs to.'),
    typeId: z.string().min(1, 'Select a document type.'),
    partyId: z.number().min(1, 'Select an agent, third party or interline.'),
    number: z
      .string()
      .trim()
      .min(1, 'Document number is required.')
      .max(300, 'Document number must be 300 characters or fewer.'),
    effectiveDate: z.string().min(1, 'Effective date is required.'),
    expiryDate: z.string(),
    openEnded: z.boolean(),
    remarks: z.string().max(1000, 'Remarks must be 1000 characters or fewer.'),
  })
  .superRefine((v, ctx) => {
    if (v.openEnded) return
    if (!v.expiryDate)
      ctx.addIssue({
        code: 'custom',
        path: ['expiryDate'],
        message: 'Expiry date is required, or tick "Until terminated".',
      })
    else if (v.effectiveDate && v.expiryDate < v.effectiveDate)
      ctx.addIssue({
        code: 'custom',
        path: ['expiryDate'],
        message: 'Expiry date cannot be before the effective date.',
      })
  })

/** Add / edit a legal document (legalDocumentModal). */
export function LegalDocumentDialog({
  open,
  onOpenChange,
  doc,
  types,
  settlements,
  onSave,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  doc: LegalDocument | null
  types: DocumentType[]
  settlements: Settlement[]
  onSave: (values: LegalDocValues) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-2xl'>
        {open && (
          <DocForm
            doc={doc}
            types={types}
            settlements={settlements}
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
  types,
  settlements,
  onSave,
  onCancel,
}: {
  doc: LegalDocument | null
  types: DocumentType[]
  settlements: Settlement[]
  onSave: (values: LegalDocValues) => void
  onCancel: () => void
}) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [v, setV] = useState<LegalDocValues>(() => ({
    departmentId: doc?.departmentId ?? 0,
    typeId: doc?.typeId ?? '',
    partyId: doc?.partyId ?? 0,
    number: doc?.number ?? '',
    settlementId: doc?.settlementId ?? null,
    effectiveDate: doc?.effectiveDate ?? '',
    expiryDate: doc?.expiryDate ?? '',
    openEnded: doc?.openEnded ?? false,
    remarks: doc?.remarks ?? '',
    fileName: doc?.fileName ?? '',
    fileSize: doc?.fileSize ?? 0,
  }))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const set = <K extends keyof LegalDocValues>(
    k: K,
    value: LegalDocValues[K]
  ) => setV((s) => ({ ...s, [k]: value }))

  // parties of the chosen department (a party already linked to this doc may stay)
  const parties = legalParties.filter(
    (p) =>
      !p.deleted && (p.departmentId === v.departmentId || p.id === doc?.partyId)
  )
  const typeOptions = types.filter((t) => t.isActive || t.id === doc?.typeId)
  const settlementOptions = settlements.filter(
    (s) => s.isActive || s.id === doc?.settlementId
  )

  const pickFile = (file: File | undefined) => {
    if (!file) return
    const ext = (file.name.split('.').pop() ?? '').toLowerCase()
    let err = ''
    if (!UPLOAD_EXTENSIONS.includes(ext))
      err = `This file type is not allowed. Use ${UPLOAD_EXTENSIONS.join(', ').toUpperCase()}.`
    else if (file.size === 0) err = 'The file is empty.'
    else if (file.size > UPLOAD_MAX_MB * 1_048_576)
      err = `The file is larger than ${UPLOAD_MAX_MB} MB.`
    setErrors((e) => ({ ...e, file: err }))
    if (!err) setV((s) => ({ ...s, fileName: file.name, fileSize: file.size }))
  }

  const submit = () => {
    const errs = fieldErrors(schema, v)
    setErrors(errs)
    if (Object.keys(errs).length) return
    onSave({
      ...v,
      number: v.number.trim(),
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
        <DialogTitle>{doc ? 'Edit Document' : 'Add Document'}</DialogTitle>
      </DialogHeader>
      <div className='grid gap-4 py-4 sm:grid-cols-2'>
        <FormRow
          label='Department'
          htmlFor='lg-dept'
          required
          error={errors.departmentId}
        >
          <Select
            value={v.departmentId ? String(v.departmentId) : ''}
            onValueChange={(x) => {
              const dept = Number(x)
              setV((s) => ({
                ...s,
                departmentId: dept,
                // a party of another department is cleared
                partyId:
                  legalParties.find((p) => p.id === s.partyId)?.departmentId ===
                  dept
                    ? s.partyId
                    : 0,
              }))
            }}
          >
            <SelectTrigger id='lg-dept' className='w-full'>
              <SelectValue placeholder='-- Select Department --' />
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
        <FormRow
          label='Document Type'
          htmlFor='lg-type'
          required
          error={errors.typeId}
        >
          <Select value={v.typeId} onValueChange={(x) => set('typeId', x)}>
            <SelectTrigger id='lg-type' className='w-full'>
              <SelectValue placeholder='-- Select Document Type --' />
            </SelectTrigger>
            <SelectContent>
              {typeOptions.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormRow>
        <FormRow
          label='Agent / Third Party / Interline'
          htmlFor='lg-party'
          required
          error={errors.partyId}
          className='sm:col-span-2'
        >
          <Combobox
            id='lg-party'
            value={v.partyId ? String(v.partyId) : ''}
            disabled={!v.departmentId}
            placeholder={
              v.departmentId
                ? 'Type to search, then pick from the list'
                : 'Select a department first'
            }
            emptyText='No partner of this department matches.'
            options={parties.map((p) => ({
              value: String(p.id),
              label: p.companyName,
              hint: `${p.bookingName} · ${agentTypeName(p.agentType)}`,
            }))}
            onChange={(x) => set('partyId', Number(x))}
          />
        </FormRow>
        <FormRow
          label='Document Number'
          htmlFor='lg-nbr'
          required
          error={errors.number}
        >
          <Input
            id='lg-nbr'
            value={v.number}
            maxLength={300}
            onChange={(e) => set('number', e.target.value)}
          />
        </FormRow>
        <FormRow label='Settlement' htmlFor='lg-stl'>
          <Select
            value={v.settlementId ?? 'none'}
            onValueChange={(x) => set('settlementId', x === 'none' ? null : x)}
          >
            <SelectTrigger id='lg-stl' className='w-full'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value='none'>-- None --</SelectItem>
              {settlementOptions.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormRow>
        <FormRow
          label='Effective Date'
          htmlFor='lg-eff'
          required
          error={errors.effectiveDate}
        >
          <DateField
            id='lg-eff'
            value={v.effectiveDate}
            onChange={(x) => set('effectiveDate', x)}
          />
        </FormRow>
        <FormRow label='Expiry Date' htmlFor='lg-exp' error={errors.expiryDate}>
          <DateField
            id='lg-exp'
            value={v.openEnded ? '' : v.expiryDate}
            disabled={v.openEnded}
            placeholder={v.openEnded ? 'Until terminated' : 'Pick a date'}
            onChange={(x) => set('expiryDate', x)}
          />
          <label className='flex items-center gap-2 text-sm' htmlFor='lg-open'>
            <Checkbox
              id='lg-open'
              checked={v.openEnded}
              onCheckedChange={(c) => set('openEnded', c === true)}
            />
            Until terminated (no expiry date)
          </label>
        </FormRow>
        <FormRow
          label='Remarks'
          htmlFor='lg-rem'
          error={errors.remarks}
          className='sm:col-span-2'
        >
          <Textarea
            id='lg-rem'
            rows={2}
            maxLength={1000}
            value={v.remarks}
            onChange={(e) => set('remarks', e.target.value)}
          />
        </FormRow>
        <FormRow
          label='Document File'
          error={errors.file}
          className='sm:col-span-2'
        >
          <input
            ref={fileRef}
            type='file'
            hidden
            data-testid='legal-file'
            accept={UPLOAD_EXTENSIONS.map((e) => `.${e}`).join(',')}
            onChange={(e) => {
              pickFile(e.target.files?.[0])
              e.target.value = ''
            }}
          />
          <div className='flex flex-wrap items-center gap-2'>
            <Button
              type='button'
              variant='outline'
              size='sm'
              onClick={() => fileRef.current?.click()}
            >
              <Upload /> {v.fileName ? 'Replace File' : 'Upload Document'}
            </Button>
            {v.fileName ? (
              <span className='flex items-center gap-1 text-sm'>
                <Paperclip className='size-3.5' /> {v.fileName}
                <span className='text-muted-foreground'>
                  ({fmtSize(v.fileSize)})
                </span>
                <Button
                  type='button'
                  size='icon'
                  variant='ghost'
                  className='size-6 text-destructive'
                  aria-label='Remove file'
                  onClick={() =>
                    setV((s) => ({ ...s, fileName: '', fileSize: 0 }))
                  }
                >
                  <X />
                </Button>
              </span>
            ) : (
              <span className='text-xs text-muted-foreground'>
                Allowed: {UPLOAD_EXTENSIONS.join(', ').toUpperCase()}. Maximum{' '}
                {UPLOAD_MAX_MB} MB.
              </span>
            )}
          </div>
        </FormRow>
      </div>
      <DialogFooter>
        <Button type='button' variant='outline' onClick={onCancel}>
          Cancel
        </Button>
        <Button variant='success' type='submit'>
          Save
        </Button>
      </DialogFooter>
    </form>
  )
}
