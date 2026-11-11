import { useMemo, useState } from 'react'
import { format } from 'date-fns'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { useSimulatedLoading } from '@/hooks/use-simulated-loading'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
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
import { Switch } from '@/components/ui/switch'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { rowActionsGrid } from '@/components/row-actions'
import { SkedPage } from '../components/sked-page'
import { TableSkeleton } from '../components/sked-skeleton'
import {
  airlines,
  currentUser,
  type FlightRequest,
  initialRequests,
  type RequestStatus,
  requestStatuses,
  type RequestType,
  requestTypes,
  statusStyles,
} from './data'

const ALL = 'ALL'

export function RequestForFlight() {
  const initialLoading = useSimulatedLoading('requests', 600)
  const [requests, setRequests] = useState(initialRequests)
  const [airline, setAirline] = useState<string>(ALL)
  const [reqType, setReqType] = useState<string>(ALL)
  const [archived, setArchived] = useState(false)
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<FlightRequest | null>(null)
  const [deleting, setDeleting] = useState<FlightRequest | null>(null)

  const perm = currentUser.permission

  const rows = useMemo(
    () =>
      requests.filter(
        (r) =>
          (airline === ALL || r.airlineCode === airline) &&
          (reqType === ALL || r.typeOfReq === reqType) &&
          (archived ? r.status === 'ARCHIVED' : r.status !== 'ARCHIVED')
      ),
    [requests, airline, reqType, archived]
  )

  const isOwn = (r: FlightRequest) => r.requestorId === currentUser.id
  const canEdit = (r: FlightRequest) =>
    perm >= 2 || (isOwn(r) && r.status === 'NEW')
  const canSeeRevenue = (r: FlightRequest) => perm >= 3 || isOwn(r)

  return (
    <SkedPage title='Schedule Request'>
      <Card className='py-4'>
        <CardHeader className='px-4'>
          <div className='flex flex-wrap items-start justify-between gap-2'>
            <div className='grid gap-1'>
              <CardTitle>List of Requests</CardTitle>
              <CardDescription>
                Any request for new flight route shall be requested at least 2
                weeks in advance (min of 72 hrs) prior departure for Flight
                Schedule team to process.
              </CardDescription>
            </div>
            <Button variant='success' onClick={() => setAdding(true)}>
              <Plus /> New Request
            </Button>
          </div>
        </CardHeader>
        <CardContent className='flex flex-col gap-4 px-4'>
          <div className='flex flex-wrap items-end gap-4'>
            <div className='grid gap-1.5'>
              <Label>Airline</Label>
              <Select value={airline} onValueChange={setAirline}>
                <SelectTrigger className='w-32'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>ALL</SelectItem>
                  {airlines.map((a) => (
                    <SelectItem key={a.value} value={a.value}>
                      {a.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className='grid gap-1.5'>
              <Label>Request Type</Label>
              <Select value={reqType} onValueChange={setReqType}>
                <SelectTrigger className='w-44'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>ALL</SelectItem>
                  {requestTypes.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {perm >= 2 && (
              <div className='flex h-9 items-center gap-2'>
                <Switch
                  id='archived'
                  checked={archived}
                  onCheckedChange={setArchived}
                />
                <Label htmlFor='archived'>Archived</Label>
              </div>
            )}
          </div>

          {initialLoading ? (
            <TableSkeleton rows={6} withToolbar={false} />
          ) : (
            <>
              <div className='max-h-[560px] overflow-auto rounded-md border'>
                <Table>
                  <TableHeader className='sticky top-0 z-10'>
                    <TableRow>
                      <TableHead className='w-px text-center'>Action</TableHead>
                      <TableHead>Requested On (UTC)</TableHead>
                      <TableHead>Airline</TableHead>
                      <TableHead>Customer</TableHead>
                      <TableHead>Routing</TableHead>
                      <TableHead>Est Rev (eg.USD10k)</TableHead>
                      <TableHead>Requestor Remarks</TableHead>
                      <TableHead>Status Remarks</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.length === 0 && (
                      <TableRow>
                        <TableCell
                          colSpan={9}
                          className='h-24 text-center text-muted-foreground'
                        >
                          No requests.
                        </TableCell>
                      </TableRow>
                    )}
                    {rows.map((r) => (
                      <TableRow key={r.id} className='align-top'>
                        <TableCell className='w-px border-e'>
                          <div className={rowActionsGrid}>
                            {canEdit(r) && (
                              <div className='flex gap-1'>
                                <Button
                                  size='icon'
                                  variant='ghost'
                                  className='size-7 text-orange-500'
                                  onClick={() => setEditing(r)}
                                  aria-label='Edit'
                                >
                                  <Pencil />
                                </Button>
                                <Button
                                  size='icon'
                                  variant='ghost'
                                  className='size-7 text-destructive'
                                  onClick={() => setDeleting(r)}
                                  aria-label='Delete'
                                >
                                  <Trash2 />
                                </Button>
                              </div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className='text-xs whitespace-nowrap'>
                          <div>Date: {r.utcReqDate}</div>
                          <div className='text-muted-foreground'>
                            From: {r.requestorName}
                          </div>
                        </TableCell>
                        <TableCell>{r.airlineCode}</TableCell>
                        <TableCell>
                          <Stacked
                            items={[
                              ['Customer', r.customer],
                              ['Description', r.description],
                              ['Req Type', r.typeOfReq],
                              ['Tonnage', r.tonnage],
                            ]}
                          />
                        </TableCell>
                        <TableCell>
                          <Stacked
                            items={[
                              ['Routing', r.routing],
                              ['Day/Date', r.prefDate],
                              ['Block Time', r.blockTime],
                              ['A/C', r.prefAC],
                            ]}
                          />
                        </TableCell>
                        <TableCell>
                          {canSeeRevenue(r) ? r.estRevenue : ''}
                        </TableCell>
                        <TableCell className='max-w-48 text-xs whitespace-normal'>
                          {r.requestRemarks}
                        </TableCell>
                        <TableCell className='max-w-48 text-xs whitespace-normal'>
                          {r.statusRemarks}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant='outline'
                            className={cn(statusStyles[r.status])}
                          >
                            {r.status}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <AddRequestDialog
        open={adding}
        onOpenChange={setAdding}
        onSubmit={(data) => {
          setRequests((prev) => [
            {
              ...data,
              id: Math.max(...prev.map((p) => p.id)) + 1,
              utcReqDate: format(new Date(), 'dd-MMM-yy HH:mm'),
              requestorId: currentUser.id,
              requestorName: currentUser.name,
              requestorEmail: currentUser.email,
              statusRemarks: '',
              status: 'NEW',
            },
            ...prev,
          ])
          toast.success('Request submitted', {
            description:
              'Notification email "MYCBS - New Flight Sked Request" queued.',
          })
        }}
      />

      <EditStatusDialog
        request={editing}
        onOpenChange={(o) => !o && setEditing(null)}
        onSubmit={(status, statusRemarks) => {
          if (!editing) return
          setRequests((prev) =>
            prev.map((p) =>
              p.id === editing.id ? { ...p, status, statusRemarks } : p
            )
          )
          if (status !== 'ARCHIVED') {
            toast.success('Request updated', {
              description: `Notification email "MYCBS - Flight Sked Request Update - (${status})" queued.`,
            })
          } else {
            toast.success('Request archived')
          }
          setEditing(null)
        }}
      />

      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        destructive
        title='Delete request'
        desc='You are about to DELETE this REQUEST. Double Confirm?'
        confirmText='Delete'
        handleConfirm={() => {
          setRequests((prev) => prev.filter((p) => p.id !== deleting?.id))
          setDeleting(null)
          toast.success('Request deleted')
        }}
      />
    </SkedPage>
  )
}

function Stacked({ items }: { items: [string, string][] }) {
  return (
    <dl className='grid grid-cols-[auto_1fr] gap-x-2 text-xs'>
      {items.map(([k, v]) => (
        <div key={k} className='contents'>
          <dt className='text-muted-foreground'>{k}</dt>
          <dd className='font-medium'>{v}</dd>
        </div>
      ))}
    </dl>
  )
}

type NewRequest = Pick<
  FlightRequest,
  | 'airlineCode'
  | 'customer'
  | 'description'
  | 'typeOfReq'
  | 'tonnage'
  | 'routing'
  | 'prefDate'
  | 'blockTime'
  | 'prefAC'
  | 'estRevenue'
  | 'requestRemarks'
>

const emptyRequest: NewRequest = {
  airlineCode: '3Y',
  customer: '',
  description: '',
  typeOfReq: 'NEW CHARTER',
  tonnage: '',
  routing: '',
  prefDate: '',
  blockTime: '',
  prefAC: '',
  estRevenue: '',
  requestRemarks: '',
}

function AddRequestDialog({
  open,
  onOpenChange,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (data: NewRequest) => void
}) {
  const [form, setForm] = useState<NewRequest>(emptyRequest)
  const set = (key: keyof NewRequest) => (value: string) =>
    setForm((f) => ({ ...f, [key]: value }))

  const textFields: [keyof NewRequest, string][] = [
    ['customer', 'Customer'],
    ['description', 'Description'],
    ['tonnage', 'Tonnage'],
    ['routing', 'Routing'],
    ['prefDate', 'Day/Date'],
    ['blockTime', 'Block Time'],
    ['prefAC', 'A/C'],
    ['estRevenue', 'Est Rev (eg.USD10k)'],
  ]

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) setForm(emptyRequest)
        onOpenChange(o)
      }}
    >
      <DialogContent className='sm:max-w-2xl'>
        <DialogHeader>
          <DialogTitle>New Flight Request</DialogTitle>
          <DialogDescription>
            Submit a new charter / ad hoc flight or a cancellation request.
          </DialogDescription>
        </DialogHeader>
        <form
          id='flight-request-form'
          className='grid gap-4 sm:grid-cols-2'
          onSubmit={(e) => {
            e.preventDefault()
            onSubmit(form)
            setForm(emptyRequest)
            onOpenChange(false)
          }}
        >
          <div className='grid gap-1.5'>
            <Label>Airline</Label>
            <Select value={form.airlineCode} onValueChange={set('airlineCode')}>
              <SelectTrigger className='w-full'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {airlines.map((a) => (
                  <SelectItem key={a.value} value={a.value}>
                    {a.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className='grid gap-1.5'>
            <Label>Req Type</Label>
            <Select
              value={form.typeOfReq}
              onValueChange={(v) => set('typeOfReq')(v as RequestType)}
            >
              <SelectTrigger className='w-full'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {requestTypes.map((t) => (
                  <SelectItem key={t} value={t}>
                    {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {textFields.map(([key, label]) => (
            <div key={key} className='grid gap-1.5'>
              <Label htmlFor={`req-${key}`}>{label}</Label>
              <Input
                id={`req-${key}`}
                value={form[key]}
                onChange={(e) => set(key)(e.target.value)}
              />
            </div>
          ))}
          <div className='grid gap-1.5 sm:col-span-2'>
            <Label htmlFor='req-remarks'>Requestor Remarks</Label>
            <Textarea
              id='req-remarks'
              value={form.requestRemarks}
              onChange={(e) => set('requestRemarks')(e.target.value)}
            />
          </div>
        </form>
        <DialogFooter>
          <Button variant='outline' onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button variant='success' type='submit' form='flight-request-form'>
            Submit
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function EditStatusDialog({
  request,
  onOpenChange,
  onSubmit,
}: {
  request: FlightRequest | null
  onOpenChange: (open: boolean) => void
  onSubmit: (status: RequestStatus, remarks: string) => void
}) {
  return (
    <Dialog open={!!request} onOpenChange={onOpenChange}>
      <DialogContent>
        {request && (
          <EditStatusForm
            key={request.id}
            request={request}
            onCancel={() => onOpenChange(false)}
            onSubmit={onSubmit}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function EditStatusForm({
  request,
  onCancel,
  onSubmit,
}: {
  request: FlightRequest
  onCancel: () => void
  onSubmit: (status: RequestStatus, remarks: string) => void
}) {
  const [status, setStatus] = useState<RequestStatus>(request.status)
  const [remarks, setRemarks] = useState(request.statusRemarks)
  return (
    <>
      <DialogHeader>
        <DialogTitle>Update Request #{request.id}</DialogTitle>
        <DialogDescription>
          {request.customer} · {request.routing} · {request.typeOfReq}
        </DialogDescription>
      </DialogHeader>
      <div className='grid gap-4'>
        <div className='grid gap-1.5'>
          <Label>Status</Label>
          <Select
            value={status}
            onValueChange={(v) => setStatus(v as RequestStatus)}
          >
            <SelectTrigger className='w-full'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {requestStatuses.map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className='grid gap-1.5'>
          <Label htmlFor='status-remarks'>Status Remarks</Label>
          <Textarea
            id='status-remarks'
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
          />
        </div>
      </div>
      <DialogFooter>
        <Button variant='outline' onClick={onCancel}>
          Cancel
        </Button>
        <Button variant='success' onClick={() => onSubmit(status, remarks)}>
          Save
        </Button>
      </DialogFooter>
    </>
  )
}
