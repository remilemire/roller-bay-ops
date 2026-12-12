'use client';
import {
  startTransition,
  useEffect,
  useLayoutEffect,
  useOptimistic,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Box,
  CalendarDays,
  Factory,
  Layers3,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  PackagePlus,
  Scissors,
  Settings2,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { api, noContent } from '@/lib/api';
import {
  useCanManage,
  useCurrentUser,
  clearPrivateData,
  sessionKey,
} from '@/features/auth';
import { Button } from '@/components/ui/button';
import { SlidingSelection } from '@/components/ui/sliding-selection';
import { Dialog } from '@/components/ui/dialog';
import { ErrorNotice } from '@/components/ui/feedback';
import { Breadcrumbs, PageTitleContext } from './breadcrumbs';
import { ThemeSwitch } from './theme-switch';
import { CompanyLogo } from './company-logo';
const navigation = [
  { href: '/', label: 'Overview', Icon: LayoutDashboard },
  { href: '/stock-items', label: 'Fabric stock', Icon: Layers3 },
  { href: '/stock-receipts', label: 'Stock receipts', Icon: PackagePlus },
  { href: '/work-orders', label: 'Work orders', Icon: CalendarDays },
  { href: '/allocations', label: 'Allocations', Icon: Scissors },
  { href: '/stations', label: 'Stations', Icon: Factory },
  { href: '/fabric-catalog', label: 'Fabric catalog', Icon: Box },
  { href: '/locations', label: 'Locations', Icon: MapPin },
  { href: '/users', label: 'Users', Icon: Users, manageOnly: true },
];
const sections = [...navigation, { href: '/settings', label: 'Settings' }];
function SidebarLink({
  href,
  label,
  Icon,
  pendingSection,
  onNavigate,
}: {
  href: string;
  label: string;
  Icon: LucideIcon;
  pendingSection: string | null;
  onNavigate: (label: string) => void;
}) {
  const pathname = usePathname();
  const active =
    pathname === href || (href !== '/' && pathname.startsWith(`${href}/`));
  const selected = pendingSection ? pendingSection === label : active;
  return (
    <Link
      href={href}
      className={`nav-link ${selected ? 'active' : ''}`}
      aria-current={active ? 'page' : undefined}
      aria-busy={pendingSection === label || undefined}
      onNavigate={() => onNavigate(label)}
    >
      <Icon size={20} />
      <span>{label}</span>
      {selected && <span className="nav-dot" />}
    </Link>
  );
}
function WorkspaceContent({ children }: { children: ReactNode }) {
  const main = useRef<HTMLElement>(null);
  const pathname = usePathname();
  const params = useSearchParams();
  const view = pathname === '/work-orders' ? params.get('view') : null;
  const previous = useRef({ pathname, view });
  const slide = useRef<Animation | undefined>(undefined);

  useLayoutEffect(() => {
    const from = previous.current;
    previous.current = { pathname, view };
    const enteredSection =
      pathname !== from.pathname &&
      sections.some((item) => item.href === pathname);
    const switchedView =
      pathname === from.pathname && from.view && view && from.view !== view;
    if (!enteredSection && !switchedView) return;

    slide.current?.cancel();
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // A snapshot intercepts clicks until the transition ends in WebKit.
    slide.current = main.current?.animate(
      [{ transform: 'translateX(28px)' }, { transform: 'none' }],
      {
        id: 'workspace-slide-in',
        duration: 185,
        easing: 'cubic-bezier(0.2, 0.65, 0.35, 1)',
      },
    );
  }, [pathname, view]);

  return (
    <main ref={main} id="workspace-content" className="workspace-content">
      {children}
    </main>
  );
}

export function DashboardShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const user = useCurrentUser();
  const canManage = useCanManage();
  const productionOnly = user.role === 'production';
  const accessPending = user.role === 'pending';
  const stationRoute =
    pathname === '/stations' ||
    pathname.startsWith('/stations/cutting/') ||
    pathname === '/settings';
  useEffect(() => {
    if (productionOnly && !stationRoute) router.replace('/stations');
  }, [productionOnly, stationRoute, router]);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [pendingSection, setPendingSection] = useOptimistic<string | null>(
    null,
  );
  const navigate = (label: string) => {
    setMobileOpen(false);
    startTransition(() => setPendingSection(label));
  };
  const [signOutOpen, setSignOutOpen] = useState(false);
  const [pageTitle, setPageTitle] = useState<string | null>(null);
  const client = useQueryClient();
  const logout = useMutation({
    mutationFn: () => api('/auth/logout', noContent, { method: 'POST' }),
    onSuccess: async () => {
      await client.cancelQueries();
      client.setQueryData(sessionKey, null);
      await clearPrivateData(client);
      router.replace('/login');
    },
  });
  if (accessPending)
    return (
      <main className="login-page">
        <section className="login-panel glass">
          <CompanyLogo />
          <div className="eyebrow">ROLLER BAY · OPERATIONS</div>
          <h1>Access pending</h1>
          <p>
            Your account is ready, but an administrator still needs to assign
            your workspace access.
          </p>
          {logout.error && <ErrorNotice error={logout.error} />}
          <Button
            variant="outline"
            disabled={logout.isPending}
            onClick={() => logout.mutate()}
          >
            <LogOut size={17} />
            Sign out
          </Button>
        </section>
      </main>
    );
  if (productionOnly && !stationRoute) return <p>Opening station…</p>;
  const nav = (
    <>
      <Link
        href={productionOnly ? '/stations' : '/'}
        className="brand"
        aria-label={
          productionOnly ? 'Roller Bay stations' : 'Roller Bay overview'
        }
        onNavigate={() => navigate(productionOnly ? 'Stations' : 'Overview')}
      >
        <CompanyLogo />
        <span className="brand-caption">ROLLER BAY OPS</span>
      </Link>
      <nav aria-label="Main navigation">
        {navigation
          .filter((item) =>
            productionOnly
              ? item.href === '/stations'
              : !item.manageOnly || canManage,
          )
          .map(({ href, label, Icon }) => (
            <SidebarLink
              href={href}
              key={href}
              label={label}
              Icon={Icon}
              pendingSection={pendingSection}
              onNavigate={navigate}
            />
          ))}
      </nav>
      <div className="sidebar-bottom">
        <SidebarLink
          href="/settings"
          label="Settings"
          Icon={Settings2}
          pendingSection={pendingSection}
          onNavigate={navigate}
        />
        <button
          className="user-card"
          type="button"
          onClick={() => {
            setMobileOpen(false);
            setSignOutOpen(true);
          }}
          aria-label={`Account options for ${user.name}`}
        >
          <span className="avatar">
            {user.name
              .split(' ')
              .map((s) => s[0])
              .slice(0, 2)
              .join('')}
          </span>
          <span>
            <strong>{user.name}</strong>
            <small>{user.role === 'staff' ? 'Staff' : user.role}</small>
          </span>
          <LogOut size={17} />
        </button>
      </div>
    </>
  );
  return (
    <div className="workspace">
      <a href="#workspace-content" className="skip-link">
        Skip to content
      </a>
      <aside className="sidebar glass">
        <SlidingSelection
          className="sidebar-navigation"
          label="Sidebar"
          value={pathname}
          selection="page"
        >
          {nav}
        </SlidingSelection>
      </aside>
      <Dialog open={mobileOpen} onOpenChange={setMobileOpen} title="Navigation">
        <SlidingSelection
          className="mobile-nav sidebar-navigation"
          label="Sidebar"
          value={pathname}
          selection="page"
        >
          {nav}
        </SlidingSelection>
      </Dialog>
      <div className="workspace-main glass">
        <header className="topbar">
          <div className="topbar-title">
            <Button
              variant="ghost"
              size="icon"
              className="menu-button"
              aria-label="Open navigation"
              onClick={() => setMobileOpen(true)}
            >
              <Menu size={22} />
            </Button>
            <Breadcrumbs
              sections={sections}
              title={pageTitle}
              pendingSection={pendingSection}
            />
          </div>
          <div className="topbar-actions">
            <ThemeSwitch />
          </div>
        </header>
        <WorkspaceContent>
          <PageTitleContext value={setPageTitle}>{children}</PageTitleContext>
        </WorkspaceContent>
      </div>
      <Dialog
        open={signOutOpen}
        onOpenChange={setSignOutOpen}
        title={user.name}
        description={user.email}
      >
        <p className="muted">
          Signing out closes this session. Save any unfinished work as a draft
          first.
        </p>
        {logout.error && <ErrorNotice error={logout.error} />}
        <div className="form-actions">
          <Button variant="outline" onClick={() => setSignOutOpen(false)}>
            Stay signed in
          </Button>
          <Button disabled={logout.isPending} onClick={() => logout.mutate()}>
            <LogOut size={17} />
            Sign out
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
