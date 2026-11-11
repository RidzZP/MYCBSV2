import { useState } from 'react'
import { AlertTriangle } from 'lucide-react'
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
import { awbIssueLabel, validateAwb } from '../data/awb'
import { calculateShipmentAmount, fmt } from '../data/calc'
import { currencies, currencyName } from '../data/constants'
import { type ShipmentFormValues } from './shipment-form'

type NumKey =
  | 'qty'
  | 'grossWgt'
  | 'chargeableWgt'
  | 'rate'
  | 'fsc'
  | 'awbFee'
  | 'dgFee'
  | 'otherFee'
  | 'priority'

type FormState = Omit<ShipmentFormValues, NumKey | 'amount'> &
  Record<NumKey, string>

const toForm = (v: ShipmentFormValues): FormState => ({
  ...v,
  qty: String(v.qty),
  grossWgt: String(v.grossWgt),
  chargeableWgt: String(v.chargeableWgt),
  rate: v.rate.toFixed(2),
  fsc: v.fsc.toFixed(2),
  awbFee: v.awbFee.toFixed(2),
  dgFee: v.dgFee.toFixed(2),
  otherFee: v.otherFee.toFixed(2),
  priority: v.priority.toFixed(2),
})

const num = (s: string) => {
  const n = Number(s)
  return Number.isFinite(n) ? n : 0
}

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  initial: ShipmentFormValues
  /** read-only info shown in the header (PIC / booking id) */
  meta?: React.ReactNode
  onSave: (values: ShipmentFormValues) => void
}

/** Add / Edit a ShpRevenueDetails row. Remount (key) to reset the form. */
export function ShipmentDialog({
  open,
  onOpenChange,
  title,
  description,
  initial,
  meta,
  onSave,
}: Props) {
  const [form, setForm] = useState<FormState>(() => toForm(initial))
  const [error, setError] = useState<string | null>(null)
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }))

  const values = {
    grossWgt: num(form.grossWgt),
    chargeableWgt: num(form.chargeableWgt),
    rate: num(form.rate),
    fsc: num(form.fsc),
    priority: num(form.priority),
    awbFee: num(form.awbFee),
    dgFee: num(form.dgFee),
    otherFee: num(form.otherFee),
  }
  const amount = calculateShipmentAmount(values)
  const cur = currencyName(form.currencyId)

  const awbWarnings = form.awb
    .split(/[\n,;]+/)
    .map((a) => a.trim())
    .filter(Boolean)
    .map((a) => ({ awb: a, issue: validateAwb(a) }))
    .filter((a) => a.issue)

  const submit = () => {
    if (!form.awb.trim()) return setError('AWB Number is required.')
    if (!form.customerName.trim()) return setError('Customer is required.')
    if (values.chargeableWgt <= 0)
      return setError('Chargeable weight must be greater than 0.')
    setError(null)
    onSave({
      ...form,
      awb: form.awb.trim(),
      customerName: form.customerName.trim(),
      startStn: form.startStn.trim().toUpperCase(),
      endStn: form.endStn.trim().toUpperCase(),
      qty: Math.round(num(form.qty)),
      ...values,
      amount,
    })
  }

  const numField = (key: NumKey, label: string, step = '0.01') => (
    <div className='grid gap-1.5'>
      <Label htmlFor={`sr-${key}`} className='text-xs'>
        {label}
      </Label>
      <Input
        id={`sr-${key}`}
        type='number'
        inputMode='decimal'
        min={0}
        step={step}
        value={form[key]}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => set(key, e.target.value)}
      />
    </div>
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='max-h-[90vh] overflow-y-auto sm:max-w-3xl'>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
          {meta}
        </DialogHeader>

        <div className='grid gap-4 md:grid-cols-2'>
          <fieldset className='grid content-start gap-3 rounded-md border p-3'>
            <legend className='px-1 text-sm font-semibold'>
              AWB &amp; Customer
            </legend>
            <div className='grid gap-1.5'>
              <Label htmlFor='sr-awb' className='text-xs'>
                AWB Number <span className='text-destructive'>*</span>
              </Label>
              <Textarea
                id='sr-awb'
                rows={2}
                maxLength={260}
                placeholder='585-12345675 (one per line)'
                value={form.awb}
                onChange={(e) => set('awb', e.target.value)}
              />
              {awbWarnings.map((w) => (
                <p
                  key={w.awb}
                  className='flex items-center gap-1 text-xs text-amber-600'
                >
                  <AlertTriangle className='size-3' /> {w.awb}:{' '}
                  {awbIssueLabel[w.issue!]}
                </p>
              ))}
            </div>
            <div className='grid grid-cols-2 gap-3'>
              <div className='grid gap-1.5'>
                <Label htmlFor='sr-start' className='text-xs'>
                  Start Stn
                </Label>
                <Input
                  id='sr-start'
                  maxLength={4}
                  value={form.startStn}
                  onChange={(e) => set('startStn', e.target.value)}
                />
              </div>
              <div className='grid gap-1.5'>
                <Label htmlFor='sr-end' className='text-xs'>
                  End Stn
                </Label>
                <Input
                  id='sr-end'
                  maxLength={4}
                  value={form.endStn}
                  onChange={(e) => set('endStn', e.target.value)}
                />
              </div>
            </div>
            <div className='grid gap-1.5'>
              <Label htmlFor='sr-customer' className='text-xs'>
                Customer <span className='text-destructive'>*</span>
              </Label>
              <Input
                id='sr-customer'
                value={form.customerName}
                onChange={(e) => set('customerName', e.target.value)}
              />
            </div>
            <div className='grid gap-1.5'>
              <Label htmlFor='sr-remarks' className='text-xs'>
                Billing Remarks
              </Label>
              <Textarea
                id='sr-remarks'
                rows={2}
                maxLength={200}
                value={form.billingRemarks}
                onChange={(e) => set('billingRemarks', e.target.value)}
              />
            </div>
            <div className='grid grid-cols-3 gap-3'>
              {numField('qty', 'Quantity (Pcs)', '1')}
              {numField('grossWgt', 'Gross Wgt (kg)')}
              {numField('chargeableWgt', 'Chargeable Wgt (kg) *')}
            </div>
          </fieldset>

          <fieldset className='grid content-start gap-3 rounded-md border p-3'>
            <legend className='px-1 text-sm font-semibold'>
              Revenue Details
            </legend>
            <div className='grid gap-1.5'>
              <Label className='text-xs'>Currency</Label>
              <Select
                value={String(form.currencyId)}
                onValueChange={(v) => set('currencyId', Number(v))}
              >
                <SelectTrigger className='w-full'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {currencies.map((c) => (
                    <SelectItem key={c.id} value={String(c.id)}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className='grid grid-cols-2 gap-3'>
              {numField('rate', `AirFreight rate (${cur}/kg)`)}
              {numField('fsc', `FSC rate (${cur}/kg)`)}
              {numField('awbFee', `AWB Fee (${cur})`)}
              {numField('dgFee', `DG Fee (${cur})`)}
              {numField('otherFee', `Other Fee (${cur})`)}
              {numField('priority', `Priority rate (${cur}/kg)`)}
            </div>
            <div className='flex items-center justify-between rounded-md bg-muted px-3 py-2'>
              <span className='text-sm font-medium'>Amount</span>
              <span
                className='text-lg font-bold tabular-nums'
                data-testid='sr-amount'
              >
                {cur} {fmt(amount)}
              </span>
            </div>
            <p className='text-xs text-muted-foreground'>
              max(Chargeable, Gross) × (Rate + FSC + Priority) + AWB + DG +
              Other fees
            </p>
          </fieldset>
        </div>

        {error && (
          <p className='text-sm font-medium text-destructive'>{error}</p>
        )}

        <DialogFooter>
          <Button variant='outline' onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button variant='success' onClick={submit}>
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
