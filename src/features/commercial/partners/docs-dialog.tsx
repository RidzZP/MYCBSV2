import { Eye } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { rowActionsGrid } from '@/components/row-actions'
import { agentTypeName } from '../data/constants'
import { type Partner, type PartnerDocument } from '../data/schema'
import { fmtDate } from './lib'
import { DocStatusBadge } from './ui'

/** Legacy GetDocumentFileUrl returns a 15-minute storage link. */
function viewDocumentFile(doc: PartnerDocument) {
  toast.info(`Opening ${doc.documentNumber}`, {
    description:
      'A temporary link (valid 15 minutes) will be issued once the storage backend is connected.',
  })
}

export function ViewFileButton({ doc }: { doc: PartnerDocument }) {
  if (!doc.hasFile) return <span className='text-muted-foreground'>-</span>
  return (
    <Button
      variant='ghost'
      size='icon'
      className='size-8 text-sky-600 dark:text-sky-400'
      aria-label={`View file ${doc.documentNumber}`}
      onClick={() => viewDocumentFile(doc)}
    >
      <Eye />
    </Button>
  )
}

export function DocsDialog({
  partner,
  onOpenChange,
}: {
  partner: Partner | null
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={!!partner} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-4xl'>
        <DialogHeader>
          <DialogTitle>Documents — {partner?.companyName}</DialogTitle>
          <DialogDescription>
            {partner && agentTypeName(partner.agentType)} · maintained by Legal
            (read-only)
          </DialogDescription>
        </DialogHeader>
        {partner && partner.documents.length === 0 ? (
          <p className='py-6 text-center text-sm text-muted-foreground'>
            Legal has not input any documents for this partner yet.
          </p>
        ) : (
          <div className='overflow-x-auto rounded-md border'>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className='w-px text-center'>Action</TableHead>
                  <TableHead className='w-10'>#</TableHead>
                  <TableHead>Document Type</TableHead>
                  <TableHead>Document Number</TableHead>
                  <TableHead>Issue Date</TableHead>
                  <TableHead>Expiry Date</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {partner?.documents.map((d, i) => (
                  <TableRow key={d.id}>
                    <TableCell className='w-px border-e'>
                      <div className={rowActionsGrid}>
                        <ViewFileButton doc={d} />
                      </div>
                    </TableCell>
                    <TableCell>{i + 1}</TableCell>
                    <TableCell>{d.documentType}</TableCell>
                    <TableCell className='font-mono text-xs'>
                      {d.documentNumber}
                    </TableCell>
                    <TableCell>{fmtDate(d.issueDate)}</TableCell>
                    <TableCell>
                      {d.openEnded ? 'Open ended' : fmtDate(d.expiryDate)}
                    </TableCell>
                    <TableCell>
                      <DocStatusBadge doc={d} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
