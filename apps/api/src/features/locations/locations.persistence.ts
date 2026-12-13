import {
  LocationInUseError,
  LocationLabelConflictError,
  LocationReferenceNotFoundError,
} from './locations.errors.js';

function deletionConflict(constraint: unknown) {
  switch (constraint) {
    case 'location_sections_zone_id_location_zones_id_fk':
      return 'This zone still contains sections. Delete the sections first.';
    case 'locations_section_id_location_sections_id_fk':
      return 'This section still contains levels. Delete the levels first.';
    case 'fabric_stock_items_location_id_locations_id_fk':
      return 'Stock still references this level. Check Fabric stock by location, including consumed and voided items.';
    case 'stock_receipt_items_location_id_locations_id_fk':
      return 'A stock receipt still references this level. Check draft and submitted receipts.';
    default:
      return 'Another record still uses this location.';
  }
}

// Keep driver codes and Drizzle's error wrappers inside the persistence layer.
export async function locationsQuery<T>(
  operation: () => Promise<T>,
  deleting = false,
): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    // The service also translates commit failures. Preserve a query's existing
    // classification, especially a foreign-key error from a delete.
    if (
      error instanceof LocationLabelConflictError ||
      error instanceof LocationInUseError ||
      error instanceof LocationReferenceNotFoundError
    )
      throw error;
    const seen = new Set<object>();
    let cause: unknown = error;
    while (typeof cause === 'object' && cause !== null && !seen.has(cause)) {
      seen.add(cause);
      if ('code' in cause) {
        if (
          cause.code === '23505' &&
          'constraint' in cause &&
          typeof cause.constraint === 'string' &&
          [
            'location_zones_name_unique',
            'location_sections_zone_label_unique',
            'locations_section_label_unique',
          ].includes(cause.constraint)
        )
          throw new LocationLabelConflictError(
            'Name or label already exists within this parent.',
            {
              cause: error,
            },
          );
        // PostgreSQL 18 reports ON DELETE RESTRICT as 23001. Earlier versions
        // use the general foreign-key violation code, 23503.
        if (deleting && (cause.code === '23503' || cause.code === '23001'))
          throw new LocationInUseError(
            deletionConflict(
              'constraint' in cause ? cause.constraint : undefined,
            ),
            { cause: error },
          );
        if (cause.code === '23503') {
          throw new LocationReferenceNotFoundError(
            'The referenced location record does not exist.',
            { cause: error },
          );
        }
      }
      cause = 'cause' in cause ? cause.cause : undefined;
    }
    throw error;
  }
}

export function containsPattern(search: string): string {
  return `%${search.replace(/[\\%_]/g, '\\$&')}%`;
}
