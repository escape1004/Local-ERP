import { expect, test } from 'vitest';
import {
  listViewableRecordNavigation,
  resolveViewerNavigationList,
  viewerNavigationListKey,
} from './viewerRecordNavigation';

const fileField = { id: 'file', pathMode: 'direct' as const };

function record(id: string, filePath: unknown) {
  return {
    id,
    categoryId: 'cat',
    data: { file: filePath },
  };
}

test('keeps only records that can open the viewer, in the given list order', () => {
  const list = listViewableRecordNavigation([
    record('a', ''),
    record('b', 'D:\\clips\\b.mp4'),
    record('c', '-'),
    record('d', null),
    record('e', 'E:\\pics\\e.png'),
  ], fileField);

  expect(list.map((item) => item.recordId)).toEqual(['b', 'e']);
  expect(list[0]).toEqual({ recordId: 'b', categoryId: 'cat', filePath: 'D:\\clips\\b.mp4' });
});

test('drops every record when the file field is thumbnail-only', () => {
  expect(listViewableRecordNavigation([
    record('a', 'D:\\clips\\a.mp4'),
  ], { ...fileField, thumbnailOnly: true })).toEqual([]);
});

test('resolves a base-path attachment before keeping the record', () => {
  const list = listViewableRecordNavigation([
    record('a', 'clip.mp4'),
  ], { id: 'file', pathMode: 'base', basePath: 'D:\\media\\' });

  expect(list).toEqual([{ recordId: 'a', categoryId: 'cat', filePath: 'D:\\media\\clip.mp4' }]);
});

test('remembers the list from when the viewer opened until search changes it', () => {
  const opened = [{ recordId: 'b', categoryId: 'cat', filePath: 'b.mp4' }];
  const searched = [{ recordId: 'e', categoryId: 'cat', filePath: 'e.png' }];
  const openKey = viewerNavigationListKey({
    categoryId: 'cat',
    searchTerm: '',
    multiSearchTerms: [],
    searchField: 'all',
    fileTypeFilter: 'all',
    sortField: '',
    sortDirection: 'asc',
  });
  const searchKey = viewerNavigationListKey({
    categoryId: 'cat',
    searchTerm: 'poster',
    multiSearchTerms: [],
    searchField: 'all',
    fileTypeFilter: 'all',
    sortField: '',
    sortDirection: 'asc',
  });

  const snapshot = resolveViewerNavigationList(opened, null, openKey);
  const unchanged = resolveViewerNavigationList(
    [{ recordId: 'new', categoryId: 'cat', filePath: 'new.mp4' }],
    snapshot,
    openKey,
  );
  const afterSearch = resolveViewerNavigationList(searched, unchanged, searchKey);

  expect(unchanged).toBe(snapshot);
  expect(unchanged.list).toEqual(opened);
  expect(afterSearch.list).toEqual(searched);
  expect(afterSearch.key).toBe(searchKey);
});
