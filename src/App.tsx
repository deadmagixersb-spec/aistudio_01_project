import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FolderInput,
  FolderOutput,
  Layers,
  Search,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { BreakdownSummaryView } from './components/BreakdownSummaryView';
import { DestinationTreeView } from './components/DestinationTreeView';
import { FileLedgerView } from './components/FileLedgerView';
import { FilePreviewModal } from './components/FilePreviewModal';
import { SidebarConfig } from './components/SidebarConfig';
import {
  ExportProgress,
  ManagedFile,
  OrganizationConfig,
  PlannedFileEntry,
  SourceFolder,
} from './types/organizer';
import { exportAsZip, exportToLocalFolder } from './utils/exportEngine';
import {
  generateSampleWorkspace,
  ingestDataTransfer,
  ingestFileList,
} from './utils/fileIngestion';
import {
  computeOrganizationPlan,
  DEFAULT_CONFIG,
  formatBytes,
} from './utils/organizerEngine';

type WorkspaceView = 'tree' | 'ledger' | 'breakdown';

const CONFIG_STORAGE_KEY = 'foldsort_config_v1';

function loadSavedConfig(): OrganizationConfig {
  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!raw) return DEFAULT_CONFIG;
    const parsed = JSON.parse(raw) as Partial<OrganizationConfig>;
    return {
      ...DEFAULT_CONFIG,
      ...parsed,
      enabledDimensions: {
        ...DEFAULT_CONFIG.enabledDimensions,
        ...(parsed.enabledDimensions || {}),
      },
      customSizeThresholds: {
        ...DEFAULT_CONFIG.customSizeThresholds,
        ...(parsed.customSizeThresholds || {}),
      },
    };
  } catch {
    return DEFAULT_CONFIG;
  }
}

export default function App() {
  const [folders, setFolders] = useState<SourceFolder[]>([]);
  const [files, setFiles] = useState<ManagedFile[]>([]);
  const [config, setConfig] = useState<OrganizationConfig>(loadSavedConfig);

  const [activeView, setActiveView] = useState<WorkspaceView>('tree');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [sizeFilter, setSizeFilter] = useState('all');

  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const dragDepthRef = useRef(0);
  const emptyFolderInputRef = useRef<HTMLInputElement>(null);

  const [previewEntry, setPreviewEntry] = useState<PlannedFileEntry | null>(null);
  const [exportProgress, setExportProgress] = useState<ExportProgress>({
    phase: 'idle',
    percent: 0,
    currentFile: '',
    processedCount: 0,
    totalCount: 0,
  });

  useEffect(() => {
    try {
      localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
    } catch {
      // Ignore storage quota errors
    }
  }, [config]);

  const plan = useMemo(
    () => computeOrganizationPlan(folders, files, config),
    [folders, files, config]
  );

  const mergeIngested = useCallback(
    (incoming: { folders: SourceFolder[]; files: ManagedFile[] }) => {
      if (incoming.files.length === 0) return;
      setFolders((prev) => [...prev, ...incoming.folders]);
      setFiles((prev) => [...prev, ...incoming.files]);
      setExportProgress((p) => (p.phase === 'complete' || p.phase === 'error' ? { ...p, phase: 'idle' } : p));
    },
    []
  );

  const handleAddFoldersInput = useCallback(
    (fileList: FileList) => {
      mergeIngested(ingestFileList(fileList, 'upload', 'Selected_Folder'));
    },
    [mergeIngested]
  );

  const handleAddFilesInput = useCallback(
    (fileList: FileList) => {
      mergeIngested(ingestFileList(fileList, 'upload', 'Loose_Files'));
    },
    [mergeIngested]
  );

  const handleLoadSample = useCallback(() => {
    const sample = generateSampleWorkspace();
    setFolders(sample.folders);
    setFiles(sample.files);
    setCategoryFilter('all');
    setSizeFilter('all');
    setSearchQuery('');
    setExportProgress({
      phase: 'idle',
      percent: 0,
      currentFile: '',
      processedCount: 0,
      totalCount: 0,
    });
  }, []);

  const handleToggleFolder = useCallback((folderId: string) => {
    setFolders((prev) =>
      prev.map((f) => (f.id === folderId ? { ...f, included: !f.included } : f))
    );
  }, []);

  const handleRemoveFolder = useCallback((folderId: string) => {
    setFolders((prev) => prev.filter((f) => f.id !== folderId));
    setFiles((prev) => prev.filter((f) => f.sourceFolderId !== folderId));
  }, []);

  const handleClearAll = useCallback(() => {
    setFolders([]);
    setFiles([]);
    setSearchQuery('');
    setCategoryFilter('all');
    setSizeFilter('all');
    setExportProgress({
      phase: 'idle',
      percent: 0,
      currentFile: '',
      processedCount: 0,
      totalCount: 0,
    });
  }, []);

  const handleToggleFileIncluded = useCallback((fileId: string) => {
    setFiles((prev) =>
      prev.map((f) => (f.id === fileId ? { ...f, included: !f.included } : f))
    );
  }, []);

  const handleRenameFile = useCallback((fileId: string, newName: string) => {
    setFiles((prev) =>
      prev.map((f) => (f.id === fileId ? { ...f, customName: newName } : f))
    );
  }, []);

  // Global drag & drop handlers
  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    dragDepthRef.current += 1;
    if (e.dataTransfer.types.includes('Files')) {
      setIsDraggingOver(true);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDraggingOver(false);
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    dragDepthRef.current = 0;
    setIsDraggingOver(false);
    if (e.dataTransfer) {
      const result = await ingestDataTransfer(e.dataTransfer);
      mergeIngested(result);
    }
  };

  const handleExport = async (overrideMode?: 'zip' | 'folder') => {
    const mode = overrideMode || config.outputMode;
    if (plan.activeEntries.length === 0) return;

    try {
      if (mode === 'zip') {
        await exportAsZip(plan, config, setExportProgress);
      } else {
        await exportToLocalFolder(plan, config, setExportProgress);
      }
    } catch (err) {
      setExportProgress({
        phase: 'error',
        percent: 0,
        currentFile: '',
        processedCount: 0,
        totalCount: plan.activeEntries.length,
        message: err instanceof Error ? err.message : 'Export failed unexpectedly.',
        fallbackToZipSuggested: mode === 'folder',
      });
    }
  };

  const isExporting =
    exportProgress.phase === 'preparing' ||
    exportProgress.phase === 'processing' ||
    exportProgress.phase === 'finalizing';

  const activePathPreview = useMemo(() => {
    const parts: string[] = [];
    if (config.wrapInRootFolder) {
      parts.push(config.destinationFolderName || 'Organized_Files');
    }
    for (const dim of config.hierarchyOrder) {
      if (!config.enabledDimensions[dim]) continue;
      if (dim === 'type') parts.push(config.typeGroupingMode === 'extension' ? 'JPG' : 'Images');
      if (dim === 'date') {
        if (config.dateGranularity === 'year') parts.push('2026');
        else if (config.dateGranularity === 'year-month-nested') parts.push('2026 / 2026-11');
        else if (config.dateGranularity === 'full-date') parts.push('2026-11-14');
        else parts.push('2026-11');
      }
      if (dim === 'size') parts.push('Medium (1 MB - 10 MB)');
      if (dim === 'source') parts.push('Source_Folder');
    }
    parts.push('photo.jpg');
    return parts.join(' / ');
  }, [config]);

  const availableCategories = useMemo(
    () => Array.from(new Set(plan.entries.map((e) => e.category))).sort(),
    [plan.entries]
  );

  const availableSizeBuckets = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of plan.entries) {
      map.set(e.sizeBucket, e.sizeBucketOrder);
    }
    return Array.from(map.entries())
      .sort((a, b) => a[1] - b[1])
      .map(([label]) => label);
  }, [plan.entries]);

  return (
    <div
      className="min-h-screen flex flex-col bg-slate-50 text-slate-900"
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Hidden input for empty-state CTA */}
        <input
          ref={emptyFolderInputRef}
          type="file"
          multiple
          webkitdirectory=""
          className="hidden"
          onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            handleAddFoldersInput(e.target.files);
          }
          e.target.value = '';
        }}
      />

      {/* Drag & Drop Global Overlay */}
      {isDraggingOver && (
        <div className="fixed inset-0 z-50 bg-blue-600/10 backdrop-blur-[1px] border-2 border-dashed border-blue-600 m-3 rounded-xl flex items-center justify-center pointer-events-none">
          <div className="bg-white border border-slate-200 rounded-lg px-8 py-6 shadow-lg text-center">
            <Upload className="w-8 h-8 text-blue-600 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-900">
              Drop folders or files to add them to your workspace
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Each dropped folder keeps its source identity and nested files
            </p>
          </div>
        </div>
      )}

      {/* Top Header Bar */}
      <header className="h-14 border-b border-slate-200 bg-white px-5 flex items-center justify-between gap-6 shrink-0">
        <div className="flex items-center gap-4 min-w-0">
          <span className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            FoldSort
          </span>
          <span className="hidden sm:inline text-slate-300" aria-hidden="true">
            /
          </span>
          <span className="hidden sm:inline text-xs text-slate-500 font-mono tabular-nums truncate">
            {folders.length === 0
              ? 'No folders loaded'
              : `${folders.filter((f) => f.included).length} of ${folders.length} ${
                  folders.length === 1 ? 'folder' : 'folders'
                } · ${plan.stats.includedCount} ready files · ${formatBytes(
                  plan.stats.totalIncludedBytes
                )}`}
          </span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleLoadSample}
            className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            Load Sample
          </button>
          <button
            type="button"
            disabled={plan.activeEntries.length === 0 || isExporting}
            onClick={() => handleExport()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            {isExporting
              ? `Exporting ${exportProgress.percent}%`
              : config.outputMode === 'zip'
                ? 'Save as ZIP'
                : 'Save to Folder'}
          </button>
        </div>
      </header>

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        <SidebarConfig
          folders={folders}
          files={files}
          config={config}
          isDraggingOver={isDraggingOver}
          onAddFoldersInput={handleAddFoldersInput}
          onAddFilesInput={handleAddFilesInput}
          onToggleFolder={handleToggleFolder}
          onRemoveFolder={handleRemoveFolder}
          onClearAll={handleClearAll}
          onUpdateConfig={setConfig}
        />

        <main className="flex-1 min-w-0 p-5 lg:p-6 space-y-5 overflow-y-auto">
          {/* Export Progress / Status Banner */}
          {exportProgress.phase !== 'idle' && (
            <div
              className={`rounded-lg border px-4 py-3 flex flex-wrap items-center justify-between gap-3 ${
                exportProgress.phase === 'error'
                  ? 'border-red-200 bg-red-50 text-red-900'
                  : exportProgress.phase === 'complete'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-blue-200 bg-blue-50 text-blue-900'
              }`}
            >
              <div className="flex items-start gap-2.5 min-w-0 flex-1">
                {exportProgress.phase === 'error' ? (
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                ) : exportProgress.phase === 'complete' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <Layers className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-medium">
                    {exportProgress.message ||
                      `${
                        exportProgress.phase === 'finalizing'
                          ? 'Compressing archive'
                          : 'Processing files'
                      } (${exportProgress.processedCount} of ${exportProgress.totalCount})`}
                  </div>
                  {isExporting && (
                    <div className="mt-2">
                      <div className="h-1.5 w-full rounded-full bg-blue-200/70 overflow-hidden">
                        <div
                          className="h-full bg-blue-600 transition-all duration-150"
                          style={{ width: `${exportProgress.percent}%` }}
                        />
                      </div>
                      <div className="text-[11px] font-mono text-blue-800 truncate mt-1">
                        {exportProgress.currentFile}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {exportProgress.fallbackToZipSuggested && (
                  <button
                    type="button"
                    onClick={() => {
                      setConfig((prev) => ({ ...prev, outputMode: 'zip' }));
                      handleExport('zip');
                    }}
                    className="px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded transition-colors whitespace-nowrap"
                  >
                    Export as ZIP Instead
                  </button>
                )}
                {!isExporting && (
                  <button
                    type="button"
                    onClick={() =>
                      setExportProgress((p) => ({ ...p, phase: 'idle', message: undefined }))
                    }
                    aria-label="Dismiss notice"
                    className="p-1 opacity-60 hover:opacity-100 rounded"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Path Preview Strip */}
          <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-medium text-slate-500">
                Output Path Pattern
              </div>
              <div className="text-xs font-mono text-slate-900 truncate mt-0.5">
                {activePathPreview}
              </div>
            </div>
            <div className="text-xs text-slate-500 whitespace-nowrap shrink-0">
              Mode:{' '}
              <span className="font-medium text-slate-800">
                {config.outputMode === 'zip' ? 'ZIP Archive (.zip)' : 'Separate Local Folder'}
              </span>
            </div>
          </div>

          {files.length === 0 ? (
            /* Empty State */
            <div className="border border-slate-200 rounded-lg bg-white p-8 lg:p-12 text-center max-w-3xl mx-auto mt-4">
              <div className="w-12 h-12 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center mx-auto mb-4">
                <FolderOutput className="w-6 h-6 text-slate-700" />
              </div>
              <h1 className="text-xl font-semibold text-slate-900 text-balance">
                Consolidate multiple folders into one organized destination
              </h1>
              <p className="text-sm text-slate-600 max-w-xl mx-auto mt-2 leading-relaxed">
                Select or drop several folders containing mixed files. FoldSort merges every nested file, resolves duplicate names, organizes everything by file type, date, and size, and saves the result as a clean ZIP archive or local folder.
              </p>

              <div className="flex flex-wrap items-center justify-center gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => emptyFolderInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  <FolderInput className="w-4 h-4" />
                  Select Folders to Organize
                </button>
                <button
                  type="button"
                  onClick={handleLoadSample}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  <Sparkles className="w-4 h-4 text-slate-500" />
                  Try with Sample Folders (4 Folders, 17 Files)
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-left mt-8 pt-6 border-t border-slate-100">
                <div>
                  <h3 className="text-xs font-semibold text-slate-900">1. Add Any Number of Folders</h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Add folders sequentially or drag-and-drop multiple directories at once, including all nested files.
                  </p>
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-slate-900">2. Sort by Type, Date & Size</h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Customize folder nesting order, date granularity, size tiers, and duplicate handling live.
                  </p>
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-slate-900">3. Save as ZIP or Folder</h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Download a single structured ZIP archive with a CSV manifest or write directly to a destination folder.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Summary Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-5 border border-slate-200 rounded-lg bg-white divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
                <div className="px-4 py-3">
                  <div className="text-[11px] text-slate-500">Source Folders</div>
                  <div className="text-lg font-semibold text-slate-900 font-mono tabular-nums mt-0.5">
                    {folders.filter((f) => f.included).length}
                    <span className="text-xs font-normal text-slate-400">
                      /{folders.length}
                    </span>
                  </div>
                </div>
                <div className="px-4 py-3">
                  <div className="text-[11px] text-slate-500">Files to Save</div>
                  <div className="text-lg font-semibold text-slate-900 font-mono tabular-nums mt-0.5">
                    {plan.stats.includedCount}
                    <span className="text-xs font-normal text-slate-400">
                      /{plan.stats.totalSourceFiles}
                    </span>
                  </div>
                </div>
                <div className="px-4 py-3">
                  <div className="text-[11px] text-slate-500">Organized Size</div>
                  <div className="text-lg font-semibold text-slate-900 font-mono tabular-nums mt-0.5">
                    {formatBytes(plan.stats.totalIncludedBytes)}
                  </div>
                </div>
                <div className="px-4 py-3">
                  <div className="text-[11px] text-slate-500">Output Folders</div>
                  <div className="text-lg font-semibold text-slate-900 font-mono tabular-nums mt-0.5">
                    {plan.stats.destinationFolderCount}
                  </div>
                </div>
                <div className="px-4 py-3 col-span-2 sm:col-span-1">
                  <div className="text-[11px] text-slate-500">Conflicts Handled</div>
                  <div className="text-lg font-semibold text-slate-900 font-mono tabular-nums mt-0.5">
                    {plan.stats.renamedCount + plan.stats.skippedDuplicatesCount}
                  </div>
                </div>
              </div>

              {/* View Switcher & Filters */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
                  {(
                    [
                      { id: 'tree', label: 'Destination Tree' },
                      { id: 'ledger', label: 'File Ledger' },
                      { id: 'breakdown', label: 'Type, Date & Size Breakdown' },
                    ] as Array<{ id: WorkspaceView; label: string }>
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveView(tab.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        activeView === tab.id
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {activeView !== 'breakdown' && (
                  <div className="flex flex-wrap items-center gap-2 flex-1 sm:flex-initial justify-end">
                    <div className="relative min-w-[200px] flex-1 sm:flex-initial">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search file, extension, path..."
                        className="w-full rounded-md border border-slate-200 bg-white pl-8 pr-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                      />
                    </div>

                    {activeView === 'ledger' && (
                      <>
                        <select
                          value={categoryFilter}
                          onChange={(e) => setCategoryFilter(e.target.value)}
                          aria-label="Filter by file type"
                          className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-blue-600 focus:outline-none"
                        >
                          <option value="all">All Types</option>
                          {availableCategories.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>

                        <select
                          value={sizeFilter}
                          onChange={(e) => setSizeFilter(e.target.value)}
                          aria-label="Filter by file size"
                          className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-blue-600 focus:outline-none"
                        >
                          <option value="all">All Sizes</option>
                          {availableSizeBuckets.map((bucket) => (
                            <option key={bucket} value={bucket}>
                              {bucket}
                            </option>
                          ))}
                        </select>
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Active View */}
              {activeView === 'tree' && (
                <DestinationTreeView
                  tree={plan.tree}
                  searchQuery={searchQuery}
                  onToggleFileIncluded={handleToggleFileIncluded}
                  onRenameFile={handleRenameFile}
                  onPreviewFile={setPreviewEntry}
                />
              )}

              {activeView === 'ledger' && (
                <FileLedgerView
                  entries={plan.entries}
                  searchQuery={searchQuery}
                  categoryFilter={categoryFilter}
                  sizeFilter={sizeFilter}
                  onToggleFileIncluded={handleToggleFileIncluded}
                  onPreviewFile={setPreviewEntry}
                />
              )}

              {activeView === 'breakdown' && <BreakdownSummaryView plan={plan} />}
            </>
          )}
        </main>
      </div>

      <FilePreviewModal entry={previewEntry} onClose={() => setPreviewEntry(null)} />
    </div>
  );
}
