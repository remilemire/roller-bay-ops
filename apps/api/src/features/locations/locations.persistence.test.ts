import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ConflictException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { locationsQuery } from './locations.persistence.js';
import { locationsOperation } from './locations.operation.js';

test('locations driver errors map to conflict, missing reference, or unavailable without leaking details', async () => {
  const failures = [
    {
      cause: { code: '23505', constraint: 'locations_section_label_unique' },
      deleting: false,
      expected: ConflictException,
    },
    ...[
      'location_zones_name_unique',
      'location_sections_zone_label_unique',
    ].map((constraint) => ({
      cause: { code: '23505', constraint },
      deleting: false,
      expected: ConflictException,
    })),
    { cause: { code: '23503' }, deleting: false, expected: NotFoundException },
    { cause: { code: '23503' }, deleting: true, expected: ConflictException },
    {
      cause: { code: '23505', constraint: 'location_zones_pkey' },
      deleting: false,
      expected: ServiceUnavailableException,
    },
    {
      cause: { code: '23505' },
      deleting: false,
      expected: ServiceUnavailableException,
    },
    {
      cause: new Error('database credentials and query details'),
      deleting: false,
      expected: ServiceUnavailableException,
    },
  ];
  for (const { cause, deleting, expected } of failures) {
    await assert.rejects(
      locationsOperation(() =>
        locationsQuery(async () => {
          throw new Error('query details', { cause });
        }, deleting),
      ),
      (error: unknown) => {
        assert.ok(error instanceof expected);
        assert.doesNotMatch(error.message, /credentials|query details/);
        return true;
      },
    );
  }
  const cycle: { cause?: unknown } = {};
  cycle.cause = cycle;
  await assert.rejects(
    locationsOperation(() =>
      locationsQuery(async () => {
        throw cycle;
      }),
    ),
    ServiceUnavailableException,
  );
});

test('restricted deletes identify the blocking records on PostgreSQL 17 and 18', async () => {
  const blockers = [
    ['location_sections_zone_id_location_zones_id_fk', /contains sections/],
    ['locations_section_id_location_sections_id_fk', /contains levels/],
    ['fabric_stock_items_location_id_locations_id_fk', /Fabric stock/],
    ['stock_receipt_items_location_id_locations_id_fk', /stock receipt/],
    ['unknown_constraint', /Another record/],
  ] as const;
  for (const code of ['23503', '23001']) {
    for (const [constraint, message] of blockers) {
      await assert.rejects(
        locationsOperation(() =>
          locationsQuery(async () => {
            throw new Error('delete query', { cause: { code, constraint } });
          }, true),
        ),
        (error: unknown) => {
          assert.ok(error instanceof ConflictException);
          assert.match(error.message, message);
          assert.ok(!error.message.includes(constraint));
          return true;
        },
      );
    }
  }
});
