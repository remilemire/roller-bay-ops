'use client';
import { usePathname } from 'next/navigation';
import { OverviewContent } from '@/features/dashboard/overview-content';
import { Loading } from '@/components/ui/feedback';
import { SkeletonText } from '@/components/ui/skeleton-text';
import { CompanyLogo } from '@/components/layout/company-logo';

/** Only the empty layout is public. Dashboard queries mount after authentication. */
export function WorkspaceLoading() {
  const overview = usePathname() === '/';
  return (
    <Loading label="Loading your workspace…">
      <div className="workspace">
        <aside className="sidebar glass">
          <div className="brand">
            <CompanyLogo />
            <span className="brand-caption">ROLLER BAY OPS</span>
          </div>
        </aside>
        <div className="workspace-main glass">
          <div className="topbar">
            <div className="topbar-title">
              {overview ? (
                <div className="breadcrumb">
                  <strong>Overview</strong>
                </div>
              ) : (
                <SkeletonText width="10ch" />
              )}
            </div>
          </div>
          <div className="workspace-content">
            {overview ? (
              <OverviewContent />
            ) : (
              <div className="page-heading">
                <h1>
                  <SkeletonText width="9ch" />
                </h1>
              </div>
            )}
          </div>
        </div>
      </div>
    </Loading>
  );
}
