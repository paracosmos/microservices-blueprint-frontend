import { LayoutDashboardIcon, NewspaperIcon, UsersIcon } from 'lucide-react';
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

const items = [
  { title: 'Dashboard', href: '/', icon: LayoutDashboardIcon },
  { title: 'Members', href: '/members', icon: UsersIcon },
  { title: 'Posts', href: '/posts', icon: NewspaperIcon },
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
          <SidebarGroupLabel>Manage</SidebarGroupLabel>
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
