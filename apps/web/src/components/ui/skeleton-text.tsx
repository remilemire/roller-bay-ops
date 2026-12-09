/** A placeholder measured in the surrounding text's font and line box. */
export function SkeletonText({ width = '8ch' }: { width?: string }) {
  return <span aria-hidden="true" className="skeleton-bar" style={{ width }} />;
}
