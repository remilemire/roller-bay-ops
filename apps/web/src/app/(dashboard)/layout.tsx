import { DashboardShell } from '@/components/layout/dashboard-shell';
import { WorkspaceLoading } from '@/components/layout/workspace-loading';
import { AuthBoundary } from '@/features/auth/auth-boundary';
import { Suspense, type ReactNode } from 'react';

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<WorkspaceLoading />}>
      <AuthBoundary>
        <DashboardShell>{children}</DashboardShell>
      </AuthBoundary>
    </Suspense>
  );
}
