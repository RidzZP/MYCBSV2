import {
  LayoutDashboard,
  Monitor,
  HelpCircle,
  Bell,
  Palette,
  Settings,
  Wrench,
  UserCog,
  Users,
  AudioWaveform,
  Command,
  GalleryVerticalEnd,
  CalendarDays,
  Briefcase,
  Truck,
  Activity,
  Navigation,
  Boxes,
  IdCard,
  LibraryBig,
  BookMarked,
  Shield,
} from 'lucide-react'
import { type SidebarData } from '../types'

export const sidebarData: SidebarData = {
  user: {
    name: 'satnaing',
    email: 'satnaingdev@gmail.com',
    avatar: '/avatars/shadcn.jpg',
  },
  teams: [
    {
      name: 'Shadcn Admin',
      logo: Command,
      plan: 'Vite + ShadcnUI',
    },
    {
      name: 'Acme Inc',
      logo: GalleryVerticalEnd,
      plan: 'Enterprise',
    },
    {
      name: 'Acme Corp.',
      logo: AudioWaveform,
      plan: 'Startup',
    },
  ],
  navGroups: [
    {
      title: 'General',
      items: [
        {
          title: 'Dashboard',
          url: '/',
          icon: LayoutDashboard,
        },
        {
          title: 'Users',
          url: '/users',
          icon: Users,
        },
      ],
    },
    {
      title: 'Operations',
      items: [
        {
          title: 'Flight Sked',
          icon: CalendarDays,
          items: [
            { title: 'Flight Schedule', url: '/flight-sked' },
            { title: 'Draft Sked', url: '/flight-sked/draft' },
            { title: 'Request for Flight', url: '/flight-sked/request' },
            { title: 'Flight Following', url: '/flight-sked/flight-following' },
          ],
        },
        {
          title: 'Commercial',
          icon: Briefcase,
          items: [
            { title: 'Bookings', url: '/commercial/bookings' },
            { title: 'Allotments', url: '/commercial/allotments' },
            { title: 'Post Revenue', url: '/commercial/post-revenue' },
            { title: 'Orphan Bookings', url: '/commercial/orphan-bookings' },
            {
              title: 'Shipment Revenue',
              url: '/commercial/shipment-revenue',
            },
            { title: 'AWB Flt Status', url: '/commercial/awb-status' },
            { title: 'Partners', url: '/commercial/partners' },
            { title: 'Generate AWB', url: '/commercial/generate-awb' },
          ],
        },
        {
          title: 'Flight Ops',
          icon: Activity,
          items: [
            { title: 'Flt Mvmt', url: '/flight-ops/flt-movement' },
            {
              title: 'Flt Mvmt Text Format',
              url: '/flight-ops/flt-movement-text',
            },
            { title: 'eDOR', url: '/flight-ops/e-dor' },
            { title: 'eODR', url: '/flight-ops/e-odr' },
            { title: 'Monthly Report', url: '/flight-ops/monthly-report' },
            { title: 'CPD', url: '/flight-ops/cpd' },
            { title: 'Missing eODR', url: '/flight-ops/missing-eodr' },
          ],
        },
        {
          title: 'Ground Ops',
          icon: Truck,
          items: [{ title: 'AWB Label', url: '/ground-ops/awb-label' }],
        },
        {
          title: 'Dispatcher',
          icon: Navigation,
          items: [
            { title: 'Schedule', url: '/dispatcher/schedule' },
            { title: 'Driver Monitor', url: '/dispatcher/driver-monitor' },
            { title: 'Driver Unit', url: '/dispatcher/driver-units' },
            { title: 'Driver Report', url: '/dispatcher/driver-report' },
            { title: 'Master Units', url: '/dispatcher/units' },
            { title: 'Master Drivers', url: '/dispatcher/drivers' },
            { title: 'Settings', url: '/dispatcher/settings' },
          ],
        },
        {
          title: 'Technics',
          icon: Boxes,
          items: [
            { title: 'Inventory', url: '/technics/inventory' },
            { title: 'Master Parts List', url: '/technics/parts' },
            { title: 'Parts Report', url: '/technics/parts-report' },
            { title: 'Stations', url: '/technics/stations' },
            { title: 'Station Access', url: '/technics/station-access' },
            { title: 'Roles', url: '/technics/roles' },
            { title: 'Status & Condition', url: '/technics/statuses' },
            { title: 'Vendors', url: '/technics/vendors' },
          ],
        },
      ],
    },
    {
      title: 'Company',
      items: [
        {
          title: 'HR',
          icon: IdCard,
          items: [
            { title: 'Staff List', url: '/hr/staff' },
            { title: 'Legal Documents', url: '/hr/legal-documents' },
          ],
        },
        {
          title: 'Library',
          icon: LibraryBig,
          items: [{ title: 'Announcement', url: '/library/announcements' }],
        },
        {
          title: 'References',
          icon: BookMarked,
          items: [
            { title: 'Flt Ops List', url: '/references/flt-ops-list' },
            {
              title: 'New Operation Lists',
              url: '/references/operation-lists',
            },
            { title: 'Check AWB', url: '/references/check-awb' },
            { title: 'Partners', url: '/references/partners' },
            { title: 'Delay Codes', url: '/references/delay-codes' },
            { title: 'Average Fuel Burn', url: '/references/avg-fuel-burn' },
            {
              title: 'Station Ops Hours',
              url: '/references/station-ops-hours',
            },
          ],
        },
        {
          title: 'Admin',
          icon: Shield,
          items: [
            {
              title: 'Access Management',
              url: '/admin/access-management',
            },
            { title: 'Change Password', url: '/admin/change-password' },
          ],
        },
      ],
    },
    {
      title: 'Other',
      items: [
        {
          title: 'Settings',
          icon: Settings,
          items: [
            {
              title: 'Profile',
              url: '/settings',
              icon: UserCog,
            },
            {
              title: 'Account',
              url: '/settings/account',
              icon: Wrench,
            },
            {
              title: 'Appearance',
              url: '/settings/appearance',
              icon: Palette,
            },
            {
              title: 'Notifications',
              url: '/settings/notifications',
              icon: Bell,
            },
            {
              title: 'Display',
              url: '/settings/display',
              icon: Monitor,
            },
          ],
        },
        {
          title: 'Help Center',
          url: '/help-center',
          icon: HelpCircle,
        },
      ],
    },
  ],
}
