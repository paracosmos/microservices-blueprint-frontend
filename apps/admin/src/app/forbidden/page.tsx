import { SignOutButton } from '@blueprint/app/sign-out-button';

export default function ForbiddenPage() {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="font-heading text-2xl font-semibold">No admin access</h1>
      <p className="max-w-sm text-muted-foreground">
        This account is signed in but does not have the admin role.
      </p>
      <SignOutButton />
    </main>
  );
}
