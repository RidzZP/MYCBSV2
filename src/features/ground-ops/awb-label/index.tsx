import { useMemo, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Printer,
  RotateCcw,
  Sparkles,
} from 'lucide-react'
import { toast } from 'sonner'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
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
import { formatAwb } from '@/features/commercial/data/awb'
import { useCommercialStore } from '@/features/commercial/data/store'
import { GroundOpsPage } from '../components/ground-ops-page'
import { buildLabelItems, printAwbLabels, validateAwbLabelForm } from './lib'
import { type AwbLabelFormValues, type FormErrors } from './types'

const INITIAL_VALUES: AwbLabelFormValues = {
  awbNumber: '585-00000011',
  origin: 'CGK',
  destination: 'SIN',
  totalPieces: '10',
  startCopy: '1',
  totalCopies: '4',
  remarks: 'GENERAL CARGO - HANDLE WITH CARE',
}

export function AwbLabel() {
  const [form, setForm] = useState<AwbLabelFormValues>(INITIAL_VALUES)
  const [errors, setErrors] = useState<FormErrors>({})
  const [hasValidated, setHasValidated] = useState(false)

  const allBookings = useCommercialStore((s) => s.bookings)

  // Filter bookings that have valid assigned AWBs for quick-select
  const activeBookingsWithAwb = useMemo(() => {
    return allBookings
      .filter((b) => b.awbNbrs.length > 0 && !b.deleted)
      .slice(0, 30)
  }, [allBookings])

  const labelItems = useMemo(() => {
    const currentErrors = validateAwbLabelForm(form)
    if (Object.keys(currentErrors).length === 0) {
      return buildLabelItems(form)
    }
    return []
  }, [form])

  const handleFieldChange = (
    field: keyof AwbLabelFormValues,
    value: string
  ) => {
    const nextForm = { ...form, [field]: value }
    setForm(nextForm)

    if (hasValidated) {
      setErrors(validateAwbLabelForm(nextForm))
    }
  }

  const handleQuickFill = (bookingIdStr: string) => {
    const b = allBookings.find((x) => x.id === Number(bookingIdStr))
    if (!b || !b.awbNbrs.length) return

    const awb = formatAwb(b.awbNbrs[0])
    const newForm: AwbLabelFormValues = {
      awbNumber: awb,
      origin: b.startStn?.toUpperCase() || 'CGK',
      destination: b.endStn?.toUpperCase() || 'SIN',
      totalPieces: String(b.qty || 1),
      startCopy: '1',
      totalCopies: String(Math.min(b.qty || 4, 10)),
      remarks: b.itemDetails || 'CARGO',
    }
    setForm(newForm)
    setErrors(validateAwbLabelForm(newForm))
    toast.success(`Loaded AWB ${awb} from booking #${b.id}`)
  }

  const handlePrint = () => {
    const validationErrors = validateAwbLabelForm(form)
    setErrors(validationErrors)
    setHasValidated(true)

    if (Object.keys(validationErrors).length > 0) {
      toast.error('Please resolve form errors before printing')
      return
    }

    const items = buildLabelItems(form)
    if (items.length === 0) {
      toast.error('No labels to print')
      return
    }

    printAwbLabels(items)
  }

  const handleReset = () => {
    setForm(INITIAL_VALUES)
    setErrors({})
    setHasValidated(false)
  }

  const isValid = Object.keys(validateAwbLabelForm(form)).length === 0

  return (
    <GroundOpsPage
      title='Ground Ops - AWB Label'
      description='Generate and print IATA standard cargo AWB barcode labels.'
      actions={
        <Button
          variant='info'
          onClick={handlePrint}
          className='bg-primary text-primary-foreground shadow-sm hover:bg-primary/90'
        >
          <Printer className='mr-2 size-4' /> Print Labels
        </Button>
      }
    >
      {/* Quick Fill Toolbar */}
      {activeBookingsWithAwb.length > 0 && (
        <Card className='gap-2 py-3'>
          <CardContent className='flex flex-wrap items-center justify-between gap-3 px-4'>
            <div className='flex items-center gap-2 text-sm text-muted-foreground'>
              <Sparkles className='size-4 text-amber-500' />
              <span className='font-medium text-foreground'>
                Quick Autofill:
              </span>
              <span>Pre-fill fields from active flight bookings</span>
            </div>
            <div className='w-full sm:w-72'>
              <Select onValueChange={handleQuickFill}>
                <SelectTrigger className='h-8 text-xs'>
                  <SelectValue placeholder='Select active booking...' />
                </SelectTrigger>
                <SelectContent>
                  {activeBookingsWithAwb.map((b) => (
                    <SelectItem
                      key={b.id}
                      value={String(b.id)}
                      className='text-xs'
                    >
                      {formatAwb(b.awbNbrs[0])} · {b.customerName} ({b.startStn}
                      →{b.endStn})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Main Grid: Form Left, Preview Right */}
      <div className='grid items-start gap-6 lg:grid-cols-12'>
        {/* Left Column: Form */}
        <div className='lg:col-span-5'>
          <Card className='gap-4 py-4'>
            <CardHeader className='px-4 pb-0'>
              <CardTitle className='text-base font-semibold'>
                AWB Label Parameters
              </CardTitle>
              <CardDescription>
                Input AWB Number, routing, and copy quantities for barcode label
                generation.
              </CardDescription>
            </CardHeader>
            <CardContent className='flex flex-col gap-4 px-4'>
              {/* AWB Number */}
              <div className='space-y-1.5'>
                <Label htmlFor='awbNumber' className='text-xs font-semibold'>
                  AWB Number <span className='text-destructive'>*</span>
                </Label>
                <Input
                  id='awbNumber'
                  value={form.awbNumber}
                  onChange={(e) =>
                    handleFieldChange('awbNumber', e.target.value)
                  }
                  placeholder='e.g. 585-12345678'
                  className={errors.awbNumber ? 'border-destructive' : ''}
                />
                {errors.awbNumber ? (
                  <p className='text-xs text-destructive'>{errors.awbNumber}</p>
                ) : (
                  <p className='text-[11px] text-muted-foreground'>
                    Format: 3-digit prefix + 8 digits (includes Modulo 7 check
                    digit).
                  </p>
                )}
              </div>

              {/* Origin & Destination */}
              <div className='grid grid-cols-2 gap-3'>
                <div className='space-y-1.5'>
                  <Label htmlFor='origin' className='text-xs font-semibold'>
                    Origin <span className='text-destructive'>*</span>
                  </Label>
                  <Input
                    id='origin'
                    maxLength={3}
                    value={form.origin}
                    onChange={(e) =>
                      handleFieldChange('origin', e.target.value.toUpperCase())
                    }
                    placeholder='CGK'
                    className={errors.origin ? 'border-destructive' : ''}
                  />
                  {errors.origin && (
                    <p className='text-xs text-destructive'>{errors.origin}</p>
                  )}
                </div>
                <div className='space-y-1.5'>
                  <Label
                    htmlFor='destination'
                    className='text-xs font-semibold'
                  >
                    Destination <span className='text-destructive'>*</span>
                  </Label>
                  <Input
                    id='destination'
                    maxLength={3}
                    value={form.destination}
                    onChange={(e) =>
                      handleFieldChange(
                        'destination',
                        e.target.value.toUpperCase()
                      )
                    }
                    placeholder='SIN'
                    className={errors.destination ? 'border-destructive' : ''}
                  />
                  {errors.destination && (
                    <p className='text-xs text-destructive'>
                      {errors.destination}
                    </p>
                  )}
                </div>
              </div>

              {/* Total Cargo / MAWB Pcs */}
              <div className='space-y-1.5'>
                <Label htmlFor='totalPieces' className='text-xs font-semibold'>
                  Total Cargo (MAWB Pieces){' '}
                  <span className='text-destructive'>*</span>
                </Label>
                <Input
                  id='totalPieces'
                  type='number'
                  min={1}
                  max={999}
                  value={form.totalPieces}
                  onChange={(e) =>
                    handleFieldChange('totalPieces', e.target.value)
                  }
                  placeholder='10'
                  className={errors.totalPieces ? 'border-destructive' : ''}
                />
                {errors.totalPieces && (
                  <p className='text-xs text-destructive'>
                    {errors.totalPieces}
                  </p>
                )}
              </div>

              {/* Copies: Start Copy & Total Copies */}
              <div className='grid grid-cols-2 gap-3'>
                <div className='space-y-1.5'>
                  <Label htmlFor='startCopy' className='text-xs font-semibold'>
                    Start Copy <span className='text-destructive'>*</span>
                  </Label>
                  <Input
                    id='startCopy'
                    type='number'
                    min={1}
                    max={20}
                    value={form.startCopy}
                    onChange={(e) =>
                      handleFieldChange('startCopy', e.target.value)
                    }
                    placeholder='1'
                    className={errors.startCopy ? 'border-destructive' : ''}
                  />
                  {errors.startCopy && (
                    <p className='text-xs text-destructive'>
                      {errors.startCopy}
                    </p>
                  )}
                </div>
                <div className='space-y-1.5'>
                  <Label
                    htmlFor='totalCopies'
                    className='text-xs font-semibold'
                  >
                    Total Copies (Max 20){' '}
                    <span className='text-destructive'>*</span>
                  </Label>
                  <Input
                    id='totalCopies'
                    type='number'
                    min={1}
                    max={20}
                    value={form.totalCopies}
                    onChange={(e) =>
                      handleFieldChange('totalCopies', e.target.value)
                    }
                    placeholder='4'
                    className={errors.totalCopies ? 'border-destructive' : ''}
                  />
                  {errors.totalCopies && (
                    <p className='text-xs text-destructive'>
                      {errors.totalCopies}
                    </p>
                  )}
                </div>
              </div>

              {/* Remarks */}
              <div className='space-y-1.5'>
                <Label htmlFor='remarks' className='text-xs font-semibold'>
                  Remarks / Special Instructions
                </Label>
                <Textarea
                  id='remarks'
                  rows={3}
                  value={form.remarks}
                  onChange={(e) => handleFieldChange('remarks', e.target.value)}
                  placeholder='e.g. GENERAL CARGO - HANDLE WITH CARE'
                  className='text-xs'
                />
              </div>

              {/* Status Alert */}
              {isValid ? (
                <Alert className='border-emerald-500/30 bg-emerald-500/10 py-2.5 text-emerald-700 dark:text-emerald-400'>
                  <CheckCircle2 className='size-4 text-emerald-600' />
                  <AlertDescription className='text-xs'>
                    Parameters valid. Ready to print {labelItems.length} label
                    {labelItems.length > 1 ? 's' : ''}.
                  </AlertDescription>
                </Alert>
              ) : (
                <Alert variant='destructive' className='py-2.5'>
                  <AlertCircle className='size-4' />
                  <AlertDescription className='text-xs'>
                    Please fill all required fields with valid data.
                  </AlertDescription>
                </Alert>
              )}

              {/* Actions */}
              <div className='flex gap-2 pt-2'>
                <Button
                  variant='info'
                  onClick={handlePrint}
                  disabled={!isValid}
                  className='flex-1'
                >
                  <Printer className='mr-2 size-4' /> Print Labels
                </Button>
                <Button
                  variant='outline'
                  onClick={handleReset}
                  title='Reset to default'
                >
                  <RotateCcw className='size-4' />
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Live Label Preview */}
        <div className='lg:col-span-7'>
          <Card className='gap-4 py-4'>
            <CardHeader className='flex flex-row items-center justify-between px-4 pb-0'>
              <div>
                <CardTitle className='text-base font-semibold'>
                  Label Live Preview
                </CardTitle>
                <CardDescription>
                  {labelItems.length > 0
                    ? `Showing ${labelItems.length} preview label(s)`
                    : 'Complete form parameters to preview labels'}
                </CardDescription>
              </div>
              {labelItems.length > 0 && (
                <Button
                  size='sm'
                  variant='outline'
                  onClick={handlePrint}
                  className='gap-1.5'
                >
                  <Printer className='size-3.5' /> Print ({labelItems.length})
                </Button>
              )}
            </CardHeader>
            <CardContent className='flex flex-col gap-4 px-4'>
              {labelItems.length === 0 ? (
                <div className='flex flex-col items-center justify-center rounded-lg border border-dashed py-16 text-center text-muted-foreground'>
                  <FileText className='mb-2 size-8 stroke-1 text-muted-foreground/60' />
                  <p className='text-sm font-medium'>
                    No label preview available
                  </p>
                  <p className='text-xs text-muted-foreground'>
                    Please check the form inputs on the left.
                  </p>
                </div>
              ) : (
                <div className='grid max-h-[700px] gap-4 overflow-y-auto pr-1 sm:grid-cols-2'>
                  {labelItems.map((item, idx) => (
                    <div
                      key={idx}
                      className='flex flex-col rounded-lg border-2 border-black bg-white p-3 font-sans text-black shadow-sm dark:bg-white dark:text-black'
                    >
                      {/* Logo */}
                      <div className='mb-2 flex h-10 items-center justify-center'>
                        <img
                          src='/images/MYINDOlogo.jpg'
                          alt='MYINDO Airlines'
                          className='max-h-9 max-w-[200px] object-contain'
                          onError={(e) => {
                            // Fallback if image fails
                            e.currentTarget.style.display = 'none'
                          }}
                        />
                      </div>

                      {/* Barcode */}
                      <div
                        className='my-1 flex h-14 items-center justify-center overflow-hidden'
                        dangerouslySetInnerHTML={{ __html: item.barcodeSvg }}
                      />

                      {/* Master Airwaybill */}
                      <div className='border-t border-black pt-1'>
                        <div className='text-[10px] font-bold tracking-wider text-neutral-800'>
                          MASTER AIRWAYBILL.
                        </div>
                        <div className='text-center text-xl font-black tracking-wider text-black'>
                          {item.awbNumber}
                        </div>
                      </div>

                      {/* Origin / Dest / Pieces */}
                      <div className='grid grid-cols-3 border-t border-black py-1.5 text-center'>
                        <div>
                          <div className='text-[9px] font-bold text-neutral-800'>
                            ORIGIN
                          </div>
                          <div className='text-base font-black text-black'>
                            {item.origin}
                          </div>
                        </div>
                        <div>
                          <div className='text-[9px] font-bold text-neutral-800'>
                            DESTINATION
                          </div>
                          <div className='text-base font-black text-black'>
                            {item.destination}
                          </div>
                        </div>
                        <div>
                          <div className='text-[9px] font-bold text-neutral-800'>
                            MAWB PCS
                          </div>
                          <div className='text-base font-black text-black'>
                            {item.totalPieces}
                          </div>
                        </div>
                      </div>

                      {/* Remarks */}
                      <div className='min-h-12 border-t border-black py-1'>
                        <div className='text-[9px] font-bold text-neutral-800'>
                          REMARKS
                        </div>
                        <div className='text-xs leading-snug font-medium text-black'>
                          {item.remarks || '-'}
                        </div>
                      </div>

                      {/* Copy footer */}
                      <div className='border-t border-black pt-1 text-right text-[10px] text-neutral-800 italic'>
                        copy {item.startCopy} of {item.endCopy}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </GroundOpsPage>
  )
}
