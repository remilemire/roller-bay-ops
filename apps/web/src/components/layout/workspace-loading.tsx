import { Loading } from '@/components/ui/feedback';
import { SkeletonText } from '@/components/ui/skeleton-text';
import { CompanyLogo } from './company-logo';

/** The shell is public. Navigation and page contents depend on the session. */
export function WorkspaceLoading() {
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
            <SkeletonText width="10ch" />
          </div>
          <div className="workspace-content">
            <div className="page-heading">
              <h1>
                <SkeletonText width="9ch" />
              </h1>
            </div>
          </div>
        </div>
      </div>
    </Loading>
  );
}
