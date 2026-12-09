import type { BrowserDownloadItem, BrowserDownloadKind } from './lib/browserDownloads';
import type { BrowserHistoryItem } from './lib/browserHistory';

export type { BrowserHistoryItem } from './lib/browserHistory';
export type { BrowserDownloadItem, BrowserDownloadKind, BrowserDownloadState } from './lib/browserDownloads';
export type { BrowserPageImage } from './lib/browserPageImages';

export type CategoryItemType = 'category' | 'separator';

export interface Category {
  id: string;
  profileId?: string;
  name: string;
  itemType?: CategoryItemType;
  memo?: string;
  parentId?: string;
  fields: FieldDefinition[];
  order: number;
  createdAt: string;
  updatedAt: string;
}

export interface NewCategory {
  name: string;
  itemType?: CategoryItemType;
  memo?: string;
  parentId?: string;
  fields: FieldDefinition[];
  order: number;
  createdAt: string;
  updatedAt: string;
}

export interface CategoryUpdate {
  name: string;
  itemType?: CategoryItemType;
  memo?: string;
  parentId?: string;
  fields: FieldDefinition[];
  order?: number;
  order_num?: number;
}

export interface FieldDefinition {
  id: string;
  name: string;
  type: 'text' | 'number' | 'percentage' | 'date' | 'select' | 'relation' | 'file' | 'checkbox' | 'longtext';
  required: boolean;
  unique: boolean;
  order: number;
  enableTranslation?: boolean;
  textPrefix?: string;
  textSuffix?: string;
  pathMode?: 'direct' | 'base';
  basePath?: string;
  thumbnailOnly?: boolean;
  options?: string[];
  relationCategoryId?: string;
  multiple?: boolean;
  isAddingOption?: boolean;
  newOption?: string;
  hidden?: boolean;
  displayFieldId?: string;
  subDisplayFieldId?: string;
  filenamePattern?: string;
  filenameTokenFields?: Record<string, string>;
}

export interface DataRecord {
  id: string;
  profileId?: string;
  categoryId: string;
  data: Record<string, any>;
  createdAt: string;
  updatedAt: string;
  duration?: number;
  thumbnailPath?: string;
  thumbnailTimestamp?: number;
}

export interface RelatedRecordsSavePayload {
  ids: string[];
  label?: string;
  syncEnabled?: boolean;
  applyToGroup?: boolean;
  disableSync?: boolean;
}

export interface NewRecord {
  id?: string;
  categoryId: string;
  data: any;
  createdAt?: string;
  updatedAt?: string;
  relatedRecordIds?: string[];
  relatedLabel?: string;
  relatedSyncEnabled?: boolean;
  relatedApplyToGroup?: boolean;
  relatedDisableSync?: boolean;
}

export interface RelatedRecordSummary {
  id: string;
  categoryId: string;
  categoryName: string;
  label: string;
  subtitle?: string;
  relationLabel?: string;
  thumbnailPath?: string | null;
  record: DataRecord;
}

export interface RelatedRecordsState {
  label: string;
  syncEnabled: boolean;
  groupId?: string | null;
  groupSize: number;
  records: RelatedRecordSummary[];
}

export interface RelatedRecordSearchPayload {
  query?: string;
  excludeId?: string;
  limit?: number;
}

// DB 뷰어 관련 타입
export interface TableData {
  columns: Array<{ name: string; hidden: boolean }>;
  rows: any[];
  total: number;
  page: number;
  pageSize: number;
}

// 썸네일 동기화 관련 타입
export interface ThumbnailSyncCheckResult {
  totalRecords: number;
  dbOnly: Array<{
    recordId: string;
    dbPath: string;
    filePath: string;
  }>;
  fileOnly: Array<{
    recordId: string;
    hashPath: string;
    filePath: string;
  }>;
  bothExist: number;
  neitherExist: number;
}

export interface ThumbnailSyncCleanupOptions {
  removeDbOnly?: boolean; // DB에만 있고 파일이 없으면 DB에서 제거
  addFileOnly?: boolean;  // 파일만 있고 DB에 없으면 DB에 추가
  dryRun?: boolean;       // 실제 변경하지 않고 시뮬레이션만
}

export interface ThumbnailSyncCleanupResult {
  removedFromDb: number;
  addedToDb: number;
  errors: Array<{
    recordId: string;
    error: string;
  }>;
}

export interface DeleteCategoryResult {
  success: boolean;
  thumbnailCleanupCount: number;
  relationCleanupCount: number;
}

export interface Config {
  dbPath: string;
  backupDir: string;
  backupInterval: number;
  backupEnabled?: boolean;
  rememberWindowBounds?: boolean;
  categoryOrderLocked?: boolean;
  rememberBrowserWindowBounds?: boolean;
  browserStartupMode?: 'newtab' | 'continue';
  muteInactiveBrowserTabs?: boolean;
  browserTrackerBlocking?: boolean;
  browserBlockedDomains?: string[];
  browserLastTabs?: string[];
  browserLastTabIndex?: number;
  muteAudioWhenBackgrounded?: boolean;
  zoomPercent?: number;
  hasAppPassword?: boolean;
  passwordLockMaxAttempts?: number;
  passwordLockDurationMinutes?: number;
  passwordLockUntil?: number | null;
  idleLockMinutes?: number;
  hasOpenAiApiKey?: boolean;
  videoSeekSeconds?: number;
  videoAutoPlay?: boolean;
  listThumbnailFit?: 'cover' | 'contain';
  videoHoverPreviewEnabled?: boolean;
  thumbnailPreviewScale?: number;
  defaultGalleryZoom?: number;
  dateParseFormats?: string[];
  translationTargetLanguage?: string;
  translationModel?: string;
  translationDisplayMode?: 'tooltip' | 'inline-hover' | 'click-toggle';
}

export interface BrowserIdleState {
  focused: boolean;
  lastActivityAt: number;
  hasPlayingMedia: boolean;
}

export interface BrowserExtensionInstallInfo {
  success: boolean;
  origin?: string;
  port?: number;
  ready?: boolean;
  chromiumExtensionId?: string;
  firefoxExtensionId?: string;
  braveInstalled?: boolean;
  firefoxInstalled?: boolean;
  braveDir?: string;
  firefoxDir?: string;
  braveReady?: boolean;
  firefoxReady?: boolean;
  error?: string;
}

export type AppUpdateStatus =
  | 'idle'
  | 'checking'
  | 'available'
  | 'not-available'
  | 'downloading'
  | 'downloaded'
  | 'error'
  | 'disabled';

export interface AppUpdateState {
  status: AppUpdateStatus;
  currentVersion: string;
  latestVersion: string | null;
  updateAvailable: boolean;
  progress: number;
  transferred: number;
  total: number;
  bytesPerSecond: number;
  error: string | null;
}

export interface Profile {
  id: string;
  name: string;
  avatarColor?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ThumbnailContext {
  recordId?: string;
  categoryId?: string;
  profileId?: string;
  thumbnailPath?: string;
}

export interface DashboardWarningItem {
  id: string;
  categoryId: string;
  recordId: string;
  title: string;
  description: string;
  type: 'missing-file' | 'broken-relation';
}

export interface DashboardWarningsResult {
  totalCount: number;
  counts: {
    missingFiles: number;
    brokenRelations: number;
  };
  items: DashboardWarningItem[];
}

export type BrowserBookmarkSource = 'manual' | 'record';

export const MANUAL_BOOKMARK_FOLDER_ID = '__manual__';
export const BOOKMARK_BAR_FOLDER_ID = '__bar__';

export interface BrowserBookmark {
  id: string;
  title: string;
  url: string;
  subtitle?: string;
  source?: BrowserBookmarkSource;
  recordId?: string | null;
  categoryId?: string | null;
  folderId?: string | null;
  createdAt: string;
}

export interface BrowserManualFolder {
  id: string;
  name: string;
  parentId?: string | null;
  sortOrder?: number;
  createdAt: string;
}

export interface BrowserManualMovePayload {
  kind: 'bookmark' | 'folder';
  id: string;
  parentId?: string | null;
  index: number;
}

export interface BrowserBookmarkFolder {
  id: string;
  name: string;
  kind: 'manual' | 'category';
  children: BrowserBookmarkFolder[];
  bookmarks: BrowserBookmark[];
}

export interface BrowserBookmarkList {
  items: BrowserBookmark[];
  tree: BrowserBookmarkFolder[];
  bar: BrowserBookmark[];
}

export interface BrowserScript {
  id: string;
  name: string;
  enabled: boolean;
  matches: string[];
  matchesJson?: string;
  runAt: 'document-end' | 'document-idle';
  source: string;
  updatedAt: string;
}

export interface BrowserRecordMatch {
  id: string;
  categoryId: string;
  label: string;
  urls: string[];
}

export interface BrowserPasswordSummary {
  id: string;
  origin: string;
  username: string;
  updatedAt: string;
}

export type BrowserMediaTrack = 'av' | 'video' | 'audio';

export interface BrowserVideoQuality {
  url: string;
  label: string;
  width: number | null;
  height: number | null;
  bandwidth: number | null;
  track: BrowserMediaTrack;
}

export interface BrowserDetectedVideo {
  id: string;
  url: string;
  pageUrl: string;
  kind: 'file' | 'hls' | 'dash';
  mime: string;
  bytes: number | null;
  title: string;
  host: string;
  duration: number | null;
  preview: string;
  poster: string;
  width?: number | null;
  height?: number | null;
  qualities: BrowserVideoQuality[];
  audioQualities: BrowserVideoQuality[];
  videoQualities: BrowserVideoQuality[];
}

export interface BrowserPageVideoCapture {
  url: string;
  urls: string[];
  duration: number | null;
  width: number | null;
  height: number | null;
  poster: string;
  preview: string;
}

export interface ElectronAPI {
  getAppUpdateState: () => Promise<AppUpdateState>;
  checkForAppUpdates: () => Promise<AppUpdateState>;
  downloadAppUpdate: () => Promise<AppUpdateState>;
  installAppUpdate: () => Promise<{ success: boolean; error?: string }>;
  onAppUpdateState: (callback: (state: AppUpdateState) => void) => () => void;
  getTables: () => Promise<{ name: string }[]>;
  getTableData: (tableName: string, options?: { page?: number; pageSize?: number }) => Promise<TableData>;
  getDbPath: () => Promise<string>;
  openDbFile: () => Promise<void>;
  addCategory: (category: NewCategory) => Promise<string>;
  updateCategory: (id: string, updates: CategoryUpdate) => Promise<void>;
  deleteCategory: (id: string) => Promise<DeleteCategoryResult>;
  moveCategoryToProfile: (categoryId: string, targetProfileId: string) => Promise<{ success: boolean; error?: string }>;
  exportCategoryRecords: (categoryId: string, format: 'csv' | 'xlsx') => Promise<{ success: boolean; canceled?: boolean; path?: string; recordCount?: number; format?: 'csv' | 'xlsx'; error?: string }>;
  importCategoryRecords: (categoryId: string, format: 'csv' | 'xlsx') => Promise<{ success: boolean; canceled?: boolean; path?: string; importedCount?: number; duplicateCount?: number; skippedCount?: number; unresolvedRelationCount?: number; duplicateFields?: string[]; format?: 'csv' | 'xlsx'; error?: string }>;
  getRecords: (categoryId: string) => Promise<DataRecord[]>;
  addRecord: (record: NewRecord) => Promise<string>;
  updateRecord: (id: string, data: Record<string, any>, relatedRecords?: RelatedRecordsSavePayload | string[]) => Promise<void>;
  deleteRecord: (id: string) => Promise<void>;
  listRelatedRecords: (recordId: string) => Promise<RelatedRecordsState>;
  searchRelatedRecords: (payload: RelatedRecordSearchPayload) => Promise<RelatedRecordSummary[]>;
  exportCategory: (categoryId: string) => Promise<{ success: boolean; path?: string; error?: string }>;
  importCategories: () => Promise<{ success: boolean; importedCount?: number; error?: string }>;
  getCategories: () => Promise<Category[]>;
  backupDatabase: () => Promise<{ success: boolean; path?: string; error?: string }>;
  resetDatabase: () => Promise<{ success: boolean; backupPath?: string; error?: string }>;
  openBackupLocation: () => Promise<{ success: boolean; error?: string }>;
  getConfig: () => Promise<Config>;
  setBackupDir: () => Promise<{ success: boolean; path?: string; error?: string }>;
  setBackupInterval: (minutes: number) => Promise<{ success: boolean; error?: string }>;
  setBackupEnabled: (enabled: boolean) => Promise<{ success: boolean; backupEnabled?: boolean; error?: string }>;
  setRememberWindowBounds: (enabled: boolean) => Promise<{ success: boolean }>;
  setCategoryOrderLocked: (locked: boolean) => Promise<{ success: boolean; categoryOrderLocked?: boolean }>;
  setRememberBrowserWindowBounds: (enabled: boolean) => Promise<{ success: boolean; rememberBrowserWindowBounds?: boolean }>;
  setBrowserStartupMode: (mode: 'newtab' | 'continue') => Promise<{ success: boolean; browserStartupMode?: 'newtab' | 'continue'; error?: string }>;
  setMuteInactiveBrowserTabs: (enabled: boolean) => Promise<{ success: boolean; muteInactiveBrowserTabs?: boolean; error?: string }>;
  setBrowserTrackerBlocking: (enabled: boolean) => Promise<{ success: boolean; browserTrackerBlocking?: boolean; error?: string }>;
  setBrowserBlockedDomains: (domains: string[]) => Promise<{ success: boolean; browserBlockedDomains?: string[]; error?: string }>;
  setMuteAudioWhenBackgrounded: (enabled: boolean) => Promise<{ success: boolean }>;
  setPictureInPictureActive: (active: boolean) => Promise<{ success: boolean }>;
  setViewerFullscreen: (enabled: boolean) => Promise<{ success: boolean; isFullscreen: boolean; error?: string }>;
  onViewerFullscreenChange: (callback: (isFullscreen: boolean) => void) => () => void;
  setZoomPercent: (percent: number) => Promise<{ success: boolean; error?: string }>;
  setDateParseFormats: (formats: string[]) => Promise<{ success: boolean; dateParseFormats?: string[]; error?: string }>;
  setAppPassword: (password: string) => Promise<{ success: boolean; error?: string }>;
  setPasswordLockSettings: (maxAttempts: number, durationMinutes: number) => Promise<{ success: boolean; passwordLockMaxAttempts?: number; passwordLockDurationMinutes?: number; error?: string }>;
  setIdleLockMinutes: (minutes: number) => Promise<{ success: boolean; idleLockMinutes?: number; error?: string }>;
  clearAppPassword: () => Promise<{ success: boolean; error?: string }>;
  verifyAppPassword: (password: string) => Promise<{ success: boolean; locked?: boolean; lockUntil?: number; remainingMs?: number; remainingAttempts?: number; error?: string }>;
  getProfiles: () => Promise<Profile[]>;
  getCurrentProfile: () => Promise<Profile | null>;
  selectProfile: (profileId: string) => Promise<{ success: boolean; profile?: Profile; error?: string }>;
  clearCurrentProfile: () => Promise<{ success: boolean }>;
  createProfile: (payload: { name: string; avatarColor?: string }) => Promise<{ success: boolean; profile?: Profile; error?: string }>;
  updateProfile: (profileId: string, updates: { name?: string; avatarColor?: string }) => Promise<{ success: boolean; profile?: Profile; error?: string }>;
  deleteProfile: (profileId: string) => Promise<{ success: boolean; error?: string }>;
  setVideoSeekSeconds: (seconds: number) => Promise<{ success: boolean; error?: string }>;
  setVideoAutoPlay: (enabled: boolean) => Promise<{ success: boolean; error?: string }>;
  setListThumbnailFit: (fit: 'cover' | 'contain') => Promise<{ success: boolean; error?: string }>;
  setVideoHoverPreviewEnabled: (enabled: boolean) => Promise<{ success: boolean; videoHoverPreviewEnabled?: boolean; error?: string }>;
  setThumbnailPreviewScale: (scale: number) => Promise<{ success: boolean; error?: string }>;
  setDefaultGalleryZoom: (scale: number) => Promise<{ success: boolean; defaultGalleryZoom?: number; error?: string }>;
  setTranslationTargetLanguage: (language: string) => Promise<{ success: boolean; translationTargetLanguage?: string; error?: string }>;
  setTranslationModel: (model: string) => Promise<{ success: boolean; translationModel?: string; error?: string }>;
  setTranslationDisplayMode: (mode: 'tooltip' | 'inline-hover' | 'click-toggle') => Promise<{ success: boolean; translationDisplayMode?: 'tooltip' | 'inline-hover' | 'click-toggle'; error?: string }>;
  setOpenAiApiKey: (apiKey: string) => Promise<{ success: boolean; hasOpenAiApiKey?: boolean; error?: string }>;
  clearOpenAiApiKey: () => Promise<{ success: boolean; hasOpenAiApiKey?: boolean; error?: string }>;
  openExternal: (url: string) => Promise<{ success: boolean; error?: string }>;
  checkFileExists: (filePath: string) => Promise<boolean>;
  getDashboardWarnings: (previewLimit?: number, categoryIds?: string[]) => Promise<DashboardWarningsResult>;
  incrementRecordViewCount: (categoryId: string, recordId: string) => Promise<{ success: boolean; error?: string }>;
  getRecordViewCounts: () => Promise<Array<{ recordId: string; categoryId: string; viewCount: number }>>;
  checkDuplicate: (categoryId: string, fieldId: string, value: any, recordId?: string) => Promise<{ isDuplicate: boolean }>;
  send: (channel: string, ...args: any[]) => void;
  onRandomRecordShortcut: (callback: () => void) => () => void;
  getBrowserPreloadPath: () => Promise<string>;
  getBrowserPartition: () => Promise<string>;
  openBrowserWindow: (url?: string) => Promise<{ success: boolean; error?: string }>;
  closeBrowserWindow: () => Promise<{ success: boolean; error?: string }>;
  getBrowserIdleState: () => Promise<BrowserIdleState>;
  saveBrowserLastUrl: (payload: string | { urls: string[]; activeIndex: number }) => Promise<{ success: boolean }>;
  onBrowserOpenUrl: (callback: (url: string, options?: { background?: boolean }) => void) => () => void;
  onBrowserShortcut: (callback: (action: string) => void) => () => void;
  onMuteInactiveBrowserTabsChange: (callback: (enabled: boolean) => void) => () => void;
  onBrowserPageCommand: (callback: (action: string) => void) => () => void;
  canonicalizeBrowserUrl: (url: string) => Promise<string | null>;
  listBrowserBookmarks: () => Promise<BrowserBookmarkList>;
  addBrowserBookmark: (payload: { url: string; title?: string; folderId?: string | null }) => Promise<{ success: boolean; bookmark?: BrowserBookmark; error?: string }>;
  removeBrowserBookmark: (id: string) => Promise<{ success: boolean; error?: string }>;
  renameBrowserBookmark: (payload: { id: string; title: string }) => Promise<{ success: boolean; items?: BrowserBookmark[]; tree?: BrowserBookmarkFolder[]; bar?: BrowserBookmark[]; error?: string }>;
  addBrowserBookmarkFolder: (payload?: { name?: string; parentId?: string | null }) => Promise<{ success: boolean; folder?: BrowserManualFolder; error?: string }>;
  renameBrowserBookmarkFolder: (payload: { id: string; name: string }) => Promise<{ success: boolean; folder?: BrowserManualFolder; error?: string }>;
  removeBrowserBookmarkFolder: (id: string) => Promise<{ success: boolean; error?: string }>;
  moveManualBookmarkItem: (payload: BrowserManualMovePayload) => Promise<{ success: boolean; items?: BrowserBookmark[]; tree?: BrowserBookmarkFolder[]; bar?: BrowserBookmark[]; error?: string }>;
  listBrowserScripts: () => Promise<BrowserScript[]>;
  saveBrowserScript: (payload: Partial<BrowserScript> & { name?: string; source?: string; matches?: string[] }) => Promise<{ success: boolean; script?: BrowserScript; error?: string }>;
  deleteBrowserScript: (id: string) => Promise<{ success: boolean; error?: string }>;
  findBrowserRecordsByUrl: (url: string) => Promise<BrowserRecordMatch[]>;
  generateBrowserScript: (payload: {
    url: string;
    intent?: string;
    messages?: { role: 'user' | 'assistant'; content: string }[];
    selectedHtml?: string;
    pageHtml?: string;
    title?: string;
    includePageContext?: boolean;
  }) => Promise<{
    success: boolean;
    reply?: string;
    display?: string;
    name?: string;
    matches?: string[];
    source?: string;
    error?: string;
  }>;
  listBrowserPasswords: () => Promise<BrowserPasswordSummary[]>;
  commitBrowserPassword: (pendingId: string) => Promise<{ success: boolean; updated?: boolean; skipped?: string; error?: string }>;
  dismissBrowserPassword: (pendingId: string) => Promise<{ success: boolean; error?: string }>;
  deleteBrowserPassword: (id: string) => Promise<{ success: boolean; error?: string }>;
  neverSaveBrowserOrigin: (origin: string) => Promise<{ success: boolean; origin?: string; error?: string }>;
  listBrowserPageVideos: (payload: {
    pageUrl: string;
    pageTitle?: string;
    urls?: string[];
    captures?: BrowserPageVideoCapture[];
    enrich?: boolean;
  }) => Promise<BrowserDetectedVideo[]>;
  downloadBrowserPageVideo: (payload: {
    pageUrl: string;
    id?: string;
    url?: string;
    qualityUrl?: string;
    track?: BrowserMediaTrack;
  }) => Promise<{ success: boolean; path?: string; error?: string }>;
  previewBrowserPageVideo: (payload: {
    pageUrl: string;
    id?: string;
    url?: string;
    qualityUrl?: string;
  }) => Promise<{ success: boolean; path?: string; error?: string }>;
  listBrowserHistory: (limit?: number) => Promise<BrowserHistoryItem[]>;
  deleteBrowserHistoryItem: (id: string) => Promise<{ success: boolean; error?: string }>;
  clearBrowserHistory: () => Promise<{ success: boolean; error?: string }>;
  listBrowserDownloads: () => Promise<BrowserDownloadItem[]>;
  openBrowserDownload: (id: string) => Promise<{ success: boolean; error?: string }>;
  showBrowserDownloadInFolder: (id: string) => Promise<{ success: boolean; error?: string }>;
  deleteBrowserDownload: (id: string) => Promise<{ success: boolean; error?: string }>;
  clearBrowserDownloads: () => Promise<{ success: boolean; error?: string }>;
  downloadBrowserFiles: (payload: {
    files: Array<{ url: string; filename?: string; kind?: BrowserDownloadKind }>;
  }) => Promise<{ success: boolean; folder?: string; items?: Array<{ id: string; url: string; filePath: string }>; error?: string }>;
  onBrowserDownloadsChange: (callback: (items: BrowserDownloadItem[]) => void) => () => void;
  getBrowserExtensionInstallInfo: () => Promise<BrowserExtensionInstallInfo>;
  openBrowserExtensionFolder: (kind: 'brave' | 'firefox') => Promise<{ success: boolean; dir?: string; error?: string }>;
  openExternalBrowserForExtension: (payload: {
    browser: 'brave' | 'firefox';
    url?: string;
  }) => Promise<{ success: boolean; error?: string }>;
  openFile: (filePath: string) => Promise<{ success: boolean; error?: string }>;
  generateThumbnail: (filePath: string) => Promise<string | null>;
  getThumbnailDataUrl: (filePath: string) => Promise<string | null>;
  getThumbnailDataUrlHybrid: (record: any, filePath: string) => Promise<string | null>;
  getFileDataUrl: (filePath: string) => Promise<string | null>;
  getVideoSubtitles: (filePath: string) => Promise<Array<{ id: string; name: string; content: string }>>;
  getVideoStream: (filePath: string) => Promise<string | null>;
  getArchiveFiles: (filePath: string) => Promise<Array<{ name: string; size: number; isDirectory: boolean; comment: string }>>;
  openArchiveFile: (archivePath: string, fileName: string) => Promise<{ success: boolean; error?: string }>;
  getArchiveFileDataUrl: (filePath: string, fileName: string) => Promise<string | null>;
  getArchiveFileStreamInfo: (filePath: string, fileName: string) => Promise<string | null>;
  getArchiveFileText: (filePath: string, fileName: string) => Promise<string | null>;
  openFileDialog: (defaultPath?: string) => Promise<Electron.OpenDialogReturnValue>;
  openDirectoryDialog: () => Promise<Electron.OpenDialogReturnValue>;
  openImageFileDialog: (defaultPath?: string) => Promise<Electron.OpenDialogReturnValue>;
  getFileType: (filePath: string) => Promise<'image' | 'video' | 'archive' | 'other'>;
  getAppRoot: () => Promise<string>;
  getPathForFile: (file: File) => string;
  getVideoBlobUrl: (filePath: string) => Promise<{ base64: string; mimeType: string } | null>;
  getVideoServerPort: () => Promise<number>;
  getFileSize: (filePath: string) => Promise<{ success: boolean; size?: string; error?: string }>;
  deleteThumbnail: (filePath: string, context?: ThumbnailContext) => Promise<boolean>;
  generateThumbnailWithTime: (filePath: string, timestampSec: number, context?: ThumbnailContext) => Promise<string | null>;
  regenerateThumbnail: (filePath: string, context?: ThumbnailContext) => Promise<string | null>;
  setCustomThumbnail: (filePath: string, imagePath: string, context?: ThumbnailContext) => Promise<string | null>;
  removeCustomThumbnail: (filePath: string, context?: ThumbnailContext) => Promise<boolean>;
  getVideoDuration: (filePath: string) => Promise<number | null>;
  getVideoCodecInfo: (filePath: string) => Promise<{ video?: { codec?: string; profile?: string; pix_fmt?: string }; audio?: { codec?: string; sample_rate?: string; channels?: number }; hasEmbeddedCover?: boolean; error?: string }>;
  getBookmarks: (categoryId: string, recordId: string) => Promise<{ success: boolean; bookmarks: { time: number; createdAt: string }[]; error?: string }>;
  addBookmark: (categoryId: string, recordId: string, time: number) => Promise<{ success: boolean; bookmark?: { time: number; createdAt: string }; error?: string }>;
  removeBookmark: (categoryId: string, recordId: string, time: number) => Promise<{ success: boolean; error?: string }>;
  removeAllBookmarks: (categoryId: string, recordId: string) => Promise<{ success: boolean; error?: string }>;
  translateText: (payload: { text: string; targetLanguage: string }) => Promise<{ success: boolean; translatedText?: string; model?: string; error?: string; errorCode?: string; errorType?: string; status?: number }>;
  migrateThumbnailPaths: () => Promise<{ success: boolean; totalProcessed?: number; totalUpdated?: number; error?: string }>;
  checkThumbnailSync: () => Promise<any>;
  cleanupThumbnailSync: (options?: any) => Promise<any>;
  cleanupOrphanThumbnails: () => Promise<{
    success: boolean;
    scannedFiles: number;
    deletedFiles: number;
    preservedFiles: number;
    skippedRecentFiles: number;
    skippedSymbolicLinks: number;
    reclaimedBytes: number;
    errors: Array<{ path: string; error: string }>;
    error?: string;
  }>;
}
