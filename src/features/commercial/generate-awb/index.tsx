import { useMemo, useState } from 'react'
import { format } from 'date-fns'
import { Download, FilePlus2, Plus, Search, X } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { useSimulatedLoading } from '@/hooks/use-simulated-loading'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { CommercialPage, TableSkeleton } from '../components/commercial-page'
import { formatAwb, makeAwb } from '../data/awb'
import {
  AWB_FREE_UNUSED_STATUSES,
  AWB_UNUSED_STATUSES,
} from '../data/constants'
import { currentUser, nextAwbSerial } from '../data/mock'
import { type AwbRecord } from '../data/schema'
import { useCommercialStore } from '../data/store'
import { clampPage, normalizeText, useDebouncedValue } from '../partners/lib'
import { Pager } from '../partners/ui'
import { GenerateDialog, type GenerateRequest } from './generate-dialog'
import { downloadBatch, type GeneratedBatch } from './lib'
import { NewAgentDialog, type NewAgentValues } from './new-agent-dialog'

const PAGE_SIZE = 15
const PROCESSING_MS = 800

type Row = { id: number; name: string; total: number; unused: number }

/** Commercial > Generate AWB (legacy CustomerCompaniesAWB.aspx). */
export function GenerateAwb() {
  const loading = useSimulatedLoading('generate-awb', 600)
  const partners = useCommercialStore((s) => s.partners)
  const awbs = useCommercialStore((s) => s.awbs)
  const update = useCommercialStore((s) => s.update)

  const [search, setSearch] = useState('')
  const query = normalizeText(useDebouncedValue(search, 350))
  const [page, setPage] = useState(0)
  const [generateOpen, setGenerateOpen] = useState(false)
  const [agentOpen, setAgentOpen] = useState(false)
  const [lastBatch, setLastBatch] = useState<GeneratedBatch | null>(null)

  const agents = useMemo(
    () =>
      partners
        .filter((p) => p.agentType === 1 && !p.deleted)
        .sort((a, b) => a.companyName.localeCompare(b.companyName)),
    [partners]
  )

  const { freeRow, rows } = useMemo(() => {
    const byCompany = new Map<number, { total: number; unused: number }>()
    const free = { total: 0, unused: 0 }
    const unusedAgent: readonly number[] = AWB_UNUSED_STATUSES
    const unusedFree: readonly number[] = AWB_FREE_UNUSED_STATUSES
    for (const a of awbs) {
      // fix: the free pool is "not assigned", not BlockedForCompany = ''
      if (!a.assigned || a.companyId === null) {
        free.total++
        if (unusedFree.includes(a.status)) free.unused++
        continue
      }
      const c = byCompany.get(a.companyId) ?? { total: 0, unused: 0 }
      c.total++
      if (unusedAgent.includes(a.status)) c.unused++
      byCompany.set(a.companyId, c)
    }
    const list: Row[] = agents
      .filter((a) => !query || normalizeText(a.companyName).includes(query))
      .map((a) => ({
        id: a.id,
        name: a.companyName,
        total: byCompany.get(a.id)?.total ?? 0,
        unused: byCompany.get(a.id)?.unused ?? 0,
      }))
    return { freeRow: { id: 0, name: 'FREE COMPANY', ...free }, rows: list }
  }, [awbs, agents, query])

  const current = clampPage(page, rows.length, PAGE_SIZE)
  const pageRows = rows.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE)

  const generate = async ({ agent, amount, emails }: GenerateRequest) => {
    await new Promise((r) => setTimeout(r, PROCESSING_MS))
    const date = format(new Date(), 'dd-MMM-yy')
    const records: AwbRecord[] = Array.from({ length: amount }, () => ({
      awb: makeAwb(nextAwbSerial()),
      dateGenerated: date,
      assigned: agent !== null,
      companyId: agent?.id ?? null,
      companyName: agent?.companyName ?? '',
      status: agent ? 100 : 0,
      usedBookingId: null,
      updatedBy: currentUser.name,
    }))
    update((s) => ({ awbs: [...s.awbs, ...records] }))
    const batch: GeneratedBatch = {
      awbs: records.map((r) => r.awb),
      companyName: agent?.companyName ?? '',
      assigned: agent !== null,
      emails,
    }
    setLastBatch(batch)
    toast.success(
      agent
        ? `Successfully generated ${amount} AWB for ${agent.companyName}.`
        : `Successfully generated ${amount} unassigned AWB.`,
      {
        action: { label: 'Download CSV', onClick: () => downloadBatch(batch) },
      }
    )
  }

  const addAgent = (v: NewAgentValues) => {
    update((s) => ({
      partners: [
        ...s.partners,
        {
          ...v,
          id: Math.max(0, ...s.partners.map((p) => p.id)) + 1,
          agentType: 1,
          remarks: '',
          // fix: legacy CreateAgent didn't store the department
          departmentId: currentUser.departmentId,
          deleted: false,
          documents: [],
        },
      ],
    }))
    toast.success(`Agent "${v.companyName}" created.`)
  }

  return (
    <CommercialPage
      title='Customer Companies AWB'
      description='Generate AWB number stock for agents or the unassigned pool.'
    >
      {lastBatch && (
        <Alert>
          <FilePlus2 />
          <AlertTitle>
            {lastBatch.awbs.length} AWB generated
            {lastBatch.assigned
              ? ` for ${lastBatch.companyName}`
              : ' (unassigned)'}
            : {formatAwb(lastBatch.awbs[0])}
            {lastBatch.awbs.length > 1 &&
              ` … ${formatAwb(lastBatch.awbs[lastBatch.awbs.length - 1])}`}
          </AlertTitle>
          <AlertDescription>
            <p>
              {lastBatch.emails.length
                ? `The list will be emailed to ${lastBatch.emails.join('; ')} once the backend is connected.`
                : 'The list will be emailed to the system contacts once the backend is connected.'}
            </p>
            <div className='mt-2 flex gap-2'>
              <Button
                size='sm'
                variant='outline'
                onClick={() => downloadBatch(lastBatch)}
              >
                <Download /> Download CSV
              </Button>
              <Button
                size='sm'
                variant='ghost'
                aria-label='Dismiss'
                onClick={() => setLastBatch(null)}
              >
                <X /> Dismiss
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      )}

      <Card className='py-4'>
        <CardHeader className='px-4'>
          <CardTitle>List of Agent AWB</CardTitle>
        </CardHeader>
        <CardContent className='flex flex-col gap-4 px-4'>
          {loading ? (
            <TableSkeleton rows={10} />
          ) : (
            <>
              <div className='flex flex-wrap items-center gap-2'>
                <div className='relative'>
                  <Search className='absolute top-2.5 left-2.5 size-4 text-muted-foreground' />
                  <Input
                    aria-label='Search agent'
                    placeholder='Search agent company…'
                    className='w-72 ps-8'
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value)
                      setPage(0)
                    }}
                  />
                </div>
                <div className='ms-auto flex gap-2'>
                  <Button onClick={() => setGenerateOpen(true)}>
                    <FilePlus2 /> Generate AWB
                  </Button>
                  <Button variant='outline' onClick={() => setAgentOpen(true)}>
                    <Plus /> New Agent
                  </Button>
                </div>
              </div>

              <div className='overflow-x-auto rounded-md border'>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Company Name</TableHead>
                      <TableHead className='w-48 text-center'>
                        Total AWB Created
                      </TableHead>
                      <TableHead className='w-48 text-center'>
                        Total Unused AWB
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {[freeRow, ...pageRows].map((r) => {
                      const free = r.id === 0
                      return (
                        <TableRow
                          key={r.id}
                          data-testid={free ? 'free-row' : 'agent-row'}
                          className={cn(free && 'font-bold hover:bg-[#fff3c4]')}
                          style={
                            free
                              ? { backgroundColor: '#fffbea', color: '#000' }
                              : undefined
                          }
                        >
                          <TableCell>{r.name}</TableCell>
                          <TableCell className='text-center' data-col='total'>
                            {r.total}
                          </TableCell>
                          <TableCell className='text-center' data-col='unused'>
                            {r.unused}
                          </TableCell>
                        </TableRow>
                      )
                    })}
                    {pageRows.length === 0 && (
                      <TableRow>
                        <TableCell
                          colSpan={3}
                          className='h-16 text-center text-muted-foreground'
                        >
                          No agents found.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>

              <Pager
                page={current}
                pageSize={PAGE_SIZE}
                total={rows.length}
                noun='agents'
                onPageChange={setPage}
              />
            </>
          )}
        </CardContent>
      </Card>

      <GenerateDialog
        open={generateOpen}
        onOpenChange={setGenerateOpen}
        agents={agents}
        onGenerate={generate}
      />
      <NewAgentDialog
        open={agentOpen}
        onOpenChange={setAgentOpen}
        existingNames={agents.map((a) => a.companyName.toUpperCase())}
        onSave={addAgent}
      />
    </CommercialPage>
  )
}
