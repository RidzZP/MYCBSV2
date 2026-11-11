import { createFileRoute } from '@tanstack/react-router'
import { CheckAwb } from '@/features/references/check-awb'

export const Route = createFileRoute('/_authenticated/references/check-awb')({
  component: CheckAwb,
})
