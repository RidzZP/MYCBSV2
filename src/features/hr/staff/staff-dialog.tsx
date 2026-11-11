import { useState } from 'react'
import z from 'zod'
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { PasswordInput } from '@/components/password-input'
import { Combobox, FormRow } from '../components/shared'
import { hrDepartments } from '../data/mock'
import { type Staff } from '../data/schema'
import { fieldErrors, isEmail } from '../form'

export type StaffValues = Omit<Staff, 'id' | 'hasPassword'> & { pwd: string }

const schema = (isNew: boolean, selfId: number | null) =>
  z
    .object({
      loginId: z
        .string()
        .trim()
        .min(1, 'Login ID is required.')
        .max(100, 'Login ID cannot exceed 100 characters.'),
      pwd: z.string().max(100, 'Password cannot exceed 100 characters.'),
      name: z
        .string()
        .trim()
        .min(1, 'Name is required.')
        .max(100, 'Name cannot exceed 100 characters.'),
      staffNbr: z
        .string()
        .max(50, 'Staff number (NIK) cannot exceed 50 characters.'),
      designation: z
        .string()
        .max(100, 'Designation cannot exceed 100 characters.'),
      phone: z.string().max(50, 'Phone number cannot exceed 50 characters.'),
      email: z
        .string()
        .max(150, 'Email cannot exceed 150 characters.')
        .refine(
          (v) => !v.trim() || isEmail(v.trim()),
          'Email format is not valid.'
        ),
      departmentId: z.number().min(1, 'Department is required.'),
      reportTo: z.number().nullable(),
    })
    .superRefine((v, ctx) => {
      if (isNew && !v.pwd)
        ctx.addIssue({
          code: 'custom',
          path: ['pwd'],
          message: 'Password is required for a new staff.',
        })
      if (selfId !== null && v.reportTo === selfId)
        ctx.addIssue({
          code: 'custom',
          path: ['reportTo'],
          message: 'A staff cannot report to himself/herself.',
        })
    })

/** Add / edit staff (HrdDocuments "employeeModal"). */
export function StaffDialog({
  open,
  onOpenChange,
  staff,
  allStaff,
  onSave,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** null = add */
  staff: Staff | null
  allStaff: Staff[]
  onSave: (values: StaffValues) => string | null
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-2xl'>
        {open && (
          <StaffForm
            key={staff?.id ?? 'new'}
            staff={staff}
            allStaff={allStaff}
            onSave={onSave}
            onCancel={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function StaffForm({
  staff,
  allStaff,
  onSave,
  onCancel,
}: {
  staff: Staff | null
  allStaff: Staff[]
  onSave: (values: StaffValues) => string | null
  onCancel: () => void
}) {
  const [v, setV] = useState<StaffValues>(() => ({
    loginId: staff?.loginId ?? '',
    pwd: '',
    name: staff?.name ?? '',
    staffNbr: staff?.staffNbr ?? '',
    designation: staff?.designation ?? '',
    phone: staff?.phone ?? '',
    email: staff?.email ?? '',
    departmentId: staff?.departmentId ?? 0,
    reportTo: staff?.reportTo ?? null,
  }))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const set = <K extends keyof StaffValues>(k: K, value: StaffValues[K]) =>
    setV((s) => ({ ...s, [k]: value }))

  const submit = () => {
    const errs = fieldErrors(schema(!staff, staff?.id ?? null), v)
    setErrors(errs)
    if (Object.keys(errs).length) return
    const serverError = onSave({
      ...v,
      loginId: v.loginId.trim(),
      name: v.name.trim(),
      staffNbr: v.staffNbr.trim(),
      designation: v.designation.trim(),
      phone: v.phone.trim(),
      email: v.email.trim(),
    })
    if (serverError) setErrors({ loginId: serverError })
  }

  const reportOptions = [
    { value: '0', label: '-- None --' },
    ...allStaff
      .filter((s) => s.id !== staff?.id)
      .map((s) => ({ value: String(s.id), label: s.name, hint: s.loginId })),
  ]

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      <DialogHeader>
        <DialogTitle>{staff ? 'Edit Staff' : 'Add Staff'}</DialogTitle>
        <DialogDescription>
          {staff
            ? 'Leave the password blank to keep the current one.'
            : 'New staff start without any menu access; permissions are granted later by an administrator.'}
        </DialogDescription>
      </DialogHeader>
      <div className='grid gap-4 py-4 sm:grid-cols-2'>
        <FormRow
          label='Login ID'
          htmlFor='st-login'
          required
          error={errors.loginId}
        >
          <Input
            id='st-login'
            value={v.loginId}
            maxLength={100}
            onChange={(e) => set('loginId', e.target.value)}
          />
        </FormRow>
        <FormRow
          label='Password'
          htmlFor='st-pwd'
          required={!staff}
          error={errors.pwd}
        >
          <PasswordInput
            id='st-pwd'
            value={v.pwd}
            maxLength={100}
            autoComplete='new-password'
            placeholder={staff ? 'Unchanged' : ''}
            onChange={(e) => set('pwd', e.target.value)}
          />
        </FormRow>
        <FormRow label='Name' htmlFor='st-name' required error={errors.name}>
          <Input
            id='st-name'
            value={v.name}
            maxLength={100}
            onChange={(e) => set('name', e.target.value)}
          />
        </FormRow>
        <FormRow
          label='Staff No. (NIK)'
          htmlFor='st-nik'
          error={errors.staffNbr}
        >
          <Input
            id='st-nik'
            value={v.staffNbr}
            maxLength={50}
            onChange={(e) => set('staffNbr', e.target.value)}
          />
        </FormRow>
        <FormRow
          label='Designation'
          htmlFor='st-des'
          error={errors.designation}
        >
          <Input
            id='st-des'
            value={v.designation}
            maxLength={100}
            onChange={(e) => set('designation', e.target.value)}
          />
        </FormRow>
        <FormRow
          label='Department'
          htmlFor='st-dept'
          required
          error={errors.departmentId}
        >
          <Select
            value={v.departmentId ? String(v.departmentId) : ''}
            onValueChange={(x) => set('departmentId', Number(x))}
          >
            <SelectTrigger id='st-dept' className='w-full'>
              <SelectValue placeholder='-- Select Department --' />
            </SelectTrigger>
            <SelectContent>
              {hrDepartments.map((d) => (
                <SelectItem key={d.id} value={String(d.id)}>
                  {d.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormRow>
        <FormRow label='Phone' htmlFor='st-phone' error={errors.phone}>
          <Input
            id='st-phone'
            value={v.phone}
            maxLength={50}
            placeholder='e.g. 628123456789'
            onChange={(e) => set('phone', e.target.value)}
          />
        </FormRow>
        <FormRow label='Email' htmlFor='st-email' error={errors.email}>
          <Input
            id='st-email'
            value={v.email}
            maxLength={150}
            onChange={(e) => set('email', e.target.value)}
          />
        </FormRow>
        <FormRow
          label='Report To'
          htmlFor='st-report'
          error={errors.reportTo}
          className='sm:col-span-2'
        >
          <Combobox
            id='st-report'
            value={String(v.reportTo ?? 0)}
            options={reportOptions}
            onChange={(x) => set('reportTo', Number(x) || null)}
          />
        </FormRow>
      </div>
      <DialogFooter>
        <Button type='button' variant='outline' onClick={onCancel}>
          Cancel
        </Button>
        <Button variant='success' type='submit'>
          Save Staff
        </Button>
      </DialogFooter>
    </form>
  )
}
