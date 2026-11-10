import { createFileRoute } from '@tanstack/react-router'
import { AwbStatus } from '@/features/commercial/awb-status'

export const Route = createFileRoute('/_authenticated/commercial/awb-status')({
  component: AwbStatus,
})
