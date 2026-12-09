import {
  AlertCircle,
  ArrowRight,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import Link from 'next/link';
import type { ErrorIssue } from '@roller-bay/shared/errors';
import { usePageTitle } from '@/components/layout/breadcrumbs';
import { describeError } from '@/lib/errors';
import { Button } from './button';
export function ErrorNotice({
  error,
  retry,
  inline,
}: {
  error: unknown;
  retry?: () => void;
  inline?: (issue: ErrorIssue) => boolean;
}) {
  const { message, details } = describeError(error, inline);
  return (
    <div className="notice notice-error" role="alert">
      <AlertCircle size={19} />
      <div>
        <div>{message}</div>
        {details.length > 0 && (
          <ul className="notice-details">
            {details.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        )}
        {retry && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="notice-retry"
            onClick={retry}
          >
            Try again
          </Button>
        )}
      </div>
    </div>
  );
}
export function Loading({
  label = 'Loading…',
  children,
}: {
  label?: string;
  children?: ReactNode;
}) {
  if (!children)
    return (
      <p className="loading loading-label" role="status">
        {label}
      </p>
    );
  return (
    <div className="loading">
      <span className="sr-only" role="status">
        {label}
      </span>
      <div aria-hidden="true" inert>
        {children}
      </div>
    </div>
  );
}
export function Empty({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="empty">
      <div className="empty-mark">↗</div>
      <h3>{title}</h3>
      {children && <p>{children}</p>}
    </div>
  );
}
export function PageHeading({
  eyebrow,
  title,
  description,
  children,
  registerPageTitle = true,
  titleIsIdentifier = false,
}: {
  eyebrow?: string;
  title: string;
  titleIsIdentifier?: boolean;
  description?: string;
  children?: ReactNode;
  /** Embedded forms leave breadcrumb ownership with the outer page. */
  registerPageTitle?: boolean;
}) {
  usePageTitle(title, registerPageTitle);
  return (
    <PageHeadingContent
      eyebrow={eyebrow}
      title={title}
      description={description}
      identifier={titleIsIdentifier ? title : undefined}
    >
      {children}
    </PageHeadingContent>
  );
}

export function PageHeadingContent({
  eyebrow,
  title,
  description,
  identifier,
  children,
}: {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  identifier?: string;
  children?: ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1
          className={identifier ? 'record-identifier' : undefined}
          title={identifier}
        >
          {title}
        </h1>
        {description && <p>{description}</p>}
      </div>
      {children && <div className="heading-actions">{children}</div>}
    </div>
  );
}
export function Status({ value }: { value: string }) {
  return (
    <span className={`status status-${value}`}>
      {value.replaceAll('-', ' ')}
    </span>
  );
}
/**
 * Something about a record that needs attention, shown beside its status
 * rather than in place of it. A warning flag also marks its table row.
 */
export function Flag({
  tone = 'warning',
  icon: Icon = TriangleAlert,
  children,
}: {
  tone?: 'warning' | 'ready' | 'waiting';
  icon?: LucideIcon;
  children: ReactNode;
}) {
  return (
    <span className={`flag flag-${tone}`}>
      <Icon size={12} aria-hidden />
      <span>{children}</span>
    </span>
  );
}
export function TextLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <Link className="text-link" href={href}>
      {children}
      <ArrowRight size={15} />
    </Link>
  );
}
export function Pagination({
  page,
  total,
  pageSize = 25,
  onPage,
}: {
  page: number;
  total: number;
  pageSize?: number;
  onPage: (page: number) => void;
}) {
  return (
    <div className="pagination">
      <span>
        {total.toLocaleString()} records · Page {page} of{' '}
        {Math.max(1, Math.ceil(total / pageSize))}
      </span>
      <div>
        <Button
          variant="outline"
          size="sm"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
        >
          Previous
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={page * pageSize >= total}
          onClick={() => onPage(page + 1)}
        >
          Next
        </Button>
      </div>
    </div>
  );
}
