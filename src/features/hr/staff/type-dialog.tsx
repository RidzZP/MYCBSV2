import { useState } from 'react'
import z from 'zod'
import { Button } from '@/components/ui/button'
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
import { FormRow } from '../components/shared'
import { type DocumentType } from '../data/schema'
import { fieldErrors } from '../form'

export type TypeValues = Omit<DocumentType, 'id'>

const schema = z.object({
  code: z
    .string()
    .trim()
    .min(1, 'Document Code is required.')
    .max(50, 'Document Code must be 50 characters or fewer.'),
  name: z
    .string()
    .trim()
    .min(1, 'Document Name is required.')
    .max(200, 'Document Name must be 200 characters or fewer.'),
  validityMonths: z
    .number()
    .min(0, 'Validity Months must be between 0 and 1200.')
    .max(1200, 'Validity Months must be between 0 and 1200.')
    .nullable(),
})

/** Add / edit an HRD document type (documentTypeModal). */
export function TypeDialog({
  open,
  onOpenChange,
  type,
  onSave,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  type: DocumentType | null
  /** returns an error (duplicate code) or null */
  onSave: (values: TypeValues) => string | null
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-lg'>
        {open && (
          <TypeForm
            type={type}
            onSave={onSave}
            onCancel={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function TypeForm({
  type,
  onSave,
  onCancel,
}: {
  type: DocumentType | null
  onSave: (values: TypeValues) => string | null
  onCancel: () => void
}) {
  const [v, setV] = useState({
    code: type?.code ?? '',
    name: type?.name ?? '',
    validity: type?.validityMonths?.toString() ?? '',
    isRequired: type?.isRequired ?? true,
    isActive: type?.isActive ?? true,
    description: type?.description ?? '',
  })
  const [errors, setErrors] = useState<Record<string, string>>({})

  const submit = () => {
    const validityMonths = v.validity.trim() === '' ? null : Number(v.validity)
    if (validityMonths !== null && !Number.isInteger(validityMonths)) {
      setErrors({ validityMonths: 'Validity Months must be a whole number.' })
      return
    }
    const errs = fieldErrors(schema, { ...v, validityMonths })
    setErrors(errs)
    if (Object.keys(errs).length) return
    const err = onSave({
      code: v.code.trim(),
      name: v.name.trim(),
      description: v.description.trim(),
      validityMonths,
      isRequired: v.isRequired,
      isActive: v.isActive,
    })
    if (err) setErrors({ code: err })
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
          {type ? 'Edit Document Type' : 'Add Document Type'}
        </DialogTitle>
      </DialogHeader>
      <div className='grid gap-4 py-4 sm:grid-cols-2'>
        <FormRow
          label='Document Code'
          htmlFor='ty-code'
          required
          error={errors.code}
        >
          <Input
            id='ty-code'
            value={v.code}
            maxLength={50}
            onChange={(e) => setV({ ...v, code: e.target.value })}
          />
        </FormRow>
        <FormRow
          label='Document Name'
          htmlFor='ty-name'
          required
          error={errors.name}
        >
          <Input
            id='ty-name'
            value={v.name}
            maxLength={200}
            onChange={(e) => setV({ ...v, name: e.target.value })}
          />
        </FormRow>
        <FormRow
          label='Validity (Months)'
          htmlFor='ty-val'
          error={errors.validityMonths}
        >
          <Input
            id='ty-val'
            type='number'
            min={0}
            max={1200}
            value={v.validity}
            placeholder='Leave blank if not applicable'
            onChange={(e) => setV({ ...v, validity: e.target.value })}
          />
        </FormRow>
        <FormRow label='Requirement' htmlFor='ty-req' required>
          <Select
            value={String(v.isRequired)}
            onValueChange={(x) => setV({ ...v, isRequired: x === 'true' })}
          >
            <SelectTrigger id='ty-req' className='w-full'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value='true'>Required</SelectItem>
              <SelectItem value='false'>Optional</SelectItem>
            </SelectContent>
          </Select>
        </FormRow>
        <FormRow label='Status' htmlFor='ty-act' required>
          <Select
            value={String(v.isActive)}
            onValueChange={(x) => setV({ ...v, isActive: x === 'true' })}
          >
            <SelectTrigger id='ty-act' className='w-full'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value='true'>Active</SelectItem>
              <SelectItem value='false'>Inactive</SelectItem>
            </SelectContent>
          </Select>
        </FormRow>
        <FormRow
          label='Description'
          htmlFor='ty-desc'
          className='sm:col-span-2'
        >
          <Textarea
            id='ty-desc'
            rows={2}
            value={v.description}
            onChange={(e) => setV({ ...v, description: e.target.value })}
          />
        </FormRow>
      </div>
      <DialogFooter>
        <Button type='button' variant='outline' onClick={onCancel}>
          Cancel
        </Button>
        <Button variant='success' type='submit'>
          Save Document Type
        </Button>
      </DialogFooter>
    </form>
  )
}
