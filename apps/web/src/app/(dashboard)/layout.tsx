import { DashboardShell } from '@/components/layout/dashboard-shell';
import { WorkspaceLoading } from './workspace-loading';
import { AuthBoundary } from '@/features/auth/auth-boundary';
import { Suspense, type ReactNode } from 'react';

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const loading = <WorkspaceLoading />;
  return (
    <Suspense fallback={loading}>
      <AuthBoundary loading={loading}>
        <DashboardShell>{children}</DashboardShell>
      </AuthBoundary>
    </Suspense>
  );
}
