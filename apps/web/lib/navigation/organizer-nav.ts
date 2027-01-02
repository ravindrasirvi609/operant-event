import {
  BarChart3,
  BookOpen,
  Building2,
  CalendarClock,
  CalendarDays,
  ClipboardList,
  FileInput,
  FileOutput,
  FormInput,
  Handshake,
  History,
  LayoutDashboard,
  ListChecks,
  Mail,
  Mic2,
  ScanLine,
  Settings,
  ShieldCheck,
  Store,
  Ticket,
  UserCheck,
  UserCog,
  Users,
  WalletCards,
  type LucideIcon,
} from 'lucide-react';
import { PERMISSIONS, type PermissionKey } from '@/lib/api/permissions';

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Active only on this exact address, not on the pages below it. */
  exact?: boolean;
}

export interface NavGroup {
  label: string | null;
  items: NavItem[];
}

/** `needs` is what the page behind the link asks of the API. */
type ConferencePage = { path: string; label: string; icon: LucideIcon; needs?: PermissionKey };

const CONFERENCE_PAGES: { label: string | null; pages: ConferencePage[] }[] = [
  { label: null, pages: [{ path: '', label: 'Overview', icon: LayoutDashboard }] },
  {
    label: 'Submissions',
    pages: [
      { path: '/abstracts', label: 'Abstracts', icon: BookOpen, needs: PERMISSIONS.ABSTRACT_READ },
      { path: '/reviewers', label: 'Reviewers', icon: UserCheck, needs: PERMISSIONS.REVIEWER_MANAGE },
      {
        path: '/review-assignments',
        label: 'Review assignments',
        icon: ClipboardList,
        needs: PERMISSIONS.REVIEW_ASSIGNMENT_MANAGE,
      },
    ],
  },
  {
    label: 'Attendees',
    pages: [
      { path: '/registrations', label: 'Registrants', icon: Users, needs: PERMISSIONS.REGISTRATION_READ },
      { path: '/payments', label: 'Payments', icon: WalletCards, needs: PERMISSIONS.PAYMENT_MANAGE },
      {
        path: '/registration-categories',
        label: 'Registration categories',
        icon: Ticket,
        needs: PERMISSIONS.REGISTRATION_MANAGE,
      },
    ],
  },
  {
    label: 'Programme',
    pages: [
      { path: '/program', label: 'Sessions', icon: CalendarClock, needs: PERMISSIONS.PROGRAM_MANAGE },
      { path: '/speakers', label: 'Speakers', icon: Mic2, needs: PERMISSIONS.PROGRAM_MANAGE },
    ],
  },
  {
    label: 'Event day',
    pages: [
      { path: '/checkins', label: 'Check-ins', icon: ScanLine, needs: PERMISSIONS.CHECKIN_MANAGE },
      { path: '/certificates', label: 'Certificates', icon: ShieldCheck, needs: PERMISSIONS.CERTIFICATE_MANAGE },
    ],
  },
  {
    label: 'Partners',
    pages: [
      { path: '/sponsors', label: 'Sponsors', icon: Handshake, needs: PERMISSIONS.SPONSOR_MANAGE },
      { path: '/exhibitors', label: 'Exhibitors', icon: Store, needs: PERMISSIONS.EXHIBITOR_MANAGE },
    ],
  },
  {
    label: 'Data',
    pages: [
      { path: '/reports', label: 'Reports', icon: BarChart3, needs: PERMISSIONS.REPORT_VIEW },
      { path: '/exports', label: 'Exports', icon: FileOutput, needs: PERMISSIONS.EXPORT_MANAGE },
      { path: '/imports', label: 'Imports', icon: FileInput, needs: PERMISSIONS.IMPORT_MANAGE },
    ],
  },
  {
    label: 'Setup',
    pages: [
      { path: '/settings', label: 'Settings', icon: Settings, needs: PERMISSIONS.CONFERENCE_UPDATE },
      { path: '/tracks', label: 'Tracks', icon: ListChecks, needs: PERMISSIONS.CONFERENCE_UPDATE },
      { path: '/form-builder', label: 'Form builder', icon: FormInput, needs: PERMISSIONS.CONFERENCE_UPDATE },
    ],
  },
];

export const CONFERENCES_ITEM: NavItem = { label: 'Conferences', href: '/', icon: CalendarDays, exact: true };
export const ALL_ORGANIZATIONS_ITEM: NavItem = {
  label: 'All organizations',
  href: '/organizations',
  icon: Building2,
  exact: true,
};

/** The conference's pages the member may open; groups left empty are dropped. */
export function conferenceNav(conferenceId: string, can: (key: PermissionKey) => boolean): NavGroup[] {
  return CONFERENCE_PAGES.map(({ label, pages }) => ({
    label,
    items: pages
      .filter(({ needs }) => !needs || can(needs))
      .map(({ path, label: name, icon }) => ({
        label: name,
        href: `/conferences/${conferenceId}${path}`,
        icon,
        exact: path === '',
      })),
  })).filter(({ items }) => items.length > 0);
}

const ORGANIZATION_PAGES: { path: string; label: string; icon: LucideIcon; needs: PermissionKey }[] = [
  { path: 'members', label: 'Members', icon: Users, needs: PERMISSIONS.ORGANIZATION_MANAGE_MEMBERS },
  { path: 'roles', label: 'Roles', icon: UserCog, needs: PERMISSIONS.ORGANIZATION_MANAGE_ROLES },
  { path: 'email-templates', label: 'Email templates', icon: Mail, needs: PERMISSIONS.EMAIL_TEMPLATE_MANAGE },
  { path: 'audit-log', label: 'Audit log', icon: History, needs: PERMISSIONS.AUDIT_VIEW },
  { path: 'settings', label: 'Organization settings', icon: Settings, needs: PERMISSIONS.ORGANIZATION_UPDATE },
];

export function organizationNav(organizationId: string, can: (key: PermissionKey) => boolean): NavItem[] {
  return ORGANIZATION_PAGES.filter(({ needs }) => can(needs)).map(({ path, label, icon }) => ({
    label,
    href: `/organizations/${organizationId}/${path}`,
    icon,
  }));
}

export function isActiveItem(pathname: string, { href, exact }: NavItem): boolean {
  return pathname === href || (!exact && pathname.startsWith(`${href}/`));
}

export function findActiveItem(pathname: string, items: NavItem[]): NavItem | undefined {
  return items.find((item) => isActiveItem(pathname, item));
}

export function conferenceIdFromPath(pathname: string): string | null {
  const id = /^\/conferences\/([^/]+)/.exec(pathname)?.[1];
  return id && id !== 'new' ? id : null;
}
