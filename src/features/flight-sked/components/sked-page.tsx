import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'

type SkedPageProps = {
  title: string
  /** @deprecated kept for call-site compatibility; not rendered */
  description?: string
  actions?: React.ReactNode
  children: React.ReactNode
}

export function SkedPage({ title, actions, children }: SkedPageProps) {
  return (
    <>
      <Header fixed>
        <Search className='me-auto' />
        <ThemeSwitch />
        <ConfigDrawer />
        <ProfileDropdown />
      </Header>

      <Main fluid className='flex flex-1 flex-col gap-4 sm:gap-6'>
        <div className='flex flex-wrap items-end justify-between gap-2'>
          {/* description is intentionally not rendered (titles only) */}
          <h2 className='text-2xl font-bold tracking-tight'>{title}</h2>
          {actions}
        </div>
        {children}
      </Main>
    </>
  )
}
