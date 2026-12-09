import { usePageTitle } from '@/components/layout/breadcrumbs';
import type { ReactNode } from 'react';
import { PageHeadingContent } from './feedback';
import { SkeletonText } from './skeleton-text';

/** Keep unknown identifiers out of the breadcrumb until the record arrives. */
export function RecordHeading({
  kind,
  title,
  eyebrow,
  description,
  titleIsIdentifier,
  children,
}: {
  kind: string;
  title?: string;
  eyebrow?: string;
  description?: string;
  titleIsIdentifier?: boolean;
  children?: ReactNode;
}) {
  const pending = title === undefined;
  usePageTitle(title ?? '', !pending);
  return (
    <>
      {pending && (
        <span className="sr-only" role="status">
          Loading {kind}…
        </span>
      )}
      <PageHeadingContent
        eyebrow={eyebrow}
        title={title ?? <SkeletonText width="8ch" />}
        description={pending ? <SkeletonText width="18ch" /> : description}
        identifier={titleIsIdentifier ? title : undefined}
      >
        {children}
      </PageHeadingContent>
    </>
  );
}
