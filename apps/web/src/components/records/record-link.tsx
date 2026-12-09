'use client';

import Link from 'next/link';
import { useState, type ReactNode } from 'react';

export function RecordLink({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: ReactNode;
}) {
  // A partial prefetch can commit an empty dynamic page while its code loads.
  // Fetch the full route on intent so a table doesn't preload every record.
  const [prefetch, setPrefetch] = useState(false);
  const prepareRecord = () => setPrefetch(true);
  return (
    <Link
      href={href}
      className={className}
      prefetch={prefetch}
      onPointerEnter={prepareRecord}
      onFocus={prepareRecord}
    >
      {children}
    </Link>
  );
}
