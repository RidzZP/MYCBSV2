import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { agentTypes } from '../data/constants'
import { type Partner } from '../data/schema'
import { isEmail } from './lib'

export type PartnerFormValues = {
  agentType: number
  companyName: string
  bookingName: string
  city: string
  pic: string
  phone: string
  email: string
  remarks: string
}

type Field = keyof PartnerFormValues

const limits: Partial<Record<Field, number>> = {
  companyName: 200,
  bookingName: 200,
  city: 100,
  pic: 200,
  phone: 50,
  email: 200,
  remarks: 1000,
}

function validate(v: PartnerFormValues) {
  const errors: Partial<Record<Field, string>> = {}
  if (!v.agentType) errors.agentType = 'Type is required.'
  if (!v.companyName.trim()) errors.companyName = 'Company Name is required.'
  for (const [key, max] of Object.entries(limits) as [Field, number][]) {
    if (String(v[key]).length > max && !errors[key])
      errors[key] = `Maximum ${max} characters.`
  }
  if (v.email.trim() && !errors.email && !isEmail(v.email))
    errors.email = 'Please enter a valid email address.'
  return errors
}

export function PartnerFormDialog({
  open,
  onOpenChange,
  partner,
  defaultType,
  bookingNameLabel,
  onSave,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** null = add */
  partner: Partner | null
  defaultType: number
  bookingNameLabel: string
  onSave: (values: PartnerFormValues) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-lg'>
        {open && (
          <PartnerForm
            key={partner?.id ?? 'new'}
            partner={partner}
            defaultType={defaultType}
            bookingNameLabel={bookingNameLabel}
            onCancel={() => onOpenChange(false)}
            onSave={onSave}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function PartnerForm({
  partner,
  defaultType,
  bookingNameLabel,
  onCancel,
  onSave,
}: {
  partner: Partner | null
  defaultType: number
  bookingNameLabel: string
  onCancel: () => void
  onSave: (values: PartnerFormValues) => void
}) {
  const [values, setValues] = useState<PartnerFormValues>(() => ({
    agentType: partner?.agentType ?? defaultType,
    companyName: partner?.companyName ?? '',
    bookingName: partner?.bookingName ?? '',
    city: partner?.city ?? '',
    pic: partner?.pic ?? '',
    phone: partner?.phone ?? '',
    email: partner?.email ?? '',
    remarks: partner?.remarks ?? '',
  }))
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({})

  const set = (key: Field, value: string | number) =>
    setValues((v) => ({ ...v, [key]: value }))

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const errs = validate(values)
    setErrors(errs)
    if (Object.keys(errs).length) return
    onSave({
      ...values,
      companyName: values.companyName.trim(),
      bookingName: values.bookingName.trim(),
      city: values.city.trim(),
      pic: values.pic.trim(),
      phone: values.phone.trim(),
      email: values.email.trim(),
      remarks: values.remarks.trim(),
    })
  }

  const text = (key: Field, label: string, required = false) => (
    <div className='grid gap-1.5'>
      <Label htmlFor={`pf-${key}`}>
        {label}
        {required && <span className='text-destructive'>*</span>}
      </Label>
      <Input
        id={`pf-${key}`}
        value={values[key]}
        maxLength={limits[key]}
        aria-invalid={!!errors[key]}
        onChange={(e) => set(key, e.target.value)}
      />
      {errors[key] && <p className='text-xs text-destructive'>{errors[key]}</p>}
    </div>
  )

  return (
    <form onSubmit={submit} className='grid gap-4'>
      <DialogHeader>
        <DialogTitle>
          {partner ? 'Edit Business Partner' : 'Add Business Partner'}
        </DialogTitle>
        <DialogDescription>
          Fields marked * are required. Press Enter to save.
        </DialogDescription>
      </DialogHeader>
      <div className='grid gap-3 sm:grid-cols-2'>
        <div className='grid gap-1.5'>
          <Label htmlFor='pf-agentType'>
            Type<span className='text-destructive'>*</span>
          </Label>
          <Select
            value={String(values.agentType)}
            onValueChange={(v) => set('agentType', Number(v))}
          >
            <SelectTrigger id='pf-agentType' className='w-full'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {agentTypes.map((t) => (
                <SelectItem key={t.id} value={String(t.id)}>
                  {t.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {text('companyName', 'Company Name', true)}
        {text('bookingName', bookingNameLabel)}
        {text('city', 'City')}
        {text('pic', 'PIC')}
        {text('phone', 'Phone')}
        <div className='sm:col-span-2'>{text('email', 'Email Address')}</div>
        <div className='grid gap-1.5 sm:col-span-2'>
          <Label htmlFor='pf-remarks'>Remarks</Label>
          <Textarea
            id='pf-remarks'
            rows={3}
            maxLength={1000}
            value={values.remarks}
            onChange={(e) => set('remarks', e.target.value)}
          />
          {errors.remarks && (
            <p className='text-xs text-destructive'>{errors.remarks}</p>
          )}
        </div>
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
