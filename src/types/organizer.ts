export type HierarchyDimension = 'type' | 'date' | 'size' | 'source';

export type DateGranularity = 'year' | 'year-month-nested' | 'year-month' | 'full-date';

export type SizePreset = '3-tier' | '5-tier' | 'custom';

export type TypeGroupingMode = 'category' | 'extension';

export type CollisionStrategy = 'rename' | 'skip-duplicate' | 'keep-newest' | 'prefix-source';

export type OutputMode = 'zip' | 'folder';

export type ZipCompression = 'DEFLATE' | 'STORE';

export type FileCategory =
  | 'Images'
  | 'Documents'
  | 'Spreadsheets & Data'
  | 'Videos'
  | 'Audio'
  | 'Archives'
  | 'Code & Config'
  | 'Design & 3D'
  | 'Other';

export interface SourceFolder {
  id: string;
  name: string;
  addedAt: number;
  included: boolean;
  origin: 'upload' | 'drop' | 'picker' | 'sample';
}

export interface ManagedFile {
  id: string;
  sourceFolderId: string;
  sourceFolderName: string;
  relativePath: string; // path inside source folder, e.g. "sub/photo.jpg"
  name: string;
  extension: string; // lowercase without dot, e.g. "jpg"
  size: number;
  lastModified: number;
  mimeType: string;
  file: File;
  included: boolean;
  customName?: string;
}

export interface SizeThresholds {
  smallMaxMB: number; // default 1 MB
  mediumMaxMB: number; // default 10 MB
}

export interface OrganizationConfig {
  destinationFolderName: string;
  wrapInRootFolder: boolean;
  hierarchyOrder: HierarchyDimension[];
  enabledDimensions: Record<HierarchyDimension, boolean>;
  preserveOriginalSubfolders: boolean;
  typeGroupingMode: TypeGroupingMode;
  dateGranularity: DateGranularity;
  sizePreset: SizePreset;
  customSizeThresholds: SizeThresholds;
  collisionStrategy: CollisionStrategy;
  ignoreHiddenFiles: boolean;
  outputMode: OutputMode;
  zipCompression: ZipCompression;
  includeManifest: boolean;
}

export type PlannedFileStatus = 'ready' | 'renamed' | 'skipped-duplicate' | 'excluded';

export interface PlannedFileEntry {
  file: ManagedFile;
  category: FileCategory;
  dateLabel: string;
  sizeBucket: string;
  sizeBucketOrder: number;
  targetSegments: string[];
  targetFileName: string;
  targetFullPath: string;
  status: PlannedFileStatus;
  statusReason?: string;
}

export interface DestinationFolderNode {
  id: string;
  name: string;
  path: string;
  depth: number;
  children: DestinationFolderNode[];
  files: PlannedFileEntry[];
  totalFileCount: number;
  totalSize: number;
}

export interface CategorySummary {
  label: string;
  count: number;
  size: number;
  percentage: number;
}

export interface OrganizationPlan {
  entries: PlannedFileEntry[];
  activeEntries: PlannedFileEntry[];
  tree: DestinationFolderNode;
  stats: {
    totalSourceFiles: number;
    includedCount: number;
    excludedCount: number;
    renamedCount: number;
    skippedDuplicatesCount: number;
    totalIncludedBytes: number;
    destinationFolderCount: number;
  };
  breakdowns: {
    byType: CategorySummary[];
    byDate: CategorySummary[];
    bySize: CategorySummary[];
    bySource: CategorySummary[];
  };
}

export interface ExportProgress {
  phase: 'idle' | 'preparing' | 'processing' | 'finalizing' | 'complete' | 'error';
  percent: number;
  currentFile: string;
  processedCount: number;
  totalCount: number;
  message?: string;
  fallbackToZipSuggested?: boolean;
}
