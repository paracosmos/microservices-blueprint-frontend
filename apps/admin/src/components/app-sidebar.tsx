import {
  FileIcon,
  HistoryIcon,
  LayoutDashboardIcon,
  MessageSquareIcon,
  NewspaperIcon,
  ScrollTextIcon,
  UsersIcon,
} from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { LogoMark } from '@blueprint/ui/components/logo';
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@blueprint/ui/components/sidebar';

import {
  AUDIT_PATH,
  COMMENTS_PATH,
  FILES_PATH,
  MEMBERS_PATH,
  POSTS_PATH,
  TERMS_PATH,
} from '@/lib/routes';

const items = [
  { title: 'dashboard', href: '/', icon: LayoutDashboardIcon },
  { title: 'members', href: MEMBERS_PATH, icon: UsersIcon },
  { title: 'terms', href: TERMS_PATH, icon: ScrollTextIcon },
  { title: 'posts', href: POSTS_PATH, icon: NewspaperIcon },
  { title: 'comments', href: COMMENTS_PATH, icon: MessageSquareIcon },
  { title: 'files', href: FILES_PATH, icon: FileIcon },
  { title: 'audit', href: AUDIT_PATH, icon: HistoryIcon },
] as const;

/** After the shadcn/ui sidebar-07 block, trimmed to plain links. */
export function AppSidebar() {
  const t = useTranslations('pages');
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="flex-row items-center gap-2 p-3 font-heading font-semibold">
        <LogoMark />
        <span className="truncate group-data-[collapsible=icon]:hidden">
          Blueprint Admin
        </span>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>{t('management')}</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {items.map((item) => (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton
                    tooltip={t(item.title)}
                    render={<Link href={item.href} />}
                  >
                    <item.icon />
                    <span>{t(item.title)}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}
