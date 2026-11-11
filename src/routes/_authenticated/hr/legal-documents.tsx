import { createFileRoute } from '@tanstack/react-router'
import { LegalDocuments } from '@/features/hr/legal-documents'

export const Route = createFileRoute('/_authenticated/hr/legal-documents')({
  component: LegalDocuments,
})
