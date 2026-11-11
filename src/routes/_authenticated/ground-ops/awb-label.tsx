import { createFileRoute } from '@tanstack/react-router'
import { AwbLabel } from '@/features/ground-ops/awb-label'

export const Route = createFileRoute('/_authenticated/ground-ops/awb-label')({
  component: AwbLabel,
})
