'use client';
import { Button } from '@/components/ui/button';
import { PageHeading } from '@/components/ui/feedback';
import { SearchToolbar } from '@/components/ui/search-toolbar';
import { TreeLoading } from '@/components/ui/tree-loading';
import { useCanManage } from '@/features/auth';
import { useListParams } from '@/lib/use-list-params';
import { Folder, Layers, MapPin, Plus } from 'lucide-react';
import type { ReactNode } from 'react';
export const treeIcons = { zones: MapPin, sections: Folder, levels: Layers };
export const singular = { zones: 'zone', sections: 'section', levels: 'level' };

export function LocationsLayout({
  onAdd,
  pending = true,
  children,
}: {
  onAdd?: () => void;
  pending?: boolean;
  children?: ReactNode;
}) {
  const canManage = useCanManage();
  const params = useListParams();
  return (
    <>
      <PageHeading title="Locations">
        {canManage && (
          <Button onClick={onAdd} disabled={!onAdd}>
            <Plus size={17} />
            Add zone
          </Button>
        )}
      </PageHeading>
      <SearchToolbar
        inert={!onAdd}
        search={params.search}
        onSearch={(search) => params.set({ search })}
        placeholder="Search zone, section or level…"
      />
      <section className="panel" aria-label="Location hierarchy">
        {pending && (
          <TreeLoading
            icon={treeIcons.zones}
            kind={singular.zones}
            expandable
            showReorderHandle={canManage}
          />
        )}
        {children}
      </section>
    </>
  );
}
