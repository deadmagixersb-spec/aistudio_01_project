import {
  CategorySummary,
  DateGranularity,
  DestinationFolderNode,
  FileCategory,
  HierarchyDimension,
  ManagedFile,
  OrganizationConfig,
  OrganizationPlan,
  PlannedFileEntry,
  SizePreset,
  SizeThresholds,
  SourceFolder,
} from '../types/organizer';

export const DEFAULT_CONFIG: OrganizationConfig = {
  destinationFolderName: 'Organized_Files',
  wrapInRootFolder: true,
  hierarchyOrder: ['type', 'date', 'size', 'source'],
  enabledDimensions: {
    type: true,
    date: true,
    size: true,
    source: false,
  },
  preserveOriginalSubfolders: false,
  typeGroupingMode: 'category',
  dateGranularity: 'year-month',
  sizePreset: '3-tier',
  customSizeThresholds: {
    smallMaxMB: 1,
    mediumMaxMB: 10,
  },
  collisionStrategy: 'rename',
  ignoreHiddenFiles: true,
  outputMode: 'zip',
  zipCompression: 'DEFLATE',
  includeManifest: true,
};

const EXTENSION_CATEGORY_MAP: Record<string, FileCategory> = {
  // Images
  jpg: 'Images',
  jpeg: 'Images',
  png: 'Images',
  gif: 'Images',
  webp: 'Images',
  svg: 'Images',
  heic: 'Images',
  heif: 'Images',
  avif: 'Images',
  bmp: 'Images',
  tiff: 'Images',
  tif: 'Images',
  ico: 'Images',
  raw: 'Images',
  cr2: 'Images',
  nef: 'Images',
  arw: 'Images',
  dng: 'Images',

  // Documents
  pdf: 'Documents',
  doc: 'Documents',
  docx: 'Documents',
  txt: 'Documents',
  rtf: 'Documents',
  md: 'Documents',
  markdown: 'Documents',
  odt: 'Documents',
  pages: 'Documents',
  epub: 'Documents',
  tex: 'Documents',
  ppt: 'Documents',
  pptx: 'Documents',
  key: 'Documents',
  odp: 'Documents',

  // Spreadsheets & Data
  csv: 'Spreadsheets & Data',
  tsv: 'Spreadsheets & Data',
  xls: 'Spreadsheets & Data',
  xlsx: 'Spreadsheets & Data',
  ods: 'Spreadsheets & Data',
  numbers: 'Spreadsheets & Data',
  parquet: 'Spreadsheets & Data',
  sqlite: 'Spreadsheets & Data',
  db: 'Spreadsheets & Data',
  sql: 'Spreadsheets & Data',

  // Videos
  mp4: 'Videos',
  mov: 'Videos',
  mkv: 'Videos',
  avi: 'Videos',
  webm: 'Videos',
  m4v: 'Videos',
  wmv: 'Videos',
  flv: 'Videos',
  mpeg: 'Videos',
  mpg: 'Videos',

  // Audio
  mp3: 'Audio',
  wav: 'Audio',
  flac: 'Audio',
  aac: 'Audio',
  ogg: 'Audio',
  m4a: 'Audio',
  wma: 'Audio',
  aiff: 'Audio',
  opus: 'Audio',
  mid: 'Audio',
  midi: 'Audio',

  // Archives
  zip: 'Archives',
  rar: 'Archives',
  '7z': 'Archives',
  tar: 'Archives',
  gz: 'Archives',
  bz2: 'Archives',
  xz: 'Archives',
  tgz: 'Archives',
  dmg: 'Archives',
  iso: 'Archives',

  // Code & Config
  js: 'Code & Config',
  jsx: 'Code & Config',
  ts: 'Code & Config',
  tsx: 'Code & Config',
  py: 'Code & Config',
  java: 'Code & Config',
  c: 'Code & Config',
  cpp: 'Code & Config',
  h: 'Code & Config',
  cs: 'Code & Config',
  go: 'Code & Config',
  rs: 'Code & Config',
  rb: 'Code & Config',
  php: 'Code & Config',
  html: 'Code & Config',
  htm: 'Code & Config',
  css: 'Code & Config',
  scss: 'Code & Config',
  json: 'Code & Config',
  yaml: 'Code & Config',
  yml: 'Code & Config',
  xml: 'Code & Config',
  toml: 'Code & Config',
  ini: 'Code & Config',
  env: 'Code & Config',
  sh: 'Code & Config',
  bat: 'Code & Config',
  ps1: 'Code & Config',

  // Design & 3D
  psd: 'Design & 3D',
  ai: 'Design & 3D',
  fig: 'Design & 3D',
  sketch: 'Design & 3D',
  xd: 'Design & 3D',
  indd: 'Design & 3D',
  eps: 'Design & 3D',
  blend: 'Design & 3D',
  obj: 'Design & 3D',
  fbx: 'Design & 3D',
  stl: 'Design & 3D',
  glb: 'Design & 3D',
  gltf: 'Design & 3D',
  dwg: 'Design & 3D',
};

export function extractExtension(filename: string): string {
  const lastDot = filename.lastIndexOf('.');
  if (lastDot <= 0 || lastDot === filename.length - 1) return '';
  return filename.slice(lastDot + 1).toLowerCase();
}

export function classifyFileCategory(extension: string, mimeType: string): FileCategory {
  const ext = extension.toLowerCase();
  if (ext && EXTENSION_CATEGORY_MAP[ext]) {
    return EXTENSION_CATEGORY_MAP[ext];
  }
  if (mimeType.startsWith('image/')) return 'Images';
  if (mimeType.startsWith('video/')) return 'Videos';
  if (mimeType.startsWith('audio/')) return 'Audio';
  if (mimeType.startsWith('text/')) return 'Documents';
  return 'Other';
}

export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(k)), units.length - 1);
  const value = bytes / Math.pow(k, i);
  return `${value >= 100 || i === 0 ? Math.round(value) : value.toFixed(1)} ${units[i]}`;
}

export function formatDateShort(timestamp: number): string {
  const d = new Date(timestamp);
  if (Number.isNaN(d.getTime())) return 'Unknown';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getDateFolderSegments(timestamp: number, granularity: DateGranularity): string[] {
  const d = new Date(timestamp);
  if (Number.isNaN(d.getTime())) return ['Unknown_Date'];
  const y = String(d.getFullYear());
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');

  switch (granularity) {
    case 'year':
      return [y];
    case 'year-month-nested':
      return [y, `${y}-${m}`];
    case 'year-month':
      return [`${y}-${m}`];
    case 'full-date':
      return [`${y}-${m}-${day}`];
    default:
      return [`${y}-${m}`];
  }
}

export function getSizeBucketInfo(
  bytes: number,
  preset: SizePreset,
  custom: SizeThresholds
): { label: string; order: number } {
  const KB = 1024;
  const MB = 1024 * 1024;

  if (preset === '5-tier') {
    if (bytes < 100 * KB) return { label: 'Tiny (Under 100 KB)', order: 1 };
    if (bytes < 1 * MB) return { label: 'Small (100 KB - 1 MB)', order: 2 };
    if (bytes < 10 * MB) return { label: 'Medium (1 MB - 10 MB)', order: 3 };
    if (bytes < 100 * MB) return { label: 'Large (10 MB - 100 MB)', order: 4 };
    return { label: 'Huge (Over 100 MB)', order: 5 };
  }

  const smallMax = preset === 'custom' ? Math.max(0.1, custom.smallMaxMB) * MB : 1 * MB;
  const mediumMax =
    preset === 'custom'
      ? Math.max(custom.smallMaxMB + 0.5, custom.mediumMaxMB) * MB
      : 10 * MB;

  const smallLabelMB = preset === 'custom' ? `${custom.smallMaxMB} MB` : '1 MB';
  const mediumLabelMB = preset === 'custom' ? `${Math.max(custom.smallMaxMB + 0.5, custom.mediumMaxMB)} MB` : '10 MB';

  if (bytes < smallMax) return { label: `Small (Under ${smallLabelMB})`, order: 1 };
  if (bytes < mediumMax) return { label: `Medium (${smallLabelMB} - ${mediumLabelMB})`, order: 2 };
  return { label: `Large (Over ${mediumLabelMB})`, order: 3 };
}

export function sanitizeSegment(segment: string): string {
  return segment.replace(/[<>:"/\\|?*\x00-\x1F]/g, '_').trim() || 'Untitled';
}

function splitBaseAndExt(filename: string): { base: string; extWithDot: string } {
  const lastDot = filename.lastIndexOf('.');
  if (lastDot <= 0) return { base: filename, extWithDot: '' };
  return {
    base: filename.slice(0, lastDot),
    extWithDot: filename.slice(lastDot),
  };
}

function isHiddenOrSystemFile(name: string): boolean {
  const lower = name.toLowerCase();
  return (
    name.startsWith('.') ||
    lower === 'thumbs.db' ||
    lower === 'desktop.ini' ||
    lower === '__macosx'
  );
}

export function computeOrganizationPlan(
  folders: SourceFolder[],
  files: ManagedFile[],
  config: OrganizationConfig
): OrganizationPlan {
  const folderMap = new Map(folders.map((f) => [f.id, f]));
  const rootName = sanitizeSegment(config.destinationFolderName || 'Organized_Files');

  // Sort deterministically by source folder, then path, so duplicate detection is stable
  const sortedFiles = [...files].sort((a, b) => {
    if (config.collisionStrategy === 'keep-newest') {
      return b.lastModified - a.lastModified;
    }
    return `${a.sourceFolderName}/${a.relativePath}`.localeCompare(
      `${b.sourceFolderName}/${b.relativePath}`
    );
  });

  const usedFullPaths = new Set<string>();
  const seenContentSignatures = new Map<string, string>(); // "targetDir|name|size" -> firstPath
  const entries: PlannedFileEntry[] = [];

  let includedCount = 0;
  let excludedCount = 0;
  let renamedCount = 0;
  let skippedDuplicatesCount = 0;
  let totalIncludedBytes = 0;

  for (const file of sortedFiles) {
    const parentFolder = folderMap.get(file.sourceFolderId);
    const category = classifyFileCategory(file.extension, file.mimeType);
    const dateSegments = getDateFolderSegments(file.lastModified, config.dateGranularity);
    const dateLabel = dateSegments.join('/');
    const sizeInfo = getSizeBucketInfo(file.size, config.sizePreset, config.customSizeThresholds);

    const activeName = sanitizeSegment(file.customName?.trim() || file.name);

    // Build target segments according to hierarchyOrder
    const segments: string[] = [];
    if (config.wrapInRootFolder) {
      segments.push(rootName);
    }

    for (const dim of config.hierarchyOrder) {
      if (!config.enabledDimensions[dim]) continue;
      if (dim === 'type') {
        if (config.typeGroupingMode === 'extension') {
          segments.push(file.extension ? file.extension.toUpperCase() : 'NO_EXT');
        } else {
          segments.push(category);
        }
      } else if (dim === 'date') {
        segments.push(...dateSegments);
      } else if (dim === 'size') {
        segments.push(sizeInfo.label);
      } else if (dim === 'source') {
        segments.push(sanitizeSegment(file.sourceFolderName));
      }
    }

    if (config.preserveOriginalSubfolders) {
      const parts = file.relativePath.split('/').filter(Boolean);
      if (parts.length > 1) {
        const subDirs = parts.slice(0, -1).map(sanitizeSegment);
        segments.push(...subDirs);
      }
    }

    // Check exclusion rules
    if (!parentFolder?.included || !file.included) {
      excludedCount++;
      entries.push({
        file,
        category,
        dateLabel,
        sizeBucket: sizeInfo.label,
        sizeBucketOrder: sizeInfo.order,
        targetSegments: segments,
        targetFileName: activeName,
        targetFullPath: [...segments, activeName].join('/'),
        status: 'excluded',
        statusReason: !parentFolder?.included ? 'Source folder excluded' : 'File excluded manually',
      });
      continue;
    }

    if (config.ignoreHiddenFiles && isHiddenOrSystemFile(file.name)) {
      excludedCount++;
      entries.push({
        file,
        category,
        dateLabel,
        sizeBucket: sizeInfo.label,
        sizeBucketOrder: sizeInfo.order,
        targetSegments: segments,
        targetFileName: activeName,
        targetFullPath: [...segments, activeName].join('/'),
        status: 'excluded',
        statusReason: 'Hidden or system file ignored',
      });
      continue;
    }

    const dirKey = segments.join('/');
    const dupSignature = `${dirKey}|${activeName.toLowerCase()}|${file.size}`;
    const nameKey = `${dirKey}/${activeName}`.toLowerCase();

    // Collision / Duplicate resolution
    if (config.collisionStrategy === 'skip-duplicate' && seenContentSignatures.has(dupSignature)) {
      skippedDuplicatesCount++;
      entries.push({
        file,
        category,
        dateLabel,
        sizeBucket: sizeInfo.label,
        sizeBucketOrder: sizeInfo.order,
        targetSegments: segments,
        targetFileName: activeName,
        targetFullPath: [...segments, activeName].join('/'),
        status: 'skipped-duplicate',
        statusReason: `Duplicate of file from ${seenContentSignatures.get(dupSignature)}`,
      });
      continue;
    }

    if (config.collisionStrategy === 'keep-newest' && usedFullPaths.has(nameKey)) {
      skippedDuplicatesCount++;
      entries.push({
        file,
        category,
        dateLabel,
        sizeBucket: sizeInfo.label,
        sizeBucketOrder: sizeInfo.order,
        targetSegments: segments,
        targetFileName: activeName,
        targetFullPath: [...segments, activeName].join('/'),
        status: 'skipped-duplicate',
        statusReason: 'Older copy skipped (Keep Newest active)',
      });
      continue;
    }

    let finalName = activeName;
    let status: PlannedFileEntry['status'] = 'ready';
    let statusReason: string | undefined;

    if (config.collisionStrategy === 'prefix-source' && usedFullPaths.has(nameKey)) {
      const { base, extWithDot } = splitBaseAndExt(activeName);
      finalName = `${sanitizeSegment(file.sourceFolderName)}_${base}${extWithDot}`;
      status = 'renamed';
      statusReason = 'Prefixed with source folder name to avoid collision';
    }

    let candidateFull = [...segments, finalName].join('/');
    if (usedFullPaths.has(candidateFull.toLowerCase())) {
      const { base, extWithDot } = splitBaseAndExt(finalName);
      let counter = 1;
      while (usedFullPaths.has([...segments, `${base} (${counter})${extWithDot}`].join('/').toLowerCase())) {
        counter++;
      }
      finalName = `${base} (${counter})${extWithDot}`;
      candidateFull = [...segments, finalName].join('/');
      status = 'renamed';
      statusReason = `Renamed (${counter}) due to name collision`;
    }

    usedFullPaths.add(candidateFull.toLowerCase());
    if (!seenContentSignatures.has(dupSignature)) {
      seenContentSignatures.set(dupSignature, file.sourceFolderName);
    }

    includedCount++;
    if (status === 'renamed') renamedCount++;
    totalIncludedBytes += file.size;

    entries.push({
      file,
      category,
      dateLabel,
      sizeBucket: sizeInfo.label,
      sizeBucketOrder: sizeInfo.order,
      targetSegments: segments,
      targetFileName: finalName,
      targetFullPath: candidateFull,
      status,
      statusReason,
    });
  }

  const activeEntries = entries.filter((e) => e.status === 'ready' || e.status === 'renamed');

  // Build Destination Tree
  const rootDisplayName = config.wrapInRootFolder ? rootName : 'Archive Root';
  const tree: DestinationFolderNode = {
    id: 'root',
    name: rootDisplayName,
    path: config.wrapInRootFolder ? rootName : '',
    depth: 0,
    children: [],
    files: [],
    totalFileCount: 0,
    totalSize: 0,
  };

  const folderNodeMap = new Map<string, DestinationFolderNode>();
  folderNodeMap.set('', tree);
  if (config.wrapInRootFolder) {
    folderNodeMap.set(rootName, tree);
  }

  let destinationFolderCount = 0;

  for (const entry of activeEntries) {
    const startIdx = config.wrapInRootFolder ? 1 : 0;
    let currentNode = tree;
    let runningPath = config.wrapInRootFolder ? rootName : '';

    for (let i = startIdx; i < entry.targetSegments.length; i++) {
      const seg = entry.targetSegments[i];
      runningPath = runningPath ? `${runningPath}/${seg}` : seg;

      let child = folderNodeMap.get(runningPath);
      if (!child) {
        child = {
          id: runningPath,
          name: seg,
          path: runningPath,
          depth: currentNode.depth + 1,
          children: [],
          files: [],
          totalFileCount: 0,
          totalSize: 0,
        };
        folderNodeMap.set(runningPath, child);
        currentNode.children.push(child);
        destinationFolderCount++;
      }
      currentNode = child;
    }

    currentNode.files.push(entry);
  }

  // Compute recursive totals and sort tree nodes cleanly
  function finalizeNode(node: DestinationFolderNode): { count: number; size: number } {
    node.children.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    node.files.sort((a, b) => a.targetFileName.localeCompare(b.targetFileName));

    let count = node.files.length;
    let size = node.files.reduce((acc, f) => acc + f.file.size, 0);

    for (const child of node.children) {
      const res = finalizeNode(child);
      count += res.count;
      size += res.size;
    }

    node.totalFileCount = count;
    node.totalSize = size;
    return { count, size };
  }

  finalizeNode(tree);

  // Breakdowns
  function buildBreakdown(
    keyFn: (e: PlannedFileEntry) => string,
    sortByOrderFn?: (a: string, b: string) => number
  ): CategorySummary[] {
    const map = new Map<string, { count: number; size: number }>();
    for (const e of activeEntries) {
      const key = keyFn(e);
      const curr = map.get(key) || { count: 0, size: 0 };
      curr.count += 1;
      curr.size += e.file.size;
      map.set(key, curr);
    }
    const list: CategorySummary[] = Array.from(map.entries()).map(([label, val]) => ({
      label,
      count: val.count,
      size: val.size,
      percentage: includedCount > 0 ? Math.round((val.count / includedCount) * 100) : 0,
    }));

    if (sortByOrderFn) {
      list.sort((a, b) => sortByOrderFn(a.label, b.label));
    } else {
      list.sort((a, b) => b.count - a.count || b.size - a.size);
    }
    return list;
  }

  const sizeOrderMap = new Map<string, number>();
  for (const e of activeEntries) {
    sizeOrderMap.set(e.sizeBucket, e.sizeBucketOrder);
  }

  return {
    entries,
    activeEntries,
    tree,
    stats: {
      totalSourceFiles: files.length,
      includedCount,
      excludedCount,
      renamedCount,
      skippedDuplicatesCount,
      totalIncludedBytes,
      destinationFolderCount: Math.max(1, destinationFolderCount),
    },
    breakdowns: {
      byType: buildBreakdown((e) => e.category),
      byDate: buildBreakdown((e) => e.dateLabel, (a, b) => b.localeCompare(a)),
      bySize: buildBreakdown(
        (e) => e.sizeBucket,
        (a, b) => (sizeOrderMap.get(a) ?? 99) - (sizeOrderMap.get(b) ?? 99)
      ),
      bySource: buildBreakdown((e) => e.file.sourceFolderName),
    },
  };
}
