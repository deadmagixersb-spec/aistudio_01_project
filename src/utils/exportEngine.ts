import JSZip from 'jszip';
import { ExportProgress, OrganizationConfig, OrganizationPlan } from '../types/organizer';
import { formatBytes, formatDateShort, sanitizeSegment } from './organizerEngine';

function buildManifestCsv(plan: OrganizationPlan): string {
  const headers = [
    'Original Name',
    'Source Folder',
    'Original Relative Path',
    'Destination Path',
    'Category',
    'Modified Date',
    'Size Bytes',
    'Size Formatted',
    'Status',
    'Notes',
  ];

  const escapeCsv = (val: string | number) => {
    const s = String(val ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const rows = plan.entries.map((entry) => [
    entry.file.name,
    entry.file.sourceFolderName,
    entry.file.relativePath,
    entry.targetFullPath,
    entry.category,
    formatDateShort(entry.file.lastModified),
    entry.file.size,
    formatBytes(entry.file.size),
    entry.status,
    entry.statusReason || '',
  ]);

  return [headers, ...rows].map((row) => row.map(escapeCsv).join(',')).join('\n');
}

export async function exportAsZip(
  plan: OrganizationPlan,
  config: OrganizationConfig,
  onProgress: (progress: ExportProgress) => void
): Promise<{ fileName: string; blobSize: number }> {
  const active = plan.activeEntries;
  if (active.length === 0) {
    throw new Error('No included files to export.');
  }

  onProgress({
    phase: 'preparing',
    percent: 2,
    currentFile: 'Initializing archive...',
    processedCount: 0,
    totalCount: active.length,
  });

  const zip = new JSZip();
  const rootName = sanitizeSegment(config.destinationFolderName || 'Organized_Files');

  for (let i = 0; i < active.length; i++) {
    const entry = active[i];
    onProgress({
      phase: 'processing',
      percent: Math.round(((i + 1) / active.length) * 45),
      currentFile: entry.targetFullPath,
      processedCount: i + 1,
      totalCount: active.length,
    });

    const buffer = await entry.file.file.arrayBuffer();
    zip.file(entry.targetFullPath, buffer, {
      date: new Date(entry.file.lastModified),
    });
  }

  if (config.includeManifest) {
    const manifestPath = config.wrapInRootFolder
      ? `${rootName}/organization_manifest.csv`
      : 'organization_manifest.csv';
    zip.file(manifestPath, buildManifestCsv(plan));
  }

  onProgress({
    phase: 'finalizing',
    percent: 50,
    currentFile: 'Compressing archive...',
    processedCount: active.length,
    totalCount: active.length,
  });

  const blob = await zip.generateAsync(
    {
      type: 'blob',
      compression: config.zipCompression,
      compressionOptions: config.zipCompression === 'DEFLATE' ? { level: 6 } : undefined,
    },
    (metadata) => {
      const scaled = 50 + Math.round(metadata.percent * 0.48);
      onProgress({
        phase: 'finalizing',
        percent: Math.min(98, scaled),
        currentFile: metadata.currentFile || 'Finalizing ZIP...',
        processedCount: active.length,
        totalCount: active.length,
      });
    }
  );

  const zipFileName = `${rootName}.zip`;
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = zipFileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 5000);

  onProgress({
    phase: 'complete',
    percent: 100,
    currentFile: zipFileName,
    processedCount: active.length,
    totalCount: active.length,
    message: `Saved ${active.length} organized files into ${zipFileName} (${formatBytes(blob.size)}).`,
  });

  return { fileName: zipFileName, blobSize: blob.size };
}

interface DirectoryHandleLike {
  name: string;
  getDirectoryHandle: (name: string, options?: { create?: boolean }) => Promise<DirectoryHandleLike>;
  getFileHandle: (name: string, options?: { create?: boolean }) => Promise<{
    createWritable: () => Promise<{
      write: (data: BufferSource | Blob | string) => Promise<void>;
      close: () => Promise<void>;
    }>;
  }>;
}

export function isDirectDirectoryWriteSupported(): boolean {
  return typeof window !== 'undefined' && 'showDirectoryPicker' in window;
}

export async function exportToLocalFolder(
  plan: OrganizationPlan,
  config: OrganizationConfig,
  onProgress: (progress: ExportProgress) => void
): Promise<void> {
  const active = plan.activeEntries;
  if (active.length === 0) {
    throw new Error('No included files to write.');
  }

  const win = window as unknown as {
    showDirectoryPicker?: (opts?: { mode?: 'read' | 'readwrite' }) => Promise<DirectoryHandleLike>;
  };

  if (!win.showDirectoryPicker) {
    onProgress({
      phase: 'error',
      percent: 0,
      currentFile: '',
      processedCount: 0,
      totalCount: active.length,
      message: 'Direct folder writing is not supported in this browser. Use ZIP archive export instead.',
      fallbackToZipSuggested: true,
    });
    return;
  }

  let rootPick: DirectoryHandleLike;
  try {
    rootPick = await win.showDirectoryPicker({ mode: 'readwrite' });
  } catch (err: unknown) {
    const errorObj = err as { name?: string; message?: string };
    if (errorObj?.name === 'AbortError') {
      onProgress({
        phase: 'idle',
        percent: 0,
        currentFile: '',
        processedCount: 0,
        totalCount: active.length,
      });
      return;
    }
    const isSecurityOrIframe =
      errorObj?.name === 'SecurityError' ||
      (errorObj?.message || '').toLowerCase().includes('cross origin') ||
      (errorObj?.message || '').toLowerCase().includes('sub frame');

    onProgress({
      phase: 'error',
      percent: 0,
      currentFile: '',
      processedCount: 0,
      totalCount: active.length,
      message: isSecurityOrIframe
        ? 'Direct disk folder access is blocked inside embedded preview frames. Save as a ZIP archive instead to extract your organized folder anywhere.'
        : errorObj?.message || 'Unable to access destination folder.',
      fallbackToZipSuggested: true,
    });
    return;
  }

  onProgress({
    phase: 'preparing',
    percent: 2,
    currentFile: `Writing into ${rootPick.name}...`,
    processedCount: 0,
    totalCount: active.length,
  });

  const dirCache = new Map<string, DirectoryHandleLike>();

  async function ensureDir(segments: string[]): Promise<DirectoryHandleLike> {
    if (segments.length === 0) return rootPick;
    const key = segments.join('/');
    const cached = dirCache.get(key);
    if (cached) return cached;

    let curr = rootPick;
    let running = '';
    for (const seg of segments) {
      running = running ? `${running}/${seg}` : seg;
      const hit = dirCache.get(running);
      if (hit) {
        curr = hit;
      } else {
        curr = await curr.getDirectoryHandle(seg, { create: true });
        dirCache.set(running, curr);
      }
    }
    return curr;
  }

  for (let i = 0; i < active.length; i++) {
    const entry = active[i];
    onProgress({
      phase: 'processing',
      percent: Math.round(((i + 1) / active.length) * 95),
      currentFile: entry.targetFullPath,
      processedCount: i + 1,
      totalCount: active.length,
    });

    const dirHandle = await ensureDir(entry.targetSegments);
    const fileHandle = await dirHandle.getFileHandle(entry.targetFileName, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(entry.file.file);
    await writable.close();
  }

  if (config.includeManifest) {
    const manifestSegments = config.wrapInRootFolder
      ? [sanitizeSegment(config.destinationFolderName || 'Organized_Files')]
      : [];
    const manifestDir = await ensureDir(manifestSegments);
    const manifestHandle = await manifestDir.getFileHandle('organization_manifest.csv', { create: true });
    const writable = await manifestHandle.createWritable();
    await writable.write(buildManifestCsv(plan));
    await writable.close();
  }

  onProgress({
    phase: 'complete',
    percent: 100,
    currentFile: rootPick.name,
    processedCount: active.length,
    totalCount: active.length,
    message: `Wrote ${active.length} organized files into folder "${rootPick.name}".`,
  });
}
