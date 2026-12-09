'use client';
import { Button } from '@/components/ui/button';
import { PageHeading } from '@/components/ui/feedback';
import { SearchToolbar } from '@/components/ui/search-toolbar';
import { TreeLoading } from '@/components/ui/tree-loading';
import { useCanManage } from '@/features/auth';
import { useListParams } from '@/lib/use-list-params';
import { Factory, Layers, Plus, SwatchBook } from 'lucide-react';
import type { ReactNode } from 'react';
export const treeIcons = {
  manufacturers: Factory,
  materials: Layers,
  colors: SwatchBook,
};
export const singular = {
  manufacturers: 'manufacturer',
  materials: 'material',
  colors: 'color',
};

export function CatalogLayout({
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
      <PageHeading title="Fabric catalog">
        {canManage && (
          <Button onClick={onAdd} disabled={!onAdd}>
            <Plus size={17} />
            Add manufacturer
          </Button>
        )}
      </PageHeading>
      <SearchToolbar
        inert={!onAdd}
        search={params.search}
        onSearch={(search) => params.set({ search })}
        placeholder="Search manufacturer, material or color…"
      />
      <section className="panel" aria-label="Catalog hierarchy">
        {pending && (
          <TreeLoading
            icon={treeIcons.manufacturers}
            kind={singular.manufacturers}
            expandable
          />
        )}
        {children}
      </section>
    </>
  );
}
