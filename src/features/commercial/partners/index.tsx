import { useSimulatedLoading } from '@/hooks/use-simulated-loading'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { CommercialPage, TableSkeleton } from '../components/commercial-page'
import { DocumentsTab } from './documents-tab'
import { PartnersTab } from './partners-tab'

/** Commercial > Partners (legacy CustomerCompanies.aspx). */
export function Partners() {
  const loading = useSimulatedLoading('partners', 600)
  return (
    <CommercialPage
      title='Business Partners'
      description='Agents, third parties and interline partners with their mandatory documents.'
    >
      <Card className='py-4'>
        <CardHeader className='px-4'>
          <CardTitle>Agents &amp; Third Parties</CardTitle>
        </CardHeader>
        <CardContent className='px-4'>
          {loading ? (
            <TableSkeleton rows={10} />
          ) : (
            <Tabs defaultValue='partner'>
              <TabsList>
                <TabsTrigger value='partner'>By Partner</TabsTrigger>
                <TabsTrigger value='document'>By Document</TabsTrigger>
              </TabsList>
              <TabsContent value='partner' className='pt-2'>
                <PartnersTab />
              </TabsContent>
              <TabsContent value='document' className='pt-2'>
                <DocumentsTab />
              </TabsContent>
            </Tabs>
          )}
        </CardContent>
      </Card>
    </CommercialPage>
  )
}
