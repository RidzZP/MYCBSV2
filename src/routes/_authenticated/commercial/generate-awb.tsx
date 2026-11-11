import { createFileRoute } from '@tanstack/react-router'
import { GenerateAwb } from '@/features/commercial/generate-awb'

export const Route = createFileRoute('/_authenticated/commercial/generate-awb')(
  {
    component: GenerateAwb,
  }
)
