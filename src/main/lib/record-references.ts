import crypto from 'crypto';
import { getSqlPlaceholders } from './sql';

export const MAX_RELATED_RECORDS = 100;
export const RELATED_RECORD_SEARCH_LIMIT = 50;
export const MAX_RELATED_RECORD_LABEL_LENGTH = 40;

export function escapeLikePattern(value) {
  return String(value).replace(/!/g, '!!').replace(/%/g, '!%').replace(/_/g, '!_');
}

function parseJsonObject(raw) {
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function parseCategoryFields(raw) {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function visibleLabelFields(fields) {
  return (Array.isArray(fields) ? fields : [])
    .filter((field) => field && field.type && field.type !== 'file' && !field.hidden)
    .sort((left, right) => Number(left.order ?? 0) - Number(right.order ?? 0));
}

function formatRelatedFieldValue(field, data) {
  const value = data?.[field?.id];
  if (value == null || value === '') return '';
  const items = Array.isArray(value) ? value : [value];
  return items
    .map((item) => {
      if (item == null || item === '') return '';
      if (typeof item === 'object') {
        if (field.type === 'percentage') {
          return `${item.value ?? 0}/${item.max ?? 0}`;
        }
        return JSON.stringify(item);
      }
      if (field.type === 'text') {
        return `${field.textPrefix ?? ''}${item}${field.textSuffix ?? ''}`;
      }
      return String(item);
    })
    .filter(Boolean)
    .join(', ');
}

export function recordLabelsFromData(data, fields) {
  const visible = visibleLabelFields(fields);
  const titleField = visible[0] || (Array.isArray(fields) ? fields[0] : null);
  const subtitleField = visible[1];
  return {
    label: titleField ? formatRelatedFieldValue(titleField, data) : '',
    subtitle: subtitleField ? formatRelatedFieldValue(subtitleField, data) : '',
  };
}

export function recordLabelFromData(data, fields) {
  return recordLabelsFromData(data, fields).label;
}

export function normalizeRelatedRecordLabel(raw) {
  if (raw == null) return '';
  return String(raw).replace(/\s+/g, ' ').trim().slice(0, MAX_RELATED_RECORD_LABEL_LENGTH);
}

export function normalizeRelatedRecordIds(raw, sourceRecordId, existingIds) {
  if (!Array.isArray(raw)) {
    return { ok: false, error: '관련 레코드 선택값이 올바르지 않습니다.' };
  }

  const ids = [];
  const seen = new Set();

  for (const entry of raw) {
    const id = typeof entry === 'string' || typeof entry === 'number'
      ? String(entry || '').trim()
      : String(entry?.id || '').trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);

    if (id === sourceRecordId) {
      return { ok: false, error: '레코드는 자기 자신과 연결할 수 없습니다.' };
    }
    if (!existingIds.has(id)) {
      return { ok: false, error: '관련 레코드 대상을 찾을 수 없습니다.' };
    }
    ids.push(id);
  }

  if (ids.length > MAX_RELATED_RECORDS) {
    return { ok: false, error: '관련 레코드는 최대 100개까지 지정할 수 있습니다.' };
  }

  return { ok: true, ids };
}

export function normalizeRelatedRecordsPayload(raw) {
  if (raw === undefined) return { ok: true, skipped: true };
  if (Array.isArray(raw)) {
    return {
      ok: true,
      skipped: false,
      ids: raw,
      label: undefined,
      hasLabel: false,
      syncEnabled: undefined,
      hasSyncEnabled: false,
      applyToGroup: undefined,
      hasApplyToGroup: false,
      disableSync: false,
    };
  }
  if (raw && typeof raw === 'object') {
    return {
      ok: true,
      skipped: false,
      ids: Array.isArray(raw.ids) ? raw.ids : (Array.isArray(raw.relatedRecordIds) ? raw.relatedRecordIds : []),
      label: raw.label ?? raw.relatedLabel,
      hasLabel: Object.prototype.hasOwnProperty.call(raw, 'label')
        || Object.prototype.hasOwnProperty.call(raw, 'relatedLabel'),
      syncEnabled: raw.syncEnabled,
      hasSyncEnabled: Object.prototype.hasOwnProperty.call(raw, 'syncEnabled'),
      applyToGroup: raw.applyToGroup,
      hasApplyToGroup: Object.prototype.hasOwnProperty.call(raw, 'applyToGroup'),
      disableSync: raw.disableSync === true,
    };
  }
  return { ok: false, error: '관련 레코드 선택값이 올바르지 않습니다.' };
}

export function listProfileRecordIds(database, profileId) {
  return new Set(
    database.prepare('SELECT id FROM records WHERE profileId = ?').all(profileId).map((row) => row.id)
  );
}

export function getRecordRelatedLabel(database, recordId) {
  const row = database.prepare('SELECT related_label AS relatedLabel FROM records WHERE id = ?').get(recordId);
  return normalizeRelatedRecordLabel(row?.relatedLabel);
}

export function setRecordRelatedLabel(database, recordId, label) {
  database.prepare('UPDATE records SET related_label = ? WHERE id = ?').run(
    normalizeRelatedRecordLabel(label) || null,
    recordId,
  );
}

export function listRelatedRecordIds(database, recordId) {
  const outgoing = database.prepare(`
    SELECT target_record_id AS id
    FROM record_references
    WHERE source_record_id = ?
    ORDER BY sort_order ASC, created_at ASC
  `).all(recordId).map((row) => row.id);

  const incoming = database.prepare(`
    SELECT source_record_id AS id
    FROM record_references
    WHERE target_record_id = ?
    ORDER BY created_at ASC
  `).all(recordId).map((row) => row.id);

  const ids = [...outgoing];
  incoming.forEach((id) => {
    if (!ids.includes(id)) ids.push(id);
  });
  return ids;
}

export function listRelatedComponentIds(database, recordId) {
  const visited = new Set();
  const stack = [String(recordId || '').trim()].filter(Boolean);

  while (stack.length > 0) {
    const current = stack.pop();
    if (!current || visited.has(current)) continue;
    visited.add(current);
    listRelatedRecordIds(database, current).forEach((neighbor) => {
      if (!visited.has(neighbor)) stack.push(neighbor);
    });
  }

  return [...visited];
}

function getRecordGroupInfo(database, recordId) {
  const row = database.prepare(`
    SELECT r.related_group_id AS groupId, g.sync_enabled AS syncEnabled
    FROM records r
    LEFT JOIN related_record_groups g ON g.id = r.related_group_id
    WHERE r.id = ?
  `).get(recordId);

  if (!row?.groupId) {
    return { groupId: null, syncEnabled: false };
  }

  return {
    groupId: row.groupId,
    syncEnabled: Number(row.syncEnabled) === 1,
  };
}

function upsertRelatedGroup(database, groupId, syncEnabled) {
  const existing = database.prepare('SELECT id FROM related_record_groups WHERE id = ?').get(groupId);
  if (existing) {
    database.prepare('UPDATE related_record_groups SET sync_enabled = ? WHERE id = ?').run(
      syncEnabled ? 1 : 0,
      groupId,
    );
    return;
  }
  database.prepare(`
    INSERT INTO related_record_groups (id, sync_enabled, created_at)
    VALUES (?, ?, ?)
  `).run(groupId, syncEnabled ? 1 : 0, new Date().toISOString());
}

function setRecordGroupId(database, recordId, groupId) {
  database.prepare('UPDATE records SET related_group_id = ? WHERE id = ?').run(groupId, recordId);
}

function deleteOrphanRelatedGroups(database) {
  database.prepare(`
    DELETE FROM related_record_groups
    WHERE id NOT IN (
      SELECT DISTINCT related_group_id FROM records WHERE related_group_id IS NOT NULL
    )
  `).run();
}

function listRelatedGroupMemberIds(database, groupId) {
  const id = String(groupId || '').trim();
  if (!id) return [];
  return database.prepare(
    'SELECT id FROM records WHERE related_group_id = ?'
  ).all(id).map((row) => row.id);
}

export function rebuildRelatedGroups(
  database,
  seedRecordIds = [],
  options: { syncEnabled?: boolean } = {},
) {
  const seeds = [...new Set((Array.isArray(seedRecordIds) ? seedRecordIds : [])
    .map((id) => String(id || '').trim())
    .filter(Boolean))];
  if (seeds.length === 0) return;

  const forceSyncEnabled = Object.prototype.hasOwnProperty.call(options || {}, 'syncEnabled')
    ? Boolean(options.syncEnabled)
    : null;
  const processed = new Set();

  seeds.forEach((seed) => {
    if (processed.has(seed)) return;
    const exists = database.prepare('SELECT 1 AS found FROM records WHERE id = ?').get(seed);
    if (!exists) return;

    const component = listRelatedComponentIds(database, seed);
    component.forEach((id) => processed.add(id));

    const hasLinks = component.some((id) => listRelatedRecordIds(database, id).length > 0);
    let syncEnabled = false;
    let keepGroupId = null;
    let syncGroupId = null;

    component.forEach((id) => {
      const info = getRecordGroupInfo(database, id);
      if (info.syncEnabled) {
        syncEnabled = true;
        if (!syncGroupId && info.groupId) syncGroupId = info.groupId;
      }
      if (info.groupId && !keepGroupId) keepGroupId = info.groupId;
    });

    if (forceSyncEnabled != null) {
      syncEnabled = forceSyncEnabled;
    }

    if (!hasLinks) {
      if (syncEnabled) {
        const groupId = syncGroupId || keepGroupId || crypto.randomUUID();
        upsertRelatedGroup(database, groupId, true);
        component.forEach((id) => setRecordGroupId(database, id, groupId));
      } else {
        component.forEach((id) => setRecordGroupId(database, id, null));
      }
      return;
    }

    const groupId = syncGroupId || keepGroupId || crypto.randomUUID();
    upsertRelatedGroup(database, groupId, syncEnabled);
    component.forEach((id) => setRecordGroupId(database, id, groupId));
  });

  deleteOrphanRelatedGroups(database);
}

export function setRelatedGroupSyncEnabled(database, recordId, syncEnabled) {
  const enabled = Boolean(syncEnabled);
  const selfInfo = getRecordGroupInfo(database, recordId);
  const component = listRelatedComponentIds(database, recordId);
  const groupMembers = selfInfo.groupId ? listRelatedGroupMemberIds(database, selfInfo.groupId) : [];
  const members = [...new Set(
    [recordId, ...component, ...groupMembers]
      .map((id) => String(id || '').trim())
      .filter(Boolean),
  )];

  let keepGroupId = null;
  let syncGroupId = null;
  members.forEach((id) => {
    const info = getRecordGroupInfo(database, id);
    if (info.syncEnabled && info.groupId && !syncGroupId) syncGroupId = info.groupId;
    if (info.groupId && !keepGroupId) keepGroupId = info.groupId;
  });
  const groupId = syncGroupId || keepGroupId || crypto.randomUUID();

  upsertRelatedGroup(database, groupId, enabled);
  members.forEach((id) => setRecordGroupId(database, id, groupId));

  if (!enabled && listRelatedRecordIds(database, recordId).length === 0 && members.length <= 1) {
    setRecordGroupId(database, recordId, null);
    deleteOrphanRelatedGroups(database);
  }
}

function mapRelatedRecordRow(row) {
  const data = parseJsonObject(row.data);
  const fields = parseCategoryFields(row.categoryFields);
  const labels = recordLabelsFromData(data, fields);
  return {
    id: row.id,
    categoryId: row.categoryId,
    categoryName: row.categoryName || '',
    label: labels.label || row.id,
    subtitle: labels.subtitle,
    relationLabel: normalizeRelatedRecordLabel(row.relatedLabel),
    thumbnailPath: row.thumbnailPath || null,
    record: {
      id: row.id,
      profileId: row.profileId,
      categoryId: row.categoryId,
      data,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      duration: row.duration ?? undefined,
      thumbnailPath: row.thumbnailPath ?? undefined,
      thumbnailTimestamp: row.thumbnailTimestamp ?? undefined,
    },
  };
}

const RELATED_RECORD_SELECT = `
  SELECT r.id, r.profileId, r.categoryId, r.data, r.createdAt, r.updatedAt,
         r.duration, r.thumbnailPath, r.thumbnailTimestamp, r.related_label AS relatedLabel,
         c.name AS categoryName, c.fields AS categoryFields
  FROM records r
  JOIN categories c ON c.id = r.categoryId
`;

export function listRelatedRecords(database, recordId, profileId) {
  const ids = listRelatedRecordIds(database, recordId);
  if (ids.length === 0) return [];

  const rows = database.prepare(`
    ${RELATED_RECORD_SELECT}
    WHERE r.profileId = ?
      AND r.id IN (${getSqlPlaceholders(ids.length)})
  `).all(profileId, ...ids);

  const byId = new Map(rows.map((row) => [row.id, row]));
  return ids
    .map((id) => {
      const row = byId.get(id);
      return row ? mapRelatedRecordRow(row) : null;
    })
    .filter(Boolean);
}

export function getRelatedRecordsState(database, recordId, profileId) {
  const group = getRecordGroupInfo(database, recordId);
  return {
    label: getRecordRelatedLabel(database, recordId),
    syncEnabled: group.syncEnabled,
    groupId: group.groupId,
    groupSize: listRelatedComponentIds(database, recordId).length,
    records: listRelatedRecords(database, recordId, profileId),
  };
}

export function searchRelatedRecordCandidates(database, options) {
  const profileId = options?.profileId;
  const excludeId = String(options?.excludeId || '').trim();
  const query = String(options?.query || '').trim();
  const requestedLimit = Number(options?.limit);
  const limit = Math.min(
    Math.max(Number.isFinite(requestedLimit) ? requestedLimit : RELATED_RECORD_SEARCH_LIMIT, 1),
    RELATED_RECORD_SEARCH_LIMIT
  );

  const params = [profileId];
  let sql = `
    ${RELATED_RECORD_SELECT}
    WHERE r.profileId = ?
      AND (c.itemType IS NULL OR c.itemType != 'separator')
      AND (c.parentId IS NULL OR c.parentId = '')
  `;

  if (excludeId) {
    sql += ' AND r.id != ?';
    params.push(excludeId);
  }

  if (query) {
    const like = `%${escapeLikePattern(query)}%`;
    sql += ` AND (c.name LIKE ? ESCAPE '!' COLLATE NOCASE OR r.data LIKE ? ESCAPE '!' COLLATE NOCASE OR COALESCE(r.related_label, '') LIKE ? ESCAPE '!' COLLATE NOCASE)`;
    params.push(like, like, like);
  }

  sql += query
    ? ' ORDER BY c.name COLLATE NOCASE ASC, r.updatedAt DESC'
    : ' ORDER BY r.updatedAt DESC';
  sql += ' LIMIT ?';
  params.push(limit);

  return database.prepare(sql).all(...params).map((row) => mapRelatedRecordRow(row));
}

export function replaceRelatedRecordIds(database, sourceId, ids, existingIds) {
  const source = database.prepare('SELECT 1 AS found FROM records WHERE id = ?').get(sourceId);
  if (!source) {
    throw new Error('레코드를 찾을 수 없습니다.');
  }

  const normalized = normalizeRelatedRecordIds(ids, sourceId, existingIds);
  if (!normalized.ok) {
    throw new Error(normalized.error);
  }

  const keep = new Set(normalized.ids);
  const now = new Date().toISOString();
  const preserveSync = [sourceId, ...normalized.ids].some((id) => getRecordGroupInfo(database, id).syncEnabled);

  const apply = database.transaction(() => {
    const existing = database.prepare(`
      SELECT source_record_id, target_record_id
      FROM record_references
      WHERE source_record_id = ? OR target_record_id = ?
    `).all(sourceId, sourceId);

    const deleteStmt = database.prepare(`
      DELETE FROM record_references
      WHERE source_record_id = ? AND target_record_id = ?
    `);

    existing.forEach((row) => {
      const other = row.source_record_id === sourceId ? row.target_record_id : row.source_record_id;
      if (!keep.has(other)) {
        deleteStmt.run(row.source_record_id, row.target_record_id);
      }
    });

    const findLink = database.prepare(`
      SELECT source_record_id, target_record_id
      FROM record_references
      WHERE (source_record_id = ? AND target_record_id = ?)
         OR (source_record_id = ? AND target_record_id = ?)
    `);
    const insertStmt = database.prepare(`
      INSERT INTO record_references (source_record_id, target_record_id, sort_order, created_at)
      VALUES (?, ?, ?, ?)
    `);
    const updateOutgoing = database.prepare(`
      UPDATE record_references
      SET sort_order = ?
      WHERE source_record_id = ? AND target_record_id = ?
    `);

    normalized.ids.forEach((targetId, index) => {
      const link = findLink.get(sourceId, targetId, targetId, sourceId);
      if (!link) {
        insertStmt.run(sourceId, targetId, index, now);
        return;
      }
      if (link.source_record_id === sourceId) {
        updateOutgoing.run(index, sourceId, targetId);
      }
    });
  });

  apply();
  rebuildRelatedGroups(
    database,
    [sourceId, ...normalized.ids],
    preserveSync ? { syncEnabled: true } : {},
  );
  return { ok: true };
}

export function reconcileRelatedGroupLinks(database, seedRecordId, existingIds, removedIds = []) {
  const seed = String(seedRecordId || '').trim();
  if (!seed) return;

  const groupBefore = getRecordGroupInfo(database, seed);
  const linkComponent = listRelatedComponentIds(database, seed);
  const groupMembers = groupBefore.groupId
    ? listRelatedGroupMemberIds(database, groupBefore.groupId)
    : [];
  const componentBefore = [...new Set([...linkComponent, ...groupMembers])];
  const removed = new Set(
    (Array.isArray(removedIds) ? removedIds : [])
      .map((id) => String(id || '').trim())
      .filter(Boolean)
  );

  if (removed.size > 0) {
    componentBefore.forEach((memberId) => {
      const nextIds = listRelatedRecordIds(database, memberId).filter((id) => !removed.has(id));
      replaceRelatedRecordIds(database, memberId, nextIds, existingIds);
    });
  }

  const component = listRelatedComponentIds(database, seed);
  const shared = new Set([...component, ...componentBefore.filter((id) => !removed.has(id))]);
  component.forEach((memberId) => {
    listRelatedRecordIds(database, memberId).forEach((id) => shared.add(id));
  });

  const sharedIds = [...shared].filter((id) => existingIds.has(id));
  sharedIds.forEach((memberId) => {
    const nextIds = sharedIds.filter((id) => id !== memberId);
    if (nextIds.length > MAX_RELATED_RECORDS) {
      throw new Error('그룹 연동 시 관련 레코드 한도(100개)를 넘는 멤버가 있습니다.');
    }
    replaceRelatedRecordIds(database, memberId, nextIds, existingIds);
  });
}

function listRelatedClosureIds(database, seedIds) {
  const seen = new Set();
  const pending = (Array.isArray(seedIds) ? seedIds : [])
    .map((id) => String(id || '').trim())
    .filter(Boolean);

  while (pending.length > 0) {
    const current = pending.pop();
    if (!current || seen.has(current)) continue;
    seen.add(current);
    listRelatedRecordIds(database, current).forEach((id) => pending.push(id));
    const info = getRecordGroupInfo(database, current);
    if (info.groupId) {
      listRelatedGroupMemberIds(database, info.groupId).forEach((id) => pending.push(id));
    }
  }

  return [...seen];
}

export function saveRelatedRecordIds(database, sourceId, relatedPayload, profileId) {
  const normalized = normalizeRelatedRecordsPayload(relatedPayload);
  if (!normalized.ok) {
    throw new Error(normalized.error);
  }
  if (normalized.skipped) return;

  if (normalized.hasLabel) {
    setRecordRelatedLabel(database, sourceId, normalized.label);
  }

  const existingIds = listProfileRecordIds(database, profileId);
  const previousIds = listRelatedRecordIds(database, sourceId);
  const groupBefore = getRecordGroupInfo(database, sourceId);

  const targetIds = normalizeRelatedRecordIds(normalized.ids, sourceId, existingIds);
  if (!targetIds.ok) {
    throw new Error(targetIds.error);
  }

  // 연동은 그룹 속성이다. 그룹 밖 레코드의 기본값(꺼짐)으로 기존 연동을 끄지 않는다.
  // 끄기는 이미 연동된 레코드에서 disableSync가 명시된 경우만 허용한다.
  const closureBefore = listRelatedClosureIds(database, [sourceId, ...previousIds, ...targetIds.ids]);
  const touchedSync = closureBefore.some((id) => getRecordGroupInfo(database, id).syncEnabled);
  const syncEnabled = normalized.disableSync && groupBefore.syncEnabled
    ? false
    : Boolean(touchedSync || normalized.syncEnabled);

  const removedIds = previousIds.filter((id) => !targetIds.ids.includes(id));

  replaceRelatedRecordIds(database, sourceId, targetIds.ids, existingIds);

  // 연동이 켜져 있으면 추가/해제 모두 그룹 전체에 맞춘다.
  if (syncEnabled) {
    reconcileRelatedGroupLinks(database, sourceId, existingIds, removedIds);
  }

  const affected = listRelatedClosureIds(database, [
    sourceId,
    ...previousIds,
    ...targetIds.ids,
    ...closureBefore,
  ]);
  rebuildRelatedGroups(database, affected, { syncEnabled });
  setRelatedGroupSyncEnabled(database, sourceId, syncEnabled);
  rebuildRelatedGroups(
    database,
    listRelatedClosureIds(database, [sourceId]),
    { syncEnabled },
  );
}

export function deleteRelatedRecordLinks(database, recordId) {
  const componentBefore = listRelatedComponentIds(database, recordId);
  database.prepare(
    'DELETE FROM record_references WHERE source_record_id = ? OR target_record_id = ?'
  ).run(recordId, recordId);
  setRecordGroupId(database, recordId, null);
  rebuildRelatedGroups(database, componentBefore.filter((id) => id !== recordId));
  deleteOrphanRelatedGroups(database);
}

export function deleteRelatedRecordLinksForCategories(database, profileId, categoryIds) {
  if (!Array.isArray(categoryIds) || categoryIds.length === 0) return;
  const placeholders = getSqlPlaceholders(categoryIds.length);
  const categoryRecordIds = database.prepare(`
    SELECT id FROM records WHERE profileId = ? AND categoryId IN (${placeholders})
  `).all(profileId, ...categoryIds).map((row) => row.id);

  const affected = new Set(categoryRecordIds);
  categoryRecordIds.forEach((id) => {
    listRelatedRecordIds(database, id).forEach((neighbor) => affected.add(neighbor));
  });

  database.prepare(`
    DELETE FROM record_references
    WHERE source_record_id IN (
      SELECT id FROM records WHERE profileId = ? AND categoryId IN (${placeholders})
    )
       OR target_record_id IN (
      SELECT id FROM records WHERE profileId = ? AND categoryId IN (${placeholders})
    )
  `).run(profileId, ...categoryIds, profileId, ...categoryIds);

  database.prepare(`
    UPDATE records SET related_group_id = NULL
    WHERE profileId = ? AND categoryId IN (${placeholders})
  `).run(profileId, ...categoryIds);

  rebuildRelatedGroups(database, [...affected]);
  deleteOrphanRelatedGroups(database);
}

export function deleteRelatedRecordLinksForProfile(database, profileId) {
  database.prepare(`
    DELETE FROM record_references
    WHERE source_record_id IN (SELECT id FROM records WHERE profileId = ?)
       OR target_record_id IN (SELECT id FROM records WHERE profileId = ?)
  `).run(profileId, profileId);
  database.prepare(`
    UPDATE records SET related_group_id = NULL WHERE profileId = ?
  `).run(profileId);
  deleteOrphanRelatedGroups(database);
}
