import { type ComponentType } from 'react'

/** Widget id (see meta.ts) -> component. Components render a <WidgetCard id=…>. */
export type WidgetComponents = Record<string, ComponentType>
