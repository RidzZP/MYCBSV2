import { useState } from 'react'
import { Check, KeyRound, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { PasswordInput } from '@/components/password-input'
import { CommercialPage } from '@/features/commercial/components/commercial-page'
import { strengthOf, useAccountStore } from './data'

const meter = [
  { label: 'Weak', bar: 'bg-red-500', text: 'text-red-600 dark:text-red-400' },
  {
    label: 'Fair',
    bar: 'bg-amber-500',
    text: 'text-amber-600 dark:text-amber-400',
  },
  { label: 'Good', bar: 'bg-sky-500', text: 'text-sky-600 dark:text-sky-400' },
  {
    label: 'Strong',
    bar: 'bg-green-600',
    text: 'text-green-600 dark:text-green-400',
  },
]

/** Admin > Change Password (legacy ChangePassword.aspx + UpdatePassword WebMethod). */
export function ChangePassword() {
  const checkPassword = useAccountStore((s) => s.check)
  const setPassword = useAccountStore((s) => s.set)
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  const strength = strengthOf(next)
  // legacy buckets: <2 weak, <3 fair, <4 good, else strong
  const level = strength < 2 ? 0 : strength < 3 ? 1 : strength < 4 ? 2 : 3
  const mismatch = confirm !== '' && next !== confirm

  const reset = () => {
    setCurrent('')
    setNext('')
    setConfirm('')
    setErrors({})
  }

  const submit = () => {
    const errs: Record<string, string> = {}
    if (!current) errs.current = 'Current password is required.'
    if (!next) errs.next = 'New password is required.'
    else if (next === current)
      errs.next = 'The new password must be different from the current one.'
    if (!confirm) errs.confirm = 'Please confirm the new password.'
    else if (mismatch) errs.confirm = 'Passwords do not match'
    setErrors(errs)
    if (Object.keys(errs).length) return
    setSaving(true)
    // simulated round-trip to UpdatePassword
    setTimeout(() => {
      setSaving(false)
      if (!checkPassword(current)) {
        setErrors({ current: 'Incorrect current password' })
        return
      }
      setPassword(next)
      reset()
      toast.success('Password updated.')
    }, 600)
  }

  return (
    <CommercialPage title='Administration'>
      <Card className='mx-auto w-full max-w-xl'>
        <CardHeader className='text-center'>
          <CardTitle className='flex items-center justify-center gap-2 text-xl'>
            <KeyRound className='size-5' /> Change Password
          </CardTitle>
          <CardDescription>
            It&apos;s good practice to change your password every 6 months
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className='grid gap-4'
            onSubmit={(e) => {
              e.preventDefault()
              submit()
            }}
          >
            <div className='grid gap-1.5'>
              <Label htmlFor='cp-current'>Current Password</Label>
              <PasswordInput
                id='cp-current'
                autoComplete='current-password'
                value={current}
                onChange={(e) => setCurrent(e.target.value)}
              />
              {errors.current && (
                <p className='text-xs text-destructive'>{errors.current}</p>
              )}
            </div>
            <div className='grid gap-1.5'>
              <Label htmlFor='cp-new'>New Password</Label>
              <PasswordInput
                id='cp-new'
                autoComplete='new-password'
                value={next}
                onChange={(e) => setNext(e.target.value)}
              />
              <div className='h-1.5 overflow-hidden rounded-full bg-muted'>
                <div
                  className={cn(
                    'h-full transition-all',
                    next ? meter[level].bar : 'bg-transparent'
                  )}
                  style={{ width: next ? `${((level + 1) / 4) * 100}%` : 0 }}
                />
              </div>
              <p
                className={cn(
                  'text-xs',
                  next ? meter[level].text : 'text-muted-foreground'
                )}
                data-testid='strength'
              >
                Password strength: {next ? meter[level].label : '-'}
              </p>
              <p className='text-xs text-muted-foreground'>
                Use at least 8 characters with upper and lower case letters,
                numbers and symbols.
              </p>
              {errors.next && (
                <p className='text-xs text-destructive'>{errors.next}</p>
              )}
            </div>
            <div className='grid gap-1.5'>
              <Label htmlFor='cp-confirm'>Confirm New Password</Label>
              <PasswordInput
                id='cp-confirm'
                autoComplete='new-password'
                value={confirm}
                aria-invalid={mismatch}
                className={cn(mismatch && '[&_input]:border-destructive')}
                onChange={(e) => setConfirm(e.target.value)}
              />
              {(errors.confirm || mismatch) && (
                <p className='text-xs text-destructive'>
                  {errors.confirm || 'Passwords do not match'}
                </p>
              )}
            </div>
            <div className='flex justify-end gap-2'>
              <Button
                type='button'
                variant='outline'
                onClick={reset}
                disabled={saving}
              >
                Cancel
              </Button>
              <Button variant='success' type='submit' disabled={saving}>
                {saving ? <Loader2 className='animate-spin' /> : <Check />}
                {saving ? 'Updating...' : 'Update Password'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </CommercialPage>
  )
}
