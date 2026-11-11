import { useState } from 'react'
import { Check, ChevronsUpDown, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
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
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { MAX_AWB_GENERATE } from '../data/constants'
import { type Partner } from '../data/schema'
import { invalidEmails, normalizeEmailInput, splitEmails } from './lib'

export type GenerateRequest = {
  agent: Partner | null
  amount: number
  emails: string[]
}

type Errors = Partial<Record<'agent' | 'amount' | 'emails', string>>

export function GenerateDialog({
  open,
  onOpenChange,
  agents,
  onGenerate,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  agents: Partner[]
  /** resolves once the AWBs are generated */
  onGenerate: (req: GenerateRequest) => Promise<void>
}) {
  const [processing, setProcessing] = useState(false)
  return (
    <Dialog
      open={open}
      // the modal cannot be closed while processing (legacy behaviour)
      onOpenChange={(o) => !processing && onOpenChange(o)}
    >
      <DialogContent
        className='sm:max-w-lg'
        showCloseButton={!processing}
        onInteractOutside={(e) => processing && e.preventDefault()}
        onEscapeKeyDown={(e) => processing && e.preventDefault()}
      >
        {open && (
          <GenerateForm
            agents={agents}
            processing={processing}
            onCancel={() => onOpenChange(false)}
            onSubmit={async (req) => {
              setProcessing(true)
              try {
                await onGenerate(req)
                onOpenChange(false)
              } finally {
                setProcessing(false)
              }
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function GenerateForm({
  agents,
  processing,
  onCancel,
  onSubmit,
}: {
  agents: Partner[]
  processing: boolean
  onCancel: () => void
  onSubmit: (req: GenerateRequest) => void
}) {
  const [unassigned, setUnassigned] = useState(false)
  const [agentId, setAgentId] = useState<number | null>(null)
  const [comboOpen, setComboOpen] = useState(false)
  const [amount, setAmount] = useState('')
  const [emails, setEmails] = useState('')
  const [errors, setErrors] = useState<Errors>({})

  const agent = agents.find((a) => a.id === agentId) ?? null

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const errs: Errors = {}
    const n = Number(amount)
    if (!amount.trim() || !Number.isInteger(n) || n < 1 || n > MAX_AWB_GENERATE)
      errs.amount = `Amount must be a whole number between 1 and ${MAX_AWB_GENERATE}.`
    if (!unassigned) {
      if (!agent) errs.agent = 'Please select an agent.'
      if (splitEmails(emails).length === 0)
        errs.emails = 'At least one email address is required.'
      else {
        const bad = invalidEmails(emails)
        if (bad.length) errs.emails = `Invalid email: ${bad.join(', ')}`
      }
    }
    setErrors(errs)
    if (Object.keys(errs).length) return
    onSubmit({
      agent: unassigned ? null : agent,
      amount: n,
      emails: unassigned ? [] : splitEmails(emails),
    })
  }

  return (
    <form onSubmit={submit} className='grid gap-4'>
      <DialogHeader>
        <DialogTitle>Generate AWB</DialogTitle>
        <DialogDescription>
          AWB numbers are generated sequentially (prefix + 7-digit serial +
          check digit).
        </DialogDescription>
      </DialogHeader>

      <div className='flex items-center gap-2'>
        <Checkbox
          id='ga-unassigned'
          checked={unassigned}
          disabled={processing}
          onCheckedChange={(v) => setUnassigned(v === true)}
        />
        <Label htmlFor='ga-unassigned'>
          Unassigned AWB (not linked to any agent)
        </Label>
      </div>

      {!unassigned && (
        <div className='grid gap-1.5'>
          <Label>
            Agent<span className='text-destructive'>*</span>
          </Label>
          <Popover open={comboOpen} onOpenChange={setComboOpen}>
            <PopoverTrigger asChild>
              <Button
                type='button'
                variant='outline'
                role='combobox'
                aria-label='Agent'
                aria-expanded={comboOpen}
                disabled={processing}
                aria-invalid={!!errors.agent}
                className={cn(
                  'w-full justify-between font-normal',
                  !agent && 'text-muted-foreground'
                )}
              >
                <span className='truncate'>
                  {agent?.companyName ?? 'Select agent…'}
                </span>
                <ChevronsUpDown className='size-4 opacity-50' />
              </Button>
            </PopoverTrigger>
            <PopoverContent
              className='w-(--radix-popover-trigger-width) p-0'
              align='start'
            >
              <Command>
                <CommandInput placeholder='Search agent…' />
                <CommandList>
                  <CommandEmpty>No agent found.</CommandEmpty>
                  <CommandGroup>
                    {agents.map((a) => (
                      <CommandItem
                        key={a.id}
                        value={`${a.companyName} ${a.id}`}
                        onSelect={() => {
                          setAgentId(a.id)
                          setComboOpen(false)
                        }}
                      >
                        <Check
                          className={cn(
                            'size-4',
                            a.id === agentId ? 'opacity-100' : 'opacity-0'
                          )}
                        />
                        {a.companyName}
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
          {errors.agent && (
            <p className='text-xs text-destructive'>{errors.agent}</p>
          )}
        </div>
      )}

      <div className='grid gap-1.5'>
        <Label htmlFor='ga-amount'>
          Amount Of AWB (Max {MAX_AWB_GENERATE})
          <span className='text-destructive'>*</span>
        </Label>
        <Input
          id='ga-amount'
          type='number'
          min={1}
          max={MAX_AWB_GENERATE}
          value={amount}
          disabled={processing}
          aria-invalid={!!errors.amount}
          onChange={(e) => setAmount(e.target.value)}
        />
        {errors.amount && (
          <p className='text-xs text-destructive'>{errors.amount}</p>
        )}
      </div>

      {!unassigned && (
        <div className='grid gap-1.5'>
          <Label htmlFor='ga-emails'>
            Email Addresses<span className='text-destructive'>*</span>
          </Label>
          <Input
            id='ga-emails'
            placeholder='agent@example.com; ops@example.com'
            value={emails}
            disabled={processing}
            aria-invalid={!!errors.emails}
            onChange={(e) => setEmails(normalizeEmailInput(e.target.value))}
            onKeyDown={(e) => {
              // Enter / space append a ";" separator (legacy behaviour)
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                setEmails((v) =>
                  v.trim() && !v.trim().endsWith(';') ? `${v.trim()}; ` : v
                )
              }
            }}
          />
          <p className='text-xs text-muted-foreground'>
            Separate addresses with “;”. The AWB list will be emailed once the
            backend is connected — for now you can download it as CSV.
          </p>
          {errors.emails && (
            <p className='text-xs text-destructive'>{errors.emails}</p>
          )}
        </div>
      )}

      <DialogFooter>
        <Button
          type='button'
          variant='outline'
          disabled={processing}
          onClick={onCancel}
        >
          Cancel
        </Button>
        <Button variant='success' type='submit' disabled={processing}>
          {processing ? (
            <>
              <Loader2 className='animate-spin' /> Processing…
            </>
          ) : (
            'Generate'
          )}
        </Button>
      </DialogFooter>
    </form>
  )
}
