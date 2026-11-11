import { useState } from 'react'
import { format } from 'date-fns'
import { Save, SlidersHorizontal } from 'lucide-react'
import { toast } from 'sonner'
import { useSimulatedLoading } from '@/hooks/use-simulated-loading'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { CommercialPage as Page } from '@/features/commercial/components/commercial-page'
import { ErrorList, FormField } from '../components/shared'
import { MAX_MAX_DUTY_HOURS, MIN_MAX_DUTY_HOURS } from '../data/logic'
import { currentDispatcher } from '../data/mock'
import { useDispatcherStore } from '../data/store'

/** DispatcherMasters.aspx?tab=settings — Max duty hours within 24h. */
export function DispatcherSettings() {
  const loading = useSimulatedLoading('dispatcher-settings')
  const settings = useDispatcherStore((s) => s.settings)
  const update = useDispatcherStore((s) => s.update)
  const [value, setValue] = useState(String(settings.maxDutyHours))
  const [errors, setErrors] = useState<string[]>([])

  const save = () => {
    const raw = value.trim()
    const hours = Number(raw)
    const errs: string[] = []
    if (!raw) errs.push('Max duty hours is required.')
    else if (
      !Number.isFinite(hours) ||
      hours < MIN_MAX_DUTY_HOURS ||
      hours > MAX_MAX_DUTY_HOURS
    )
      errs.push(
        `Max duty hours must be between ${MIN_MAX_DUTY_HOURS} and ${MAX_MAX_DUTY_HOURS}.`
      )
    else if (hours * 2 !== Math.trunc(hours * 2))
      errs.push('Max duty hours must be in steps of 0.5 hour.')
    setErrors(errs)
    if (errs.length) return
    update(() => ({
      settings: {
        maxDutyHours: hours,
        updatedAt: format(new Date(), 'dd MMM yyyy HH:mm'),
        updatedBy: currentDispatcher.name,
      },
    }))
    toast.success('Settings saved')
  }

  return (
    <Page title='Dispatcher - Settings'>
      <Card className='gap-4 py-4'>
        <CardHeader className='px-4'>
          <CardTitle className='flex items-center gap-2'>
            <SlidersHorizontal className='size-5 text-primary' /> Dispatcher
            Settings
          </CardTitle>
        </CardHeader>
        <CardContent className='flex max-w-2xl flex-col gap-4 px-4'>
          {loading ? (
            <div className='grid gap-2'>
              <Skeleton className='h-4 w-56' />
              <Skeleton className='h-9 w-full' />
              <Skeleton className='h-4 w-3/4' />
              <Skeleton className='mt-2 h-9 w-36' />
            </div>
          ) : (
            <>
              <FormField
                label='Max Duty Hours within 24h'
                htmlFor='max-duty'
                required
                hint='A driver with more duty than this within 24 hours needs rest (alerts on Driver Monitor and when selecting a driver in Schedule).'
              >
                <Input
                  id='max-duty'
                  type='number'
                  min={MIN_MAX_DUTY_HOURS}
                  max={MAX_MAX_DUTY_HOURS}
                  step={0.5}
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  className='max-w-48'
                />
              </FormField>
              {settings.updatedAt && (
                <p className='text-sm text-muted-foreground'>
                  Last updated {settings.updatedAt} WIB
                  {settings.updatedBy ? ` by ${settings.updatedBy}` : ''}
                </p>
              )}
              <ErrorList errors={errors} />
              <div>
                <Button variant='success' onClick={save}>
                  <Save /> Save Settings
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </Page>
  )
}
