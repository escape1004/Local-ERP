import React from 'react';
import { ChevronDown, ChevronRight, Pencil, Search } from 'lucide-react';
import type { RelatedRecordSummary } from '../../types';
import { useERPStore } from '../../hooks/useERPStore';
import { resolveFilePath } from '../../lib/pathResolver';
import { getCategoryFileField } from '../../lib/referringRecords';
import { Input } from '../ui/input';
import { Button } from '../ui/button';
import { ConfirmDialog } from '../ui/confirm-dialog';
import { ThumbnailCell } from './ThumbnailCell';

const MAX_RELATED_RECORDS = 100;
const MAX_LABEL_LENGTH = 40;

function mergeKnown(
  current: RelatedRecordSummary[],
  incoming: RelatedRecordSummary[],
): RelatedRecordSummary[] {
  const map = new Map(current.map((item) => [item.id, item]));
  incoming.forEach((item) => map.set(item.id, item));
  return [...map.values()];
}

function normalizeIds(value: string[] = []): string[] {
  const seen = new Set<string>();
  const next: string[] = [];
  value.forEach((entry) => {
    const id = String(entry || '').trim();
    if (!id || seen.has(id)) return;
    seen.add(id);
    next.push(id);
  });
  return next;
}

export const RelatedRecordsEditor: React.FC<{
  sourceRecordId?: string;
  value: string[];
  onChange: (value: string[]) => void;
  label: string;
  onLabelChange: (label: string) => void;
  syncEnabled: boolean;
  onSyncEnabledChange: (enabled: boolean) => void;
}> = ({
  sourceRecordId,
  value,
  onChange,
  label,
  onLabelChange,
  syncEnabled,
  onSyncEnabledChange,
}) => {
  const categories = useERPStore((state) => state.categories);
  const categoryById = React.useMemo(
    () => new Map(categories.map((category) => [category.id, category])),
    [categories],
  );
  const ids = React.useMemo(() => normalizeIds(value), [value]);
  const [expanded, setExpanded] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const [results, setResults] = React.useState<RelatedRecordSummary[]>([]);
  const [known, setKnown] = React.useState<RelatedRecordSummary[]>([]);
  const [labelEditing, setLabelEditing] = React.useState(false);
  const [groupSize, setGroupSize] = React.useState(1);
  const [syncEnableConfirmOpen, setSyncEnableConfirmOpen] = React.useState(false);
  const [syncDisableConfirmOpen, setSyncDisableConfirmOpen] = React.useState(false);
  const labelInputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    setLabelEditing(false);
  }, [sourceRecordId, expanded]);

  React.useEffect(() => {
    if (!labelEditing) return;
    labelInputRef.current?.focus();
    labelInputRef.current?.select();
  }, [labelEditing]);

  React.useEffect(() => {
    if (!sourceRecordId) {
      setGroupSize(Math.max(1, ids.length + 1));
      return undefined;
    }

    let cancelled = false;
    window.electronAPI.listRelatedRecords(sourceRecordId)
      .then((state) => {
        if (!cancelled) {
          setKnown((current) => mergeKnown(current, state.records));
          setGroupSize(Math.max(1, Number(state.groupSize) || 1));
        }
      })
      .catch((error) => {
        console.error('Failed to load related records:', error);
      });

    return () => {
      cancelled = true;
    };
  }, [ids.length, sourceRecordId]);

  React.useEffect(() => {
    if (!expanded) return undefined;

    let cancelled = false;
    const handle = window.setTimeout(() => {
      window.electronAPI.searchRelatedRecords({
        query,
        excludeId: sourceRecordId,
      }).then((rows) => {
        if (cancelled) return;
        setResults(rows);
        setKnown((current) => mergeKnown(current, rows));
      }).catch((error) => {
        console.error('Failed to search related records:', error);
        if (!cancelled) setResults([]);
      });
    }, query.trim() ? 200 : 0);

    return () => {
      cancelled = true;
      window.clearTimeout(handle);
    };
  }, [expanded, query, sourceRecordId]);

  const selected = ids.map((id) => {
    const candidate = known.find((item) => item.id === id);
    if (candidate) return candidate;
    return {
      id,
      categoryId: '',
      categoryName: '',
      label: id,
      record: { id, categoryId: '', data: {} },
    } as RelatedRecordSummary;
  });
  const selectedIds = new Set(ids);
  const unselectedMatches = results.filter((candidate) => (
    candidate.id !== sourceRecordId && !selectedIds.has(candidate.id)
  ));
  const listItems = [...selected, ...unselectedMatches];
  const atLimit = ids.length >= MAX_RELATED_RECORDS;
  const estimatedGroupSize = Math.max(groupSize, ids.length + 1);

  const setIds = (next: string[]) => {
    onChange(normalizeIds(next));
  };

  const toggle = (id: string) => {
    if (selectedIds.has(id)) {
      setIds(ids.filter((item) => item !== id));
      return;
    }
    if (atLimit) return;
    setIds([...ids, id]);
  };

  const renderListItem = (candidate: RelatedRecordSummary) => {
    const checked = selectedIds.has(candidate.id);
    const relatedCategory = categoryById.get(candidate.categoryId || candidate.record?.categoryId || '');
    const fileField = relatedCategory ? getCategoryFileField(relatedCategory) : undefined;
    const filePath = fileField
      ? resolveFilePath(candidate.record?.data?.[fileField.id], fileField) || undefined
      : undefined;

    return (
      <label
        key={candidate.id}
        className="flex min-w-0 cursor-pointer items-center gap-3 border-b border-gray-700 px-3 py-2 last:border-0 hover:bg-discord-hover"
      >
        <input
          type="checkbox"
          checked={checked}
          disabled={!checked && atLimit}
          onChange={() => toggle(candidate.id)}
          className="accent-discord-accent"
        />
        <div className="pointer-events-none shrink-0">
          <ThumbnailCell
            filePath={filePath}
            record={candidate.record}
            thumbnailFit="cover"
            thumbnailOnly
            showStatusIcons={false}
            videoHoverPreviewEnabled={false}
            sizeClassName="h-14 w-14"
            onThumbnailClick={() => undefined}
          />
        </div>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-xs font-normal text-discord-muted">
            {candidate.categoryName || '레코드'}
          </span>
          <span className="mt-0.5 flex min-w-0 items-center gap-2">
            {candidate.relationLabel ? (
              <span className="inline-flex h-5 shrink-0 items-center rounded bg-yellow-500/20 px-1.5 text-[11px] font-medium leading-none text-yellow-300">
                {candidate.relationLabel}
              </span>
            ) : null}
            <strong className="truncate text-sm font-semibold leading-5 text-discord-text">
              {candidate.label}
            </strong>
          </span>
          {candidate.subtitle ? (
            <span className="mt-0.5 block truncate text-sm text-discord-text">{candidate.subtitle}</span>
          ) : null}
        </span>
      </label>
    );
  };

  return (
    <section className="rounded-lg border border-gray-700 bg-discord-sidebar">
      <button
        type="button"
        onClick={() => setExpanded((current) => !current)}
        className="flex w-full items-center gap-2 px-4 py-3 text-left hover:bg-discord-hover"
        aria-expanded={expanded}
      >
        {expanded ? (
          <ChevronDown size={16} className="shrink-0 text-discord-muted" />
        ) : (
          <ChevronRight size={16} className="shrink-0 text-discord-muted" />
        )}
        <span className="text-sm font-medium text-discord-text">관련 레코드</span>
        {ids.length > 0 && (
          <span className="text-xs text-discord-muted">{ids.length}</span>
        )}
      </button>

      {expanded && (
        <div className="space-y-3 border-t border-gray-700 px-4 pb-4 pt-3">
          <p className="text-xs text-discord-muted">
            관계 필드와 별개로, 카테고리에 상관없이 레코드를 연결합니다. 아래에서 지정한 표시 라벨은 다른 레코드의 관련 목록에 이 레코드가 나타날 때 사용됩니다.
          </p>

          <div>
            <label className="mb-1.5 block text-xs text-discord-muted" htmlFor="related-record-label">
              이 레코드의 표시 라벨
            </label>
            <div className="flex items-center gap-2">
              <Input
                ref={labelInputRef}
                id="related-record-label"
                value={label}
                onChange={(event) => onLabelChange(event.target.value.slice(0, MAX_LABEL_LENGTH))}
                placeholder="예: 주연, 원작 (선택)"
                maxLength={MAX_LABEL_LENGTH}
                disabled={!labelEditing}
                readOnly={!labelEditing}
                className="h-9 flex-1 bg-discord-bg border-gray-600 text-sm text-discord-text disabled:cursor-default disabled:opacity-70"
              />
              <Button
                type="button"
                variant="ghost"
                className="h-9 w-9 shrink-0 p-0 text-discord-muted hover:bg-discord-hover hover:text-discord-text"
                aria-label={labelEditing ? '표시 라벨 수정 완료' : '표시 라벨 수정'}
                title={labelEditing ? '완료' : '수정'}
                onClick={() => setLabelEditing((current) => !current)}
              >
                <Pencil size={14} />
              </Button>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={syncEnabled}
            onClick={() => {
              if (syncEnabled) {
                setSyncDisableConfirmOpen(true);
                return;
              }
              setSyncEnableConfirmOpen(true);
            }}
            className="flex w-full items-start gap-2 rounded border border-gray-700 bg-discord-bg px-3 py-2.5 text-left hover:bg-discord-hover"
          >
            <span
              aria-hidden
              className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border ${
                syncEnabled
                  ? 'border-discord-accent bg-discord-accent text-white'
                  : 'border-gray-500 bg-transparent'
              }`}
            >
              {syncEnabled ? (
                <span className="text-[10px] font-bold leading-none">✓</span>
              ) : null}
            </span>
            <span className="min-w-0">
              <span className="block text-sm text-discord-text">연결된 레코드와 함께 관리</span>
              <span className="mt-0.5 block text-xs text-discord-muted">
                {syncEnabled
                  ? `저장 시 그룹의 관련 연결이 모두 같아집니다. 서로 달랐던 기존 연결도 합쳐집니다.${estimatedGroupSize > 1 ? ` (그룹 ${estimatedGroupSize}개)` : ''}`
                  : '꺼져 있으면 이 레코드의 연결만 바뀝니다. 켜면 이미 연결된 레코드들의 관련 목록까지 하나로 맞춥니다.'}
              </span>
            </span>
          </button>

          <div className="relative">
            <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-discord-muted" />
            <Input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="제목 또는 카테고리 검색"
              aria-label="관련 레코드 검색"
              className="h-9 bg-discord-bg border-gray-600 pl-8 text-sm text-discord-text"
            />
          </div>

          <div className="max-h-52 overflow-y-auto rounded border border-gray-700 bg-discord-bg discord-scrollbar">
            {listItems.length > 0 ? listItems.map(renderListItem) : (
              <p className="px-3 py-4 text-xs text-discord-muted">
                {query.trim() ? '검색 결과가 없습니다.' : '검색 가능한 레코드가 없습니다.'}
              </p>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={syncEnableConfirmOpen}
        onClose={() => setSyncEnableConfirmOpen(false)}
        onConfirm={() => onSyncEnabledChange(true)}
        title="연결된 레코드와 함께 관리"
        message="저장하면 이 레코드와 이미 연결된 레코드들의 관련 목록이 모두 같아집니다. 서로 다르게 연결돼 있던 항목도 그룹 전체에 합쳐지며, 이후 추가·해제도 함께 반영됩니다."
        confirmText="연동 사용"
        cancelText="취소"
        variant="warning"
      />

      <ConfirmDialog
        isOpen={syncDisableConfirmOpen}
        onClose={() => setSyncDisableConfirmOpen(false)}
        onConfirm={() => onSyncEnabledChange(false)}
        title="연동 해제"
        message="연동을 끄면 지금부터 이 레코드의 관련 연결만 따로 저장됩니다. 이미 같은 목록으로 맞춰 둔 다른 레코드의 연결은 그대로 남습니다."
        confirmText="연동 끄기"
        cancelText="취소"
        variant="warning"
      />
    </section>
  );
};
