import { resolveFilePath } from './pathResolver';

export interface ViewerRecordNavigationItem {
  recordId: string;
  categoryId: string;
  filePath: string;
}

interface NavigationRecord {
  id: string;
  categoryId: string;
  data: Record<string, unknown>;
}

interface NavigationFileField {
  id: string;
  thumbnailOnly?: boolean;
  pathMode?: 'direct' | 'base';
  basePath?: string;
}

export interface ViewerNavigationSnapshot<T> {
  key: string;
  list: T[];
}

export function viewerNavigationListKey(input: {
  categoryId: string;
  searchTerm: string;
  multiSearchTerms: string[];
  searchField: string;
  fileTypeFilter: string;
  sortField: string;
  sortDirection: string;
}) {
  return [
    input.categoryId,
    input.searchTerm.trim().toLowerCase(),
    input.multiSearchTerms.join('\u0001'),
    input.searchField,
    input.fileTypeFilter,
    input.sortField,
    input.sortDirection,
  ].join('\u0000');
}

/** 뷰어를 연 목록을 유지한다. 검색·정렬·필터가 바뀌면 그 시점의 목록으로 바꾼다. */
export function resolveViewerNavigationList<T>(
  currentList: T[],
  remembered: ViewerNavigationSnapshot<T> | null,
  nextKey: string,
): ViewerNavigationSnapshot<T> {
  if (remembered && remembered.key === nextKey) return remembered;
  return { key: nextKey, list: currentList };
}

export function listViewableRecordNavigation(
  records: NavigationRecord[],
  fileField?: NavigationFileField | null,
): ViewerRecordNavigationItem[] {
  if (!fileField || fileField.thumbnailOnly) return [];

  return records.flatMap((record) => {
    const rawPath = record.data[fileField.id];
    const filePath = resolveFilePath(typeof rawPath === 'string' ? rawPath : null, fileField);
    if (!filePath) return [];
    return [{
      recordId: record.id,
      categoryId: record.categoryId,
      filePath,
    }];
  });
}
