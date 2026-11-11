import { useState } from 'react'
import { format } from 'date-fns'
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
import { Label } from '@/components/ui/label'
import { makeAwb } from '../data/awb'
import { MAX_AWB_GENERATE } from '../data/constants'
import { currentUser, nextAwbSerial } from '../data/mock'
import { type AwbRecord, type Partner } from '../data/schema'
import { useCommercialStore } from '../data/store'
import { NumberInput } from './number-input'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

type CreateCompanyDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialName: string
  onCreated: (companyName: string) => void
}

/** "Create New Company" modal (CreateNewCompany WebMethod). */
export function CreateCompanyDialog({
  open,
  onOpenChange,
  initialName,
  onCreated,
}: CreateCompanyDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-md'>
        {open && (
          <CompanyForm
            initialName={initialName}
            onDone={(name) => {
              onOpenChange(false)
              onCreated(name)
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function CompanyForm({
  initialName,
  onDone,
}: {
  initialName: string
  onDone: (name: string) => void
}) {
  const update = useCommercialStore((s) => s.update)
  const partners = useCommercialStore((s) => s.partners)
  const [name, setName] = useState(initialName.toUpperCase())
  const [bookingName, setBookingName] = useState('')
  const [city, setCity] = useState('')
  const [generate, setGenerate] = useState(false)
  const [amount, setAmount] = useState(10)
  const [emails, setEmails] = useState('')
  const [error, setError] = useState<string | null>(null)

  const submit = () => {
    const companyName = name.trim().toUpperCase()
    if (!companyName) return setError('Company Name is required.')
    if (
      partners.some(
        (p) => !p.deleted && p.companyName.toUpperCase() === companyName
      )
    )
      return setError('A company with this name already exists.')
    const list = emails
      .split(/[;,]/)
      .map((e) => e.trim())
      .filter(Boolean)
    if (generate) {
      if (amount < 1 || amount > MAX_AWB_GENERATE)
        return setError(`Amount of AWB must be 1 – ${MAX_AWB_GENERATE}.`)
      if (!list.length)
        return setError('Email is required to send the AWB list.')
      const bad = list.find((e) => !EMAIL_RE.test(e))
      if (bad) return setError(`Invalid email address: ${bad}`)
    }

    const id = Math.max(0, ...partners.map((p) => p.id)) + 1
    const partner: Partner = {
      id,
      companyName,
      bookingName: bookingName.trim().toUpperCase(),
      city: city.trim(),
      pic: '',
      phone: '',
      email: list[0] ?? '',
      agentType: 1,
      remarks: '',
      departmentId: currentUser.departmentId,
      deleted: false,
      documents: [],
    }
    const today = format(new Date(), 'dd-MMM-yy')
    const awbs: AwbRecord[] = generate
      ? Array.from({ length: amount }, () => ({
          awb: makeAwb(nextAwbSerial()),
          dateGenerated: today,
          assigned: true,
          companyId: id,
          companyName,
          status: 100,
          usedBookingId: null,
          updatedBy: currentUser.name,
        }))
      : []
    update((s) => ({
      partners: [...s.partners, partner],
      awbs: [...s.awbs, ...awbs],
    }))
    toast.success(`Company ${companyName} created`, {
      description: generate
        ? `${amount} AWB generated (${awbs[0].awb} – ${awbs[awbs.length - 1].awb}); list emailed to ${list.join('; ')}.`
        : undefined,
    })
    onDone(companyName)
  }

  return (
    <form
      className='grid gap-4'
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      <DialogHeader>
        <DialogTitle>Create New Company</DialogTitle>
        <DialogDescription>
          No company found with that name. Create it as a new agent.
        </DialogDescription>
      </DialogHeader>
      <div className='grid gap-1.5'>
        <Label htmlFor='cc-name'>Company Name *</Label>
        <Input
          id='cc-name'
          value={name}
          maxLength={200}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <div className='grid grid-cols-2 gap-3'>
        <div className='grid gap-1.5'>
          <Label htmlFor='cc-booking'>Booking Name</Label>
          <Input
            id='cc-booking'
            value={bookingName}
            maxLength={200}
            onChange={(e) => setBookingName(e.target.value)}
          />
        </div>
        <div className='grid gap-1.5'>
          <Label htmlFor='cc-city'>City</Label>
          <Input
            id='cc-city'
            value={city}
            maxLength={100}
            onChange={(e) => setCity(e.target.value)}
          />
        </div>
      </div>
      <div className='flex items-center gap-2'>
        <Checkbox
          id='cc-generate'
          checked={generate}
          onCheckedChange={(v) => setGenerate(v === true)}
        />
        <Label htmlFor='cc-generate'>Generate AWB</Label>
      </div>
      {generate && (
        <div className='grid grid-cols-[8rem_1fr] gap-3'>
          <div className='grid gap-1.5'>
            <Label htmlFor='cc-amount'>Amount of AWB</Label>
            <NumberInput
              id='cc-amount'
              value={amount}
              onValueChange={(v) => setAmount(Math.trunc(v))}
            />
          </div>
          <div className='grid gap-1.5'>
            <Label htmlFor='cc-emails'>Email (separate with ;)</Label>
            <Input
              id='cc-emails'
              value={emails}
              onChange={(e) => setEmails(e.target.value)}
              placeholder='ops@agent.com; finance@agent.com'
            />
          </div>
        </div>
      )}
      {error && <p className='text-sm text-red-600'>{error}</p>}
      <DialogFooter>
        <Button variant='success' type='submit'>
          Submit
        </Button>
      </DialogFooter>
    </form>
  )
}
