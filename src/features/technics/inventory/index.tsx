import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { CommercialPage as Page } from '@/features/commercial/components/commercial-page'
import { NoAccess } from '../components/ui'
import { useTechnicsAccess, useTechnicsStore } from '../data/store'
import { type TypeCode, typeCodes } from '../data/types'
import { InventoryTab } from './inventory-tab'

/** EnggWmsRotables.aspx — "Inventory Management" (Rotables / Consumables / Tools). */
export function Inventory() {
  const { can, canUseStation, allStations } = useTechnicsAccess()
  const parts = useTechnicsStore((s) => s.parts)
  const [tab, setTab] = useState<TypeCode>('ROT')

  if (!can('TECHNICS.INVENTORY.VIEW'))
    return (
      <Page title='Inventory Management'>
        <NoAccess feature='Inventory' />
      </Page>
    )

  // GetPendingRelocateRequestCount: all requests for All-Stations users,
  // otherwise those targeting the user's assigned stations
  const pending = parts.filter(
    (p) =>
      !p.unused &&
      p.pendingRelocate &&
      (allStations || canUseStation(p.pendingRelocate.targetStationId))
  )
  const pendingOf = (t: TypeCode) => pending.filter((p) => p.type === t).length

  return (
    <Page
      title='Inventory Management'
      description='Rotables, consumables and tools across stations — relocation, installation and stock movements.'
      actions={
        pending.length > 0 && (
          <Badge
            variant='destructive'
            title='Relocation requests waiting for acceptance'
          >
            {pending.length} pending relocation{pending.length > 1 ? 's' : ''}
          </Badge>
        )
      }
    >
      <Tabs value={tab} onValueChange={(v) => setTab(v as TypeCode)}>
        <TabsList>
          {typeCodes.map((t) => (
            <TabsTrigger key={t.code} value={t.code} className='gap-2'>
              {t.name}
              {pendingOf(t.code) > 0 && (
                <Badge variant='destructive' className='h-5 px-1.5'>
                  {pendingOf(t.code)}
                </Badge>
              )}
            </TabsTrigger>
          ))}
        </TabsList>
        {typeCodes.map((t) => (
          <TabsContent key={t.code} value={t.code} className='mt-2'>
            {tab === t.code && <InventoryTab type={t.code} />}
          </TabsContent>
        ))}
      </Tabs>
    </Page>
  )
}
