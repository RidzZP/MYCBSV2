import { createFileRoute } from '@tanstack/react-router'
import { PartsReport } from '@/features/technics/parts-report'

export const Route = createFileRoute('/_authenticated/technics/parts-report')({
  component: PartsReport,
})
