import { ChevronRight, GripVertical, type LucideIcon } from 'lucide-react';
import { Loading } from './feedback';
import { SkeletonText } from './skeleton-text';
import styles from './tree.module.css';

export function TreeLoading({
  icon: Icon,
  kind,
  expandable,
  showReorderHandle = false,
}: {
  icon: LucideIcon;
  kind: string;
  expandable: boolean;
  showReorderHandle?: boolean;
}) {
  return (
    <Loading label={`Loading ${kind} records…`}>
      <ul className={styles.tree}>
        {[0, 1, 2].map((row) => (
          <li key={row} className={styles.node}>
            <div className={styles.row}>
              {showReorderHandle && (
                <span className={styles.dragHandle}>
                  <GripVertical size={17} />
                </span>
              )}
              <div
                className={
                  expandable ? styles.label : `${styles.label} ${styles.leaf}`
                }
              >
                {expandable && <ChevronRight size={16} />}
                <Icon size={18} />
                <strong>
                  <SkeletonText width="12ch" />
                </strong>
                <span className={styles.kind}>{kind}</span>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </Loading>
  );
}
