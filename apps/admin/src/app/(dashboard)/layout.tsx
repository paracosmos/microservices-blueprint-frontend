import { LocaleSelect } from '@blueprint/app/locale-select';
import { ModeToggle } from '@blueprint/ui/components/mode-toggle';
import { Separator } from '@blueprint/ui/components/separator';
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from '@blueprint/ui/components/sidebar';

import { AppSidebar } from '@/components/app-sidebar';
import { SignOutButton } from '@blueprint/app/sign-out-button';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        <header className="flex h-14 items-center gap-2 border-b px-4">
          <SidebarTrigger />
          <Separator orientation="vertical" className="mr-2 h-4" />
          <div className="ml-auto flex items-center gap-2">
            <SignOutButton />
            <LocaleSelect />
            <ModeToggle />
          </div>
        </header>
        <div className="flex flex-1 flex-col gap-4 p-4">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}
