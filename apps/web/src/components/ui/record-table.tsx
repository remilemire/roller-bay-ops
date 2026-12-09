import type { ComponentProps, ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { InfoTip } from './info-tip';
import { SkeletonText } from './skeleton-text';

type CellFormat = 'text' | 'two-line' | 'number' | 'date' | 'status' | 'action';
type Column = readonly [heading: string, format: CellFormat, help?: string];

function PendingCell({ format }: { format: CellFormat }) {
  switch (format) {
    case 'two-line':
      return (
        <span>
          <SkeletonText />
          <small>
            <SkeletonText width="15ch" />
          </small>
        </span>
      );
    case 'number':
      return <SkeletonText width="3ch" />;
    case 'date':
      return <SkeletonText width="11ch" />;
    case 'status':
      return <span className="skeleton-badge" />;
    case 'action':
      return (
        <span className="skeleton-action">
          <SkeletonText />
        </span>
      );
    case 'text':
      return <SkeletonText />;
  }
}

/** The same columns supply the real headings and the pending cells beneath them. */
export function RecordTable({
  columns,
  leadingIcon: Icon,
  pending = false,
  label,
  children,
}: {
  columns: readonly Column[];
  leadingIcon?: LucideIcon;
  pending?: boolean;
  label: string;
  children?: ReactNode;
}) {
  return (
    <div className="data-table-wrap">
      {pending && (
        <span role="status" className="sr-only">
          Loading {label}…
        </span>
      )}
      <table aria-label={label} aria-busy={pending}>
        <thead>
          <tr>
            {columns.map(([heading, format, help]) => (
              <th
                key={heading}
                scope="col"
                className={format === 'action' ? 'table-actions' : undefined}
              >
                {heading}
                {help && <InfoTip text={help} />}
              </th>
            ))}
          </tr>
        </thead>
        <tbody aria-hidden={pending || undefined}>
          {pending
            ? [0, 1, 2].map((row) => (
                <tr key={row}>
                  {columns.map(([heading, format], index) => (
                    <td
                      key={heading}
                      className={
                        format === 'action' ? 'table-actions' : undefined
                      }
                    >
                      {index === 0 && Icon ? (
                        <div className="cell-leading">
                          <span className="cell-icon">
                            <Icon size={17} />
                          </span>
                          <PendingCell format={format} />
                        </div>
                      ) : (
                        <PendingCell format={format} />
                      )}
                    </td>
                  ))}
                </tr>
              ))
            : children}
        </tbody>
      </table>
    </div>
  );
}

export type TableResults = {
  pending?: boolean;
  notice?: ReactNode;
  footer?: ReactNode;
  children?: ReactNode;
};

/** Page code supplies only row content, results notices and pagination. */
export function RecordTablePanel({
  table,
  panelLabel,
  pending = true,
  notice,
  footer,
  children,
}: TableResults & {
  table: Pick<
    ComponentProps<typeof RecordTable>,
    'label' | 'columns' | 'leadingIcon'
  >;
  panelLabel?: string;
}) {
  return (
    <section className="panel" aria-label={panelLabel}>
      {notice ?? (
        <RecordTable {...table} pending={pending}>
          {children}
        </RecordTable>
      )}
      {footer}
    </section>
  );
}
