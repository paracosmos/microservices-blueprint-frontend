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
  { title: '대시보드', href: '/', icon: LayoutDashboardIcon },
  { title: '회원', href: MEMBERS_PATH, icon: UsersIcon },
  { title: '약관', href: TERMS_PATH, icon: ScrollTextIcon },
  { title: '게시글', href: POSTS_PATH, icon: NewspaperIcon },
  { title: '댓글', href: COMMENTS_PATH, icon: MessageSquareIcon },
  { title: '파일', href: FILES_PATH, icon: FileIcon },
  { title: '감사 로그', href: AUDIT_PATH, icon: HistoryIcon },
];

/** After the shadcn/ui sidebar-07 block, trimmed to plain links. */
export function AppSidebar() {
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
          <SidebarGroupLabel>관리</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {items.map((item) => (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton
                    tooltip={item.title}
                    render={<Link href={item.href} />}
                  >
                    <item.icon />
                    <span>{item.title}</span>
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
