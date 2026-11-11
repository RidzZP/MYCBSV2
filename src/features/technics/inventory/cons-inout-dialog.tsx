import { useMemo, useState } from 'react'
import { ArrowDownToLine, ArrowUpFromLine, Send } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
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
import { Textarea } from '@/components/ui/textarea'
import { Field } from '../components/field'
import { type Errors } from '../components/lib'
import { SearchSelect } from '../components/ui'
import { aircraftRegs } from '../data/mock'
import { useTechnicsAccess, useTechnicsStore } from '../data/store'
import { issueOut, stockIn, todayIso } from './lib'

type Mode = 'IN' | 'OUT'

/** modalConsInOut — consumable Parts In (stock in) / Parts Out (issue). */
export function ConsInOutDialog({ onClose }: { onClose: () => void }) {
  const { can, canUseStation } = useTechnicsAccess()
  const parts = useTechnicsStore((s) => s.parts)
  const masterParts = useTechnicsStore((s) => s.masterParts)
  const stations = useTechnicsStore((s) => s.stations)
  const mains = useTechnicsStore((s) => s.mainLocations)
  const subs = useTechnicsStore((s) => s.subLocations)
  const vendors = useTechnicsStore((s) => s.vendors)
  const staff = useTechnicsStore((s) => s.staff)
  const update = useTechnicsStore((s) => s.update)

  const canIn = can('TECHNICS.INVENTORY.STOCK_IN')
  const canOut = can('TECHNICS.INVENTORY.ISSUE_CONSUMABLE')
  const [mode, setMode] = useState<Mode>(canIn ? 'IN' : 'OUT')
  const [partNbr, setPartNbr] = useState('')
  const [stockId, setStockId] = useState('')
  const [qty, setQty] = useState<number>(NaN)
  const [vendorId, setVendorId] = useState('')
  const [remarks, setRemarks] = useState('')
  const [ac, setAc] = useState('')
  const [date, setDate] = useState(todayIso())
  const [by, setBy] = useState('')
  const [errors, setErrors] = useState<Errors>({})

  // stock rows the user may act on (registered locations of each consumable)
  const rows = useMemo(
    () =>
      parts.filter(
        (p) =>
          p.type === 'CON' &&
          !p.unused &&
          !p.pendingRelocate &&
          canUseStation(p.stationId)
      ),
    [parts, canUseStation]
  )
  const partOptions = [...new Set(rows.map((r) => r.partNbr))]
    .sort()
    .map((pn) => ({
      value: pn,
      label: pn,
      hint: masterParts.find((m) => m.partNbr === pn)?.name,
    }))
  const name = (list: { id: string; name: string }[], id: string) =>
    list.find((x) => x.id === id)?.name ?? '-'
  const locOptions = rows
    .filter((r) => r.partNbr === partNbr)
    .map((r) => ({
      value: r.id,
      label: [
        name(stations, r.stationId),
        name(mains, r.mainLocationId),
        r.subLocationId ? name(subs, r.subLocationId) : '',
      ]
        .filter(Boolean)
        .join(' › '),
      hint: `Qty ${r.qty}`,
    }))
  const stock = rows.find((r) => r.id === stockId)

  const submit = () => {
    const e: Errors = {}
    if (!partNbr) e.partNbr = 'Select a consumable part.'
    if (!stock) e.stockId = 'Select the stock location.'
    if (!Number.isInteger(qty) || qty < 1)
      e.qty = 'Quantity must be at least 1.'
    else if (mode === 'OUT' && stock && qty > stock.qty)
      e.qty = `Only ${stock.qty} available at this location.`
    if (mode === 'OUT') {
      if (!ac) e.ac = 'Aircraft is required.'
      if (!date) e.date = 'Used Date is required.'
    }
    setErrors(e)
    if (Object.keys(e).length || !stock) return
    update(
      mode === 'IN'
        ? stockIn(stock, qty, vendorId, remarks.trim())
        : issueOut(stock, ac, qty, date, by, remarks.trim())
    )
    toast.success(
      mode === 'IN'
        ? `+${qty} ${partNbr} received`
        : `${qty} ${partNbr} issued to ${ac}`
    )
    onClose()
  }

  const modeButton = (
    m: Mode,
    label: string,
    icon: React.ReactNode,
    enabled: boolean
  ) => (
    <button
      type='button'
      disabled={!enabled}
      onClick={() => setMode(m)}
      className={cn(
        'flex flex-1 items-center gap-2 rounded-md border px-4 py-3 text-sm font-semibold transition-colors disabled:opacity-50',
        mode === m ? 'border-primary bg-primary/10' : 'hover:bg-muted'
      )}
    >
      {icon}
      {label}
    </button>
  )

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className='max-h-[90vh] overflow-y-auto sm:max-w-2xl'>
        <DialogHeader>
          <DialogTitle>Consumable Parts In / Out</DialogTitle>
          <DialogDescription>
            Receive stock into a registered location, or issue it to an
            aircraft.
          </DialogDescription>
        </DialogHeader>
        <div className='flex gap-3'>
          {modeButton(
            'IN',
            'Parts In',
            <ArrowDownToLine className='size-4' />,
            canIn
          )}
          {modeButton(
            'OUT',
            'Parts Out',
            <ArrowUpFromLine className='size-4' />,
            canOut
          )}
        </div>
        <div className='grid gap-3 sm:grid-cols-2'>
          <Field
            label='Selected Consumable Part'
            required
            error={errors.partNbr}
          >
            <SearchSelect
              value={partNbr}
              onChange={(v) => {
                setPartNbr(v)
                setStockId('')
              }}
              placeholder='-- Select Consumable Part --'
              options={partOptions}
            />
          </Field>
          <Field
            label='Station › Main › Sub Location'
            required
            error={errors.stockId}
          >
            <SearchSelect
              value={stockId}
              onChange={setStockId}
              disabled={!partNbr}
              placeholder={
                partNbr ? '-- Select Location --' : 'Select Part First'
              }
              options={locOptions}
            />
          </Field>
        </div>
        {stock && (
          <dl className='grid grid-cols-2 gap-3 rounded-md border bg-muted/40 p-3 text-sm'>
            <div>
              <dt className='text-xs text-muted-foreground uppercase'>
                Part Number
              </dt>
              <dd className='font-semibold'>{stock.partNbr}</dd>
            </div>
            <div>
              <dt className='text-xs text-muted-foreground uppercase'>
                Current Available Stock
              </dt>
              <dd className='font-semibold'>{stock.qty}</dd>
            </div>
            <div>
              <dt className='text-xs text-muted-foreground uppercase'>
                Part Name
              </dt>
              <dd>
                {masterParts.find((m) => m.partNbr === stock.partNbr)?.name}
              </dd>
            </div>
            <div>
              <dt className='text-xs text-muted-foreground uppercase'>
                Current Location
              </dt>
              <dd>{locOptions.find((o) => o.value === stock.id)?.label}</dd>
            </div>
          </dl>
        )}
        {mode === 'IN' ? (
          <div className='grid gap-3 sm:grid-cols-2'>
            <Field
              label='Quantity'
              required
              htmlFor='io-qty'
              error={errors.qty}
            >
              <Input
                id='io-qty'
                type='number'
                min={1}
                placeholder='e.g. 25'
                value={Number.isNaN(qty) ? '' : qty}
                onChange={(e) =>
                  setQty(
                    e.target.value === ''
                      ? NaN
                      : Math.trunc(Number(e.target.value))
                  )
                }
              />
            </Field>
            <Field label='Vendor / Supplier'>
              <SearchSelect
                value={vendorId}
                onChange={setVendorId}
                allLabel='(optional)'
                options={vendors
                  .filter((v) => v.status === 'ACTIVE')
                  .map((v) => ({ value: v.id, label: v.name }))}
              />
            </Field>
            <Field
              label='Remarks'
              htmlFor='io-in-remarks'
              className='sm:col-span-2'
            >
              <Textarea
                id='io-in-remarks'
                rows={2}
                placeholder='Enter receipt / stock in remarks (e.g. PO Receipt, stock replenishment)...'
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
              />
            </Field>
          </div>
        ) : (
          <div className='grid gap-3 sm:grid-cols-2'>
            <Field label='Aircraft (Tail Number)' required error={errors.ac}>
              <SearchSelect
                value={ac}
                onChange={setAc}
                placeholder='-- Select Aircraft --'
                options={aircraftRegs.map((r) => ({ value: r, label: r }))}
              />
            </Field>
            <Field
              label='Quantity to Use'
              required
              htmlFor='io-qty'
              error={errors.qty}
              hint={
                stock
                  ? `Remaining stock after issue: ${stock.qty - (Number.isNaN(qty) ? 0 : qty)}`
                  : undefined
              }
            >
              <Input
                id='io-qty'
                type='number'
                min={1}
                placeholder='e.g. 10'
                value={Number.isNaN(qty) ? '' : qty}
                onChange={(e) =>
                  setQty(
                    e.target.value === ''
                      ? NaN
                      : Math.trunc(Number(e.target.value))
                  )
                }
              />
            </Field>
            <Field
              label='Used Date'
              required
              htmlFor='io-date'
              error={errors.date}
            >
              <Input
                id='io-date'
                type='date'
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </Field>
            <Field label='Used By Staff / Engineer'>
              <SearchSelect
                value={by}
                onChange={setBy}
                allLabel='(none)'
                options={staff.map((s) => ({
                  value: s.name,
                  label: s.name,
                  hint: s.designation,
                }))}
              />
            </Field>
            <Field
              label='Remarks'
              htmlFor='io-out-remarks'
              className='sm:col-span-2'
            >
              <Textarea
                id='io-out-remarks'
                rows={2}
                placeholder='e.g. Fastener replacement...'
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
              />
            </Field>
          </div>
        )}
        <DialogFooter>
          <Button variant='outline' onClick={onClose}>
            Cancel
          </Button>
          <Button variant='success' onClick={submit}>
            <Send /> Submit Transaction
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
