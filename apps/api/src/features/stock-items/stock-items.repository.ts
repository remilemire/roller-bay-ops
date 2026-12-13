import type { StockItemQuery } from '@roller-bay/shared/stock-items';
import {
  and,
  asc,
  count,
  eq,
  getTableColumns,
  gte,
  ilike,
  inArray,
  isNotNull,
  isNull,
  or,
  sql,
} from 'drizzle-orm';
import type { DatabaseExecutor } from '../../database/database-executor.js';
import { allocationItems, allocations } from '../allocations/tables.js';
import {
  fabricColors,
  manufacturers,
  fabricMaterials,
} from '../fabric-catalog/tables.js';
import {
  locations,
  locationSections,
  locationZones,
} from '../locations/tables.js';
import { stockItemsQuery } from './stock-items.persistence.js';
import { measuredRollLength, stockItems } from './stock-items.table.js';
export type StockItemRecord = typeof stockItems.$inferSelect;
export type StockItemWrite = Omit<
  typeof stockItems.$inferInsert,
  'id' | 'createdAt' | 'updatedAt' | 'revision'
>;
export class StockItemsRepository {
  constructor(private readonly db: DatabaseExecutor) {}
  list(query: StockItemQuery) {
    const containsPattern = (search: string) =>
      `%${search.replace(/[\\%_]/g, '\\$&')}%`;
    const where = and(
      query.isVoided
        ? isNotNull(stockItems.voidedAt)
        : isNull(stockItems.voidedAt),
      !query.isVoided
        ? query.isConsumed
          ? isNotNull(stockItems.consumedAt)
          : isNull(stockItems.consumedAt)
        : undefined,
      query.fabricColorId
        ? eq(stockItems.fabricColorId, query.fabricColorId)
        : undefined,
      query.locationId
        ? eq(stockItems.locationId, query.locationId)
        : undefined,
      query.sectionId ? eq(locations.sectionId, query.sectionId) : undefined,
      query.zoneId ? eq(locationSections.zoneId, query.zoneId) : undefined,
      query.isRemnant !== undefined
        ? eq(stockItems.isRemnant, query.isRemnant)
        : undefined,
      query.minWidthMm !== undefined
        ? gte(stockItems.widthMm, query.minWidthMm.toFixed(3))
        : undefined,
      query.minRemainingLengthMm !== undefined
        ? gte(
            stockItems.remainingLengthMm,
            query.minRemainingLengthMm.toFixed(3),
          )
        : undefined,
      // Rolls are referred to by color code, material or the ID shown on screen.
      query.search
        ? or(
            ilike(fabricColors.code, containsPattern(query.search)),
            ilike(fabricMaterials.name, containsPattern(query.search)),
            ilike(sql`${stockItems.id}::text`, containsPattern(query.search)),
          )
        : undefined,
    );
    return stockItemsQuery(async () => {
      const items = await this.select()
        .where(where)
        .orderBy(asc(stockItems.createdAt), asc(stockItems.id))
        .limit(query.pageSize)
        .offset((query.page - 1) * query.pageSize);
      const [result] = await this.db
        .select({ total: count() })
        .from(stockItems)
        .innerJoin(fabricColors, eq(stockItems.fabricColorId, fabricColors.id))
        .innerJoin(
          fabricMaterials,
          eq(fabricColors.materialId, fabricMaterials.id),
        )
        .innerJoin(locations, eq(stockItems.locationId, locations.id))
        .innerJoin(
          locationSections,
          eq(locations.sectionId, locationSections.id),
        )
        .where(where);
      return { items, total: result!.total };
    });
  }
  async creationAllocation(id: string) {
    const [row] = await this.db
      .select({ id: allocations.id })
      .from(allocations)
      .where(
        sql`${allocations.stockEffects} @> ${JSON.stringify([{ stockItemId: id, before: null }])}::jsonb OR ${allocations.completion}->'createdStockItemIds' @> ${JSON.stringify([id])}::jsonb`,
      )
      .limit(1);
    return row;
  }
  async allocationReferences(ids: string[]) {
    if (!ids.length) return [];
    return this.db
      .select({
        allocationId: allocations.id,
        stockItemId: allocationItems.stockItemId,
        completedAt: allocations.completedAt,
        cancelledAt: allocations.cancelledAt,
      })
      .from(allocationItems)
      .innerJoin(allocations, eq(allocationItems.allocationId, allocations.id))
      .where(
        and(
          inArray(allocationItems.stockItemId, ids),
          eq(allocations.isDraft, false),
          isNull(allocations.cancelledAt),
        ),
      );
  }
  async lockRows(ids: string[]) {
    if (!ids.length) return [];
    return this.db
      .select()
      .from(stockItems)
      .where(inArray(stockItems.id, ids))
      .orderBy(asc(stockItems.id))
      .for('update');
  }
  async descendants(ids: string[]) {
    return ids.length
      ? this.db
          .select({
            id: stockItems.id,
            sourceStockItemId: stockItems.sourceStockItemId,
          })
          .from(stockItems)
          .where(inArray(stockItems.sourceStockItemId, ids))
      : [];
  }
  async findById(id: string) {
    return stockItemsQuery(async () => {
      const [row] = await this.select().where(eq(stockItems.id, id));
      return row;
    });
  }
  async findByIdForUpdate(id: string) {
    const [row] = await this.db
      .select()
      .from(stockItems)
      .where(eq(stockItems.id, id))
      .for('update');
    return row;
  }
  async findColor(id: string) {
    const [row] = await this.db
      .select({ id: fabricColors.id, thicknessMm: fabricColors.thicknessMm })
      .from(fabricColors)
      .where(eq(fabricColors.id, id));
    return row;
  }
  async openingMeasurement(
    colorId: string,
    depthMm: number,
    tubeDiameterMm: number,
  ) {
    const [measurement] = await this.db
      .select({
        thicknessMm: fabricColors.thicknessMm,
        lengthMm: measuredRollLength(
          sql`${depthMm.toFixed(3)}::numeric`,
          sql`${tubeDiameterMm.toFixed(3)}::numeric`,
          fabricColors.thicknessMm,
        ),
      })
      .from(fabricColors)
      .where(eq(fabricColors.id, colorId));
    return measurement;
  }
  async create(input: StockItemWrite) {
    const [row] = await this.db
      .insert(stockItems)
      .values(input)
      .returning({ id: stockItems.id });
    if (!row) throw new Error('Insert returned no stock item.');
    return row.id;
  }
  async update(id: string, input: StockItemWrite) {
    await this.db
      .update(stockItems)
      .set({
        ...input,
        revision: sql`${stockItems.revision} + 1`,
        updatedAt: new Date(),
      })
      .where(eq(stockItems.id, id));
  }
  async createReceivedRolls(values: StockItemWrite[]) {
    return stockItemsQuery(() =>
      // Whole rows, generated balance included: the caller snapshots them
      // without reading each one back.
      this.db.insert(stockItems).values(values).returning(),
    );
  }
  async findByStockReceiptItemIds(ids: string[]) {
    if (ids.length === 0) return [];
    return stockItemsQuery(() =>
      this.select()
        .where(inArray(stockItems.stockReceiptItemId, ids))
        .orderBy(asc(stockItems.id)),
    );
  }
  async findForAllocation(filter: {
    stockIds?: string[];
    colorIds?: string[];
    lock?: boolean;
  }) {
    if (filter.stockIds?.length === 0 || filter.colorIds?.length === 0)
      return [];
    const where = and(
      filter.stockIds ? inArray(stockItems.id, filter.stockIds) : undefined,
      filter.colorIds
        ? inArray(stockItems.fabricColorId, filter.colorIds)
        : undefined,
      filter.colorIds ? isNull(stockItems.consumedAt) : undefined,
      filter.colorIds ? isNull(stockItems.voidedAt) : undefined,
    );
    // Lock stock alone before loading joined labels. A common ID order avoids
    // reversed lock acquisition when allocations share several stock items.
    if (filter.lock)
      await this.db
        .select({ id: stockItems.id })
        .from(stockItems)
        .where(where)
        .orderBy(asc(stockItems.id))
        .for('update');
    return this.select().where(where).orderBy(asc(stockItems.id)).limit(10001);
  }
  async colorsExist(ids: string[]) {
    if (!ids.length) return true;
    const rows = await this.db
      .select({ id: fabricColors.id })
      .from(fabricColors)
      .where(inArray(fabricColors.id, ids));
    return rows.length === new Set(ids).size;
  }
  private select() {
    return this.db
      .select({
        ...getTableColumns(stockItems),
        fabricColorCode: fabricColors.code,
        materialId: fabricMaterials.id,
        materialName: fabricMaterials.name,
        manufacturerId: manufacturers.id,
        manufacturerName: manufacturers.name,
        locationLabel: locations.label,
        sectionId: locationSections.id,
        sectionLabel: locationSections.label,
        zoneId: locationZones.id,
        zoneName: locationZones.name,
      })
      .from(stockItems)
      .innerJoin(fabricColors, eq(stockItems.fabricColorId, fabricColors.id))
      .innerJoin(
        fabricMaterials,
        eq(fabricColors.materialId, fabricMaterials.id),
      )
      .innerJoin(
        manufacturers,
        eq(fabricMaterials.manufacturerId, manufacturers.id),
      )
      .innerJoin(locations, eq(stockItems.locationId, locations.id))
      .innerJoin(locationSections, eq(locations.sectionId, locationSections.id))
      .innerJoin(locationZones, eq(locationSections.zoneId, locationZones.id));
  }
}
