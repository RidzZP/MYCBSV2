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
import { isEmail } from '../partners/lib'

export type NewAgentValues = {
  companyName: string
  bookingName: string
  city: string
  pic: string
  phone: string
  email: string
}

type Field = keyof NewAgentValues

const fields: { key: Field; label: string; max: number; required?: boolean }[] =
  [
    { key: 'companyName', label: 'Company Name', max: 200, required: true },
    { key: 'bookingName', label: 'Booking Name', max: 200 },
    { key: 'city', label: 'City', max: 100 },
    { key: 'pic', label: 'PIC', max: 200 },
    { key: 'phone', label: 'Phone', max: 50 },
    { key: 'email', label: 'Email', max: 200 },
  ]

const empty: NewAgentValues = {
  companyName: '',
  bookingName: '',
  city: '',
  pic: '',
  phone: '',
  email: '',
}

export function NewAgentDialog({
  open,
  onOpenChange,
  existingNames,
  onSave,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  existingNames: string[]
  onSave: (values: NewAgentValues) => void
}) {
  const [values, setValues] = useState(empty)
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({})

  const close = (o: boolean) => {
    if (!o) {
      setValues(empty)
      setErrors({})
    }
    onOpenChange(o)
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const v = Object.fromEntries(
      Object.entries(values).map(([k, val]) => [k, val.trim()])
    ) as NewAgentValues
    const errs: Partial<Record<Field, string>> = {}
    if (!v.companyName) errs.companyName = 'Company Name is required.'
    else if (existingNames.includes(v.companyName.toUpperCase()))
      errs.companyName = 'An agent with this name already exists.'
    if (v.email && !isEmail(v.email))
      errs.email = 'Please enter a valid email address.'
    setErrors(errs)
    if (Object.keys(errs).length) return
    onSave({ ...v, companyName: v.companyName.toUpperCase() })
    close(false)
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className='sm:max-w-md'>
        <form onSubmit={submit} className='grid gap-4'>
          <DialogHeader>
            <DialogTitle>New Agent</DialogTitle>
            <DialogDescription>
              The agent is saved as a Partner (type Agent) of your department.
            </DialogDescription>
          </DialogHeader>
          <div className='grid gap-3'>
            {fields.map((f) => (
              <div key={f.key} className='grid gap-1.5'>
                <Label htmlFor={`na-${f.key}`}>
                  {f.label}
                  {f.required && <span className='text-destructive'>*</span>}
                </Label>
                <Input
                  id={`na-${f.key}`}
                  maxLength={f.max}
                  value={values[f.key]}
                  aria-invalid={!!errors[f.key]}
                  onChange={(e) =>
                    setValues((v) => ({ ...v, [f.key]: e.target.value }))
                  }
                />
                {errors[f.key] && (
                  <p className='text-xs text-destructive'>{errors[f.key]}</p>
                )}
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button
              type='button'
              variant='outline'
              onClick={() => close(false)}
            >
              Cancel
            </Button>
            <Button variant='success' type='submit'>
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
