import { createFileRoute } from '@tanstack/react-router'
import { OperationLists } from '@/features/references/operation-lists'

export const Route = createFileRoute(
  '/_authenticated/references/operation-lists'
)({
  component: OperationLists,
})
