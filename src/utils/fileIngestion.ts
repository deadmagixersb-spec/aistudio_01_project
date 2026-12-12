import { ManagedFile, SourceFolder } from '../types/organizer';
import { extractExtension } from './organizerEngine';

let uidCounter = 1;
function nextId(prefix: string): string {
  uidCounter += 1;
  return `${prefix}_${Date.now()}_${uidCounter}`;
}

export interface IngestionResult {
  folders: SourceFolder[];
  files: ManagedFile[];
}

export function ingestFileList(
  fileList: FileList | File[],
  origin: SourceFolder['origin'] = 'upload',
  fallbackFolderName = 'Imported_Files'
): IngestionResult {
  const arr = Array.from(fileList);
  const folderByName = new Map<string, SourceFolder>();
  const managedFiles: ManagedFile[] = [];

  for (const file of arr) {
    const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath || '';
    const segments = rel.split('/').filter(Boolean);
    const folderName = segments.length > 1 ? segments[0] : fallbackFolderName;
    const innerRelativePath = segments.length > 1 ? segments.slice(1).join('/') : file.name;

    let folder = folderByName.get(folderName);
    if (!folder) {
      folder = {
        id: nextId('fld'),
        name: folderName,
        addedAt: Date.now(),
        included: true,
        origin,
      };
      folderByName.set(folderName, folder);
    }

    managedFiles.push({
      id: nextId('fil'),
      sourceFolderId: folder.id,
      sourceFolderName: folder.name,
      relativePath: innerRelativePath,
      name: file.name,
      extension: extractExtension(file.name),
      size: file.size,
      lastModified: file.lastModified || Date.now(),
      mimeType: file.type || '',
      file,
      included: true,
    });
  }

  return {
    folders: Array.from(folderByName.values()),
    files: managedFiles,
  };
}

// Recursive DataTransferEntry traversal (looping readEntries until empty batch)
interface MinimalFileSystemEntry {
  isFile: boolean;
  isDirectory: boolean;
  name: string;
  fullPath: string;
  file?: (success: (f: File) => void, error?: (err: unknown) => void) => void;
  createReader?: () => {
    readEntries: (success: (entries: MinimalFileSystemEntry[]) => void, error?: (err: unknown) => void) => void;
  };
}

function readAllDirectoryEntries(entry: MinimalFileSystemEntry): Promise<MinimalFileSystemEntry[]> {
  return new Promise((resolve, reject) => {
    if (!entry.createReader) {
      resolve([]);
      return;
    }
    const reader = entry.createReader();
    const collected: MinimalFileSystemEntry[] = [];

    const readBatch = () => {
      reader.readEntries(
        (batch) => {
          if (batch.length === 0) {
            resolve(collected);
          } else {
            collected.push(...batch);
            readBatch();
          }
        },
        (err) => reject(err)
      );
    };

    readBatch();
  });
}

function entryToFile(entry: MinimalFileSystemEntry): Promise<File> {
  return new Promise((resolve, reject) => {
    if (!entry.file) {
      reject(new Error('Not a file entry'));
      return;
    }
    entry.file(resolve, reject);
  });
}

async function traverseEntry(
  entry: MinimalFileSystemEntry,
  rootFolderName: string,
  currentRelativeDir: string,
  out: Array<{ folderName: string; relativePath: string; file: File }>
): Promise<void> {
  if (entry.isFile) {
    const file = await entryToFile(entry);
    const relPath = currentRelativeDir ? `${currentRelativeDir}/${entry.name}` : entry.name;
    out.push({
      folderName: rootFolderName,
      relativePath: relPath,
      file,
    });
  } else if (entry.isDirectory) {
    const children = await readAllDirectoryEntries(entry);
    const nextRelDir = currentRelativeDir ? `${currentRelativeDir}/${entry.name}` : '';
    for (const child of children) {
      await traverseEntry(child, rootFolderName, nextRelDir, out);
    }
  }
}

export async function ingestDataTransfer(dataTransfer: DataTransfer): Promise<IngestionResult> {
  const items = Array.from(dataTransfer.items || []);
  const collected: Array<{ folderName: string; relativePath: string; file: File }> = [];

  const entries: MinimalFileSystemEntry[] = [];
  for (const item of items) {
    const withEntry = item as DataTransferItem & {
      webkitGetAsEntry?: () => MinimalFileSystemEntry | null;
    };
    const entry = withEntry.webkitGetAsEntry ? withEntry.webkitGetAsEntry() : null;
    if (entry) {
      entries.push(entry);
    }
  }

  if (entries.length > 0) {
    for (const entry of entries) {
      if (entry.isDirectory) {
        const children = await readAllDirectoryEntries(entry);
        for (const child of children) {
          await traverseEntry(child, entry.name, '', collected);
        }
      } else if (entry.isFile) {
        const file = await entryToFile(entry);
        collected.push({
          folderName: 'Dropped_Files',
          relativePath: file.name,
          file,
        });
      }
    }
  } else if (dataTransfer.files && dataTransfer.files.length > 0) {
    return ingestFileList(dataTransfer.files, 'drop', 'Dropped_Files');
  }

  const folderByName = new Map<string, SourceFolder>();
  const managedFiles: ManagedFile[] = [];

  for (const item of collected) {
    let folder = folderByName.get(item.folderName);
    if (!folder) {
      folder = {
        id: nextId('fld'),
        name: item.folderName,
        addedAt: Date.now(),
        included: true,
        origin: 'drop',
      };
      folderByName.set(item.folderName, folder);
    }

    managedFiles.push({
      id: nextId('fil'),
      sourceFolderId: folder.id,
      sourceFolderName: folder.name,
      relativePath: item.relativePath,
      name: item.file.name,
      extension: extractExtension(item.file.name),
      size: item.file.size,
      lastModified: item.file.lastModified || Date.now(),
      mimeType: item.file.type || '',
      file: item.file,
      included: true,
    });
  }

  return {
    folders: Array.from(folderByName.values()),
    files: managedFiles,
  };
}

function createTextFile(
  name: string,
  content: string,
  mimeType: string,
  lastModified: number,
  padBytes = 0
): File {
  const parts: BlobPart[] = [content];
  if (padBytes > 0) {
    // Comment or trailing whitespace padding for realistic size tier testing
    parts.push('\n' + ' '.repeat(padBytes));
  }
  return new File(parts, name, { type: mimeType, lastModified });
}

function createBinaryDemoFile(
  name: string,
  mimeType: string,
  byteLength: number,
  lastModified: number,
  headerText?: string
): File {
  const buffer = new Uint8Array(byteLength);
  if (headerText) {
    for (let i = 0; i < Math.min(headerText.length, byteLength); i++) {
      buffer[i] = headerText.charCodeAt(i);
    }
  }
  return new File([buffer], name, { type: mimeType, lastModified });
}

export function generateSampleWorkspace(): IngestionResult {
  const d2026Nov = new Date('2026-11-14T10:30:00Z').getTime();
  const d2026Oct = new Date('2026-10-08T15:20:00Z').getTime();
  const d2026Aug = new Date('2026-08-22T09:10:00Z').getTime();
  const d2025Dec = new Date('2025-12-19T17:45:00Z').getTime();
  const d2025May = new Date('2025-05-03T11:00:00Z').getTime();

  const folders: SourceFolder[] = [
    { id: nextId('fld'), name: 'Client_Photos_2025', addedAt: Date.now(), included: true, origin: 'sample' },
    { id: nextId('fld'), name: 'Finance_Q4_Reports', addedAt: Date.now(), included: true, origin: 'sample' },
    { id: nextId('fld'), name: 'Downloads_Inbox', addedAt: Date.now(), included: true, origin: 'sample' },
    { id: nextId('fld'), name: 'Product_Assets', addedAt: Date.now(), included: true, origin: 'sample' },
  ];

  const [fPhotos, fFinance, fDownloads, fAssets] = folders;

  const sampleSpecs: Array<{
    folder: SourceFolder;
    relPath: string;
    file: File;
  }> = [
    {
      folder: fPhotos,
      relPath: 'RAW_Selects/studio_hero_01.png',
      file: createBinaryDemoFile('studio_hero_01.png', 'image/png', 2_450_000, d2026Nov),
    },
    {
      folder: fPhotos,
      relPath: 'RAW_Selects/studio_hero_02.jpg',
      file: createBinaryDemoFile('studio_hero_02.jpg', 'image/jpeg', 1_680_000, d2026Nov),
    },
    {
      folder: fPhotos,
      relPath: 'Thumbnails/avatar_grid.webp',
      file: createBinaryDemoFile('avatar_grid.webp', 'image/webp', 184_000, d2025Dec),
    },
    {
      folder: fPhotos,
      relPath: 'B-Roll/showreel_cut.mp4',
      file: createBinaryDemoFile('showreel_cut.mp4', 'video/mp4', 12_400_000, d2025Dec),
    },
    {
      folder: fFinance,
      relPath: '2026/revenue_ledger_q4.csv',
      file: createTextFile(
        'revenue_ledger_q4.csv',
        'month,region,revenue,expenses\nOct,EMEA,42800,19200\nNov,EMEA,51300,21400\nDec,NA,64900,24800\n',
        'text/csv',
        d2026Nov
      ),
    },
    {
      folder: fFinance,
      relPath: '2026/board_summary.pdf',
      file: createBinaryDemoFile('board_summary.pdf', 'application/pdf', 1_420_000, d2026Oct, '%PDF-1.4\n'),
    },
    {
      folder: fFinance,
      relPath: '2025/tax_filing_2025.pdf',
      file: createBinaryDemoFile('tax_filing_2025.pdf', 'application/pdf', 860_000, d2025Dec, '%PDF-1.4\n'),
    },
    {
      folder: fFinance,
      relPath: '2025/budget_notes.md',
      file: createTextFile(
        'budget_notes.md',
        '# Annual Budget Notes\n\n- Consolidate cloud storage archives\n- Audit recurring software licenses\n',
        'text/markdown',
        d2025May
      ),
    },
    {
      folder: fDownloads,
      relPath: 'board_summary.pdf', // Intentional collision with Finance_Q4_Reports
      file: createBinaryDemoFile('board_summary.pdf', 'application/pdf', 1_420_000, d2026Nov, '%PDF-1.4\n'),
    },
    {
      folder: fDownloads,
      relPath: 'podcast_intro_mix.wav',
      file: createBinaryDemoFile('podcast_intro_mix.wav', 'audio/wav', 11_200_000, d2026Aug),
    },
    {
      folder: fDownloads,
      relPath: 'legacy_backup_bundle.zip',
      file: createBinaryDemoFile('legacy_backup_bundle.zip', 'application/zip', 4_850_000, d2025May),
    },
    {
      folder: fDownloads,
      relPath: 'metrics_export.json',
      file: createTextFile(
        'metrics_export.json',
        JSON.stringify({ period: '2026-Q3', activeUsers: 14820, retention: 0.91 }, null, 2),
        'application/json',
        d2026Aug
      ),
    },
    {
      folder: fDownloads,
      relPath: '.DS_Store',
      file: createBinaryDemoFile('.DS_Store', 'application/octet-stream', 6148, d2026Nov),
    },
    {
      folder: fAssets,
      relPath: 'Icons/brand_mark.svg',
      file: createTextFile(
        'brand_mark.svg',
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="#2563eb"/><path d="M18 22h28v20H18z" fill="#fff"/></svg>',
        'image/svg+xml',
        d2026Oct
      ),
    },
    {
      folder: fAssets,
      relPath: 'Styles/tokens.css',
      file: createTextFile(
        'tokens.css',
        ':root {\n  --surface-canvas: #f8fafc;\n  --accent-primary: #2563eb;\n}\n',
        'text/css',
        d2026Oct
      ),
    },
    {
      folder: fAssets,
      relPath: '3D/chassis_prototype.glb',
      file: createBinaryDemoFile('chassis_prototype.glb', 'model/gltf-binary', 6_320_000, d2026Aug),
    },
    {
      folder: fAssets,
      relPath: 'Scripts/sync_assets.ts',
      file: createTextFile(
        'sync_assets.ts',
        'export function syncAssets(count: number) {\n  return `Synced ${count} assets`;\n}\n',
        'text/typescript',
        d2026Nov
      ),
    },
  ];

  const files: ManagedFile[] = sampleSpecs.map((spec) => ({
    id: nextId('fil'),
    sourceFolderId: spec.folder.id,
    sourceFolderName: spec.folder.name,
    relativePath: spec.relPath,
    name: spec.file.name,
    extension: extractExtension(spec.file.name),
    size: spec.file.size,
    lastModified: spec.file.lastModified,
    mimeType: spec.file.type,
    file: spec.file,
    included: true,
  }));

  return { folders, files };
}
