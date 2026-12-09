import { expect, test } from 'vitest';
import { applyDatabaseSchema } from '../database/migrations';
import { withTempSqlite } from '../../test/temp-sqlite';
import {
  MAX_RELATED_RECORDS,
  deleteRelatedRecordLinks,
  deleteRelatedRecordLinksForCategories,
  deleteRelatedRecordLinksForProfile,
  escapeLikePattern,
  getRelatedRecordsState,
  listRelatedRecordIds,
  listRelatedRecords,
  normalizeRelatedRecordIds,
  recordLabelFromData,
  recordLabelsFromData,
  replaceRelatedRecordIds,
  saveRelatedRecordIds,
  searchRelatedRecordCandidates,
  setRecordRelatedLabel,
} from './record-references';

const TITLE_FIELDS = JSON.stringify([
  { id: 'title', name: '제목', type: 'text', required: false, unique: false, order: 0 },
]);

function seedReferenceDb(database) {
  applyDatabaseSchema(database);

  database.prepare(
    'INSERT INTO profiles (id, name, createdAt, updatedAt) VALUES (?, ?, ?, ?)'
  ).run('p1', 'Studio', '2024-01-01', '2024-01-01');
  database.prepare(
    'INSERT INTO profiles (id, name, createdAt, updatedAt) VALUES (?, ?, ?, ?)'
  ).run('p2', 'Other', '2024-01-01', '2024-01-01');

  const insertCategory = database.prepare(`
    INSERT INTO categories (id, profileId, name, parentId, fields, order_num, createdAt, updatedAt, itemType)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertCategory.run('c-movies', 'p1', 'Movies', null, TITLE_FIELDS, 0, '2024-01-01', '2024-01-01', 'category');
  insertCategory.run('c-actors', 'p1', 'Actors', null, TITLE_FIELDS, 1, '2024-01-01', '2024-01-01', 'category');
  insertCategory.run('c-roles', 'p1', 'Roles', 'c-actors', TITLE_FIELDS, 2, '2024-01-01', '2024-01-01', 'category');
  insertCategory.run('c-other', 'p2', 'Other Movies', null, TITLE_FIELDS, 0, '2024-01-01', '2024-01-01', 'category');

  const insertRecord = database.prepare(`
    INSERT INTO records (id, profileId, categoryId, data, createdAt, updatedAt)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  insertRecord.run('r-inception', 'p1', 'c-movies', JSON.stringify({ title: 'Inception' }), '2024-01-01', '2024-02-01');
  insertRecord.run('r-leo', 'p1', 'c-actors', JSON.stringify({ title: 'DiCaprio' }), '2024-01-01', '2024-02-02');
  insertRecord.run('r-interstellar', 'p1', 'c-movies', JSON.stringify({ title: 'Interstellar' }), '2024-01-01', '2024-02-03');
  insertRecord.run('r-cobb', 'p1', 'c-roles', JSON.stringify({ title: 'Cobb' }), '2024-01-01', '2024-02-05');
  insertRecord.run('r-other', 'p2', 'c-other', JSON.stringify({ title: 'Inception' }), '2024-01-01', '2024-02-04');
}

test('escapeLikePattern escapes LIKE wildcards', () => {
  expect(escapeLikePattern('100%_ready!now')).toBe('100!%!_ready!!now');
});

test('uses the first two visible fields as related-record title and subtitle', () => {
  const fields = [
    { id: 'poster', type: 'file', hidden: false, order: 0 },
    { id: 'title', type: 'text', hidden: false, order: 1 },
    { id: 'year', type: 'text', hidden: false, order: 2, textSuffix: '년' },
    { id: 'note', type: 'text', hidden: true, order: 3 },
  ];
  expect(recordLabelsFromData({ title: 'Heat', year: '1995', note: 'hidden' }, fields)).toEqual({
    label: 'Heat',
    subtitle: '1995년',
  });
  expect(recordLabelFromData({ title: 'Heat' }, fields)).toBe('Heat');
});

test('normalizeRelatedRecordIds rejects invalid selections', () => {
  const existing = new Set(['r-leo', 'r-interstellar']);

  expect(normalizeRelatedRecordIds('r-leo', 'r-inception', existing)).toEqual({
    ok: false,
    error: '관련 레코드 선택값이 올바르지 않습니다.',
  });
  expect(normalizeRelatedRecordIds(['r-inception'], 'r-inception', existing)).toEqual({
    ok: false,
    error: '레코드는 자기 자신과 연결할 수 없습니다.',
  });
  expect(normalizeRelatedRecordIds(['missing'], 'r-inception', existing)).toEqual({
    ok: false,
    error: '관련 레코드 대상을 찾을 수 없습니다.',
  });
  expect(normalizeRelatedRecordIds(Array.from({ length: MAX_RELATED_RECORDS + 1 }, (_, index) => `r-${index}`), 'source', new Set(
    Array.from({ length: MAX_RELATED_RECORDS + 1 }, (_, index) => `r-${index}`)
  ))).toEqual({
    ok: false,
    error: '관련 레코드는 최대 100개까지 지정할 수 있습니다.',
  });
  expect(normalizeRelatedRecordIds(['r-leo', 'r-leo', ' r-interstellar '], 'r-inception', existing)).toEqual({
    ok: true,
    ids: ['r-leo', 'r-interstellar'],
  });
});

test('replaceRelatedRecordIds stores undirected links and uses each record related_label', () => {
  withTempSqlite((temp) => {
    seedReferenceDb(temp.database);
    const existing = new Set(['r-inception', 'r-leo', 'r-interstellar', 'r-other']);

    setRecordRelatedLabel(temp.database, 'r-leo', '주연');
    setRecordRelatedLabel(temp.database, 'r-inception', '작품');
    replaceRelatedRecordIds(temp.database, 'r-inception', ['r-leo', 'r-interstellar'], existing);

    expect(listRelatedRecordIds(temp.database, 'r-inception')).toEqual(['r-leo', 'r-interstellar']);
    expect(listRelatedRecordIds(temp.database, 'r-leo')).toEqual(['r-inception']);
    expect(listRelatedRecords(temp.database, 'r-inception', 'p1').map((row) => ({
      id: row.id,
      relationLabel: row.relationLabel,
    }))).toEqual([
      { id: 'r-leo', relationLabel: '주연' },
      { id: 'r-interstellar', relationLabel: '' },
    ]);
    expect(listRelatedRecords(temp.database, 'r-leo', 'p1').map((row) => ({
      id: row.id,
      categoryName: row.categoryName,
      label: row.label,
      relationLabel: row.relationLabel,
    }))).toEqual([
      { id: 'r-inception', categoryName: 'Movies', label: 'Inception', relationLabel: '작품' },
    ]);

    expect(getRelatedRecordsState(temp.database, 'r-leo', 'p1')).toEqual({
      label: '주연',
      syncEnabled: false,
      groupId: expect.any(String),
      groupSize: 3,
      records: expect.arrayContaining([
        expect.objectContaining({ id: 'r-inception', relationLabel: '작품' }),
      ]),
    });

    saveRelatedRecordIds(temp.database, 'r-leo', { ids: ['r-inception'], label: '배우' }, 'p1');
    expect(getRelatedRecordsState(temp.database, 'r-leo', 'p1').label).toBe('배우');
    expect(listRelatedRecords(temp.database, 'r-inception', 'p1').find((row) => row.id === 'r-leo')?.relationLabel).toBe('배우');

    replaceRelatedRecordIds(temp.database, 'r-leo', [], existing);
    expect(listRelatedRecordIds(temp.database, 'r-inception')).toEqual(['r-interstellar']);
    expect(listRelatedRecordIds(temp.database, 'r-leo')).toEqual([]);
  });
});

test('propagates related-record changes across a sync-enabled group', () => {
  withTempSqlite((temp) => {
    seedReferenceDb(temp.database);
    const existing = new Set(['r-inception', 'r-leo', 'r-interstellar', 'r-cobb']);

    saveRelatedRecordIds(temp.database, 'r-inception', {
      ids: ['r-leo', 'r-interstellar'],
      syncEnabled: true,
      applyToGroup: false,
    }, 'p1');

    expect(getRelatedRecordsState(temp.database, 'r-inception', 'p1').syncEnabled).toBe(true);
    expect(getRelatedRecordsState(temp.database, 'r-leo', 'p1').syncEnabled).toBe(true);

    saveRelatedRecordIds(temp.database, 'r-inception', {
      ids: ['r-leo', 'r-interstellar', 'r-cobb'],
      syncEnabled: true,
      applyToGroup: true,
    }, 'p1');

    expect(listRelatedRecordIds(temp.database, 'r-leo').sort()).toEqual(
      ['r-cobb', 'r-inception', 'r-interstellar'].sort(),
    );
    expect(listRelatedRecordIds(temp.database, 'r-interstellar').sort()).toEqual(
      ['r-cobb', 'r-inception', 'r-leo'].sort(),
    );
    expect(listRelatedRecordIds(temp.database, 'r-cobb').sort()).toEqual(
      ['r-inception', 'r-interstellar', 'r-leo'].sort(),
    );

    saveRelatedRecordIds(temp.database, 'r-inception', {
      ids: ['r-leo', 'r-interstellar'],
      syncEnabled: true,
      applyToGroup: true,
    }, 'p1');

    expect(listRelatedRecordIds(temp.database, 'r-leo').sort()).toEqual(['r-inception', 'r-interstellar'].sort());
    expect(listRelatedRecordIds(temp.database, 'r-interstellar').sort()).toEqual(['r-inception', 'r-leo'].sort());
    expect(listRelatedRecordIds(temp.database, 'r-cobb')).toEqual([]);
  });
});

test('keeps sync enabled when adding a third record to a synced pair', () => {
  withTempSqlite((temp) => {
    seedReferenceDb(temp.database);

    saveRelatedRecordIds(temp.database, 'r-inception', {
      ids: ['r-leo'],
      syncEnabled: true,
      applyToGroup: true,
    }, 'p1');

    expect(getRelatedRecordsState(temp.database, 'r-inception', 'p1').syncEnabled).toBe(true);
    expect(getRelatedRecordsState(temp.database, 'r-leo', 'p1').syncEnabled).toBe(true);
    expect(listRelatedRecordIds(temp.database, 'r-inception')).toEqual(['r-leo']);
    expect(listRelatedRecordIds(temp.database, 'r-leo')).toEqual(['r-inception']);

    saveRelatedRecordIds(temp.database, 'r-inception', {
      ids: ['r-leo', 'r-cobb'],
      syncEnabled: true,
      applyToGroup: true,
    }, 'p1');

    expect(getRelatedRecordsState(temp.database, 'r-inception', 'p1').syncEnabled).toBe(true);
    expect(getRelatedRecordsState(temp.database, 'r-leo', 'p1').syncEnabled).toBe(true);
    expect(getRelatedRecordsState(temp.database, 'r-cobb', 'p1').syncEnabled).toBe(true);
    expect(listRelatedRecordIds(temp.database, 'r-inception').sort()).toEqual(['r-cobb', 'r-leo'].sort());
    expect(listRelatedRecordIds(temp.database, 'r-leo').sort()).toEqual(['r-cobb', 'r-inception'].sort());
    expect(listRelatedRecordIds(temp.database, 'r-cobb').sort()).toEqual(['r-inception', 'r-leo'].sort());
  });
});

test('adding a related record without sync fields still propagates when group sync is on', () => {
  withTempSqlite((temp) => {
    seedReferenceDb(temp.database);

    saveRelatedRecordIds(temp.database, 'r-inception', {
      ids: ['r-leo'],
      syncEnabled: true,
      applyToGroup: true,
    }, 'p1');

    saveRelatedRecordIds(temp.database, 'r-inception', {
      ids: ['r-leo', 'r-cobb'],
      label: '작품',
    }, 'p1');

    expect(getRelatedRecordsState(temp.database, 'r-inception', 'p1').syncEnabled).toBe(true);
    expect(getRelatedRecordsState(temp.database, 'r-leo', 'p1').syncEnabled).toBe(true);
    expect(listRelatedRecordIds(temp.database, 'r-leo').sort()).toEqual(['r-cobb', 'r-inception'].sort());
    expect(listRelatedRecordIds(temp.database, 'r-cobb').sort()).toEqual(['r-inception', 'r-leo'].sort());
  });
});

test('keeps existing group sync even when payload accidentally sends syncEnabled false', () => {
  withTempSqlite((temp) => {
    seedReferenceDb(temp.database);

    saveRelatedRecordIds(temp.database, 'r-inception', {
      ids: ['r-leo'],
      syncEnabled: true,
    }, 'p1');

    saveRelatedRecordIds(temp.database, 'r-inception', {
      ids: ['r-leo', 'r-cobb'],
      syncEnabled: false,
      applyToGroup: false,
    }, 'p1');

    expect(getRelatedRecordsState(temp.database, 'r-inception', 'p1').syncEnabled).toBe(true);
    expect(getRelatedRecordsState(temp.database, 'r-leo', 'p1').syncEnabled).toBe(true);
    expect(listRelatedRecordIds(temp.database, 'r-leo').sort()).toEqual(['r-cobb', 'r-inception'].sort());
    expect(listRelatedRecordIds(temp.database, 'r-cobb').sort()).toEqual(['r-inception', 'r-leo'].sort());
  });
});

test('linking an outside record into a synced group keeps sync and shares every existing link', () => {
  withTempSqlite((temp) => {
    seedReferenceDb(temp.database);

    saveRelatedRecordIds(temp.database, 'r-inception', {
      ids: ['r-leo', 'r-interstellar'],
      syncEnabled: true,
    }, 'p1');

    saveRelatedRecordIds(temp.database, 'r-cobb', {
      ids: ['r-inception'],
      syncEnabled: false,
    }, 'p1');

    ['r-inception', 'r-leo', 'r-interstellar', 'r-cobb'].forEach((id) => {
      expect(getRelatedRecordsState(temp.database, id, 'p1').syncEnabled).toBe(true);
    });
    expect(listRelatedRecordIds(temp.database, 'r-cobb').sort()).toEqual(
      ['r-inception', 'r-interstellar', 'r-leo'].sort(),
    );
    expect(listRelatedRecordIds(temp.database, 'r-leo').sort()).toEqual(
      ['r-cobb', 'r-inception', 'r-interstellar'].sort(),
    );
    expect(listRelatedRecordIds(temp.database, 'r-interstellar').sort()).toEqual(
      ['r-cobb', 'r-inception', 'r-leo'].sort(),
    );
  });
});

test('saving an outside record with disableSync does not turn off a synced group it joins', () => {
  withTempSqlite((temp) => {
    seedReferenceDb(temp.database);

    saveRelatedRecordIds(temp.database, 'r-inception', {
      ids: ['r-leo'],
      syncEnabled: true,
    }, 'p1');

    saveRelatedRecordIds(temp.database, 'r-cobb', {
      ids: ['r-inception'],
      syncEnabled: false,
      disableSync: true,
    }, 'p1');

    expect(getRelatedRecordsState(temp.database, 'r-inception', 'p1').syncEnabled).toBe(true);
    expect(getRelatedRecordsState(temp.database, 'r-leo', 'p1').syncEnabled).toBe(true);
    expect(getRelatedRecordsState(temp.database, 'r-cobb', 'p1').syncEnabled).toBe(true);
    expect(listRelatedRecordIds(temp.database, 'r-leo').sort()).toEqual(['r-cobb', 'r-inception'].sort());
  });
});

test('disableSync turns off an existing synced group', () => {
  withTempSqlite((temp) => {
    seedReferenceDb(temp.database);

    saveRelatedRecordIds(temp.database, 'r-inception', {
      ids: ['r-leo'],
      syncEnabled: true,
    }, 'p1');

    saveRelatedRecordIds(temp.database, 'r-inception', {
      ids: ['r-leo', 'r-cobb'],
      syncEnabled: false,
      disableSync: true,
    }, 'p1');

    expect(getRelatedRecordsState(temp.database, 'r-inception', 'p1').syncEnabled).toBe(false);
    expect(listRelatedRecordIds(temp.database, 'r-inception').sort()).toEqual(['r-cobb', 'r-leo'].sort());
    expect(listRelatedRecordIds(temp.database, 'r-leo')).toEqual(['r-inception']);
    expect(listRelatedRecordIds(temp.database, 'r-cobb')).toEqual(['r-inception']);
  });
});

test('enabling sync merges existing asymmetric related links across the group', () => {
  withTempSqlite((temp) => {
    seedReferenceDb(temp.database);
    const existing = new Set(['r-inception', 'r-leo', 'r-interstellar', 'r-cobb']);

    replaceRelatedRecordIds(temp.database, 'r-inception', ['r-leo', 'r-interstellar'], existing);
    replaceRelatedRecordIds(temp.database, 'r-leo', ['r-inception', 'r-cobb'], existing);

    saveRelatedRecordIds(temp.database, 'r-inception', {
      ids: ['r-leo', 'r-interstellar'],
      syncEnabled: true,
      applyToGroup: true,
    }, 'p1');

    expect(listRelatedRecordIds(temp.database, 'r-inception').sort()).toEqual(
      ['r-cobb', 'r-interstellar', 'r-leo'].sort(),
    );
    expect(listRelatedRecordIds(temp.database, 'r-leo').sort()).toEqual(
      ['r-cobb', 'r-inception', 'r-interstellar'].sort(),
    );
    expect(listRelatedRecordIds(temp.database, 'r-interstellar').sort()).toEqual(
      ['r-cobb', 'r-inception', 'r-leo'].sort(),
    );
    expect(listRelatedRecordIds(temp.database, 'r-cobb').sort()).toEqual(
      ['r-inception', 'r-interstellar', 'r-leo'].sort(),
    );
  });
});

test('searchRelatedRecordCandidates stays in profile and can exclude self', () => {
  withTempSqlite((temp) => {
    seedReferenceDb(temp.database);

    const actorHits = searchRelatedRecordCandidates(temp.database, {
      profileId: 'p1',
      query: 'Actors',
      excludeId: 'r-inception',
    });
    expect(actorHits.map((row) => row.id)).toEqual(['r-leo']);

    const inceptionHits = searchRelatedRecordCandidates(temp.database, {
      profileId: 'p1',
      query: 'Inception',
      excludeId: 'r-inception',
    });
    expect(inceptionHits.map((row) => row.id)).toEqual([]);

    const otherProfileHits = searchRelatedRecordCandidates(temp.database, {
      profileId: 'p2',
      query: 'Inception',
    });
    expect(otherProfileHits.map((row) => row.id)).toEqual(['r-other']);

    const childHits = searchRelatedRecordCandidates(temp.database, {
      profileId: 'p1',
      query: 'Cobb',
    });
    expect(childHits.map((row) => row.id)).toEqual([]);
  });
});

test('deleteRelatedRecordLinks removes both directions', () => {
  withTempSqlite((temp) => {
    seedReferenceDb(temp.database);
    const existing = new Set(['r-inception', 'r-leo', 'r-interstellar']);
    replaceRelatedRecordIds(temp.database, 'r-inception', ['r-leo'], existing);

    deleteRelatedRecordLinks(temp.database, 'r-inception');
    expect(listRelatedRecordIds(temp.database, 'r-leo')).toEqual([]);
  });
});

test('category and profile cleanup remove dangling references', () => {
  withTempSqlite((temp) => {
    seedReferenceDb(temp.database);
    const existing = new Set(['r-inception', 'r-leo', 'r-interstellar']);
    replaceRelatedRecordIds(temp.database, 'r-inception', ['r-leo'], existing);

    deleteRelatedRecordLinksForCategories(temp.database, 'p1', ['c-actors']);
    expect(listRelatedRecordIds(temp.database, 'r-inception')).toEqual([]);

    replaceRelatedRecordIds(temp.database, 'r-inception', ['r-interstellar'], existing);
    deleteRelatedRecordLinksForProfile(temp.database, 'p1');
    expect(temp.database.prepare('SELECT COUNT(*) AS count FROM record_references').get().count).toBe(0);
  });
});
