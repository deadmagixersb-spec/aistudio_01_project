import React, { useRef } from 'react';
import {
  ArrowDown,
  ArrowUp,
  FilePlus,
  FolderArchive,
  FolderInput,
  FolderOpen,
  HardDrive,
  Trash2,
} from 'lucide-react';
import {
  CollisionStrategy,
  DateGranularity,
  HierarchyDimension,
  ManagedFile,
  OrganizationConfig,
  SizePreset,
  SourceFolder,
  TypeGroupingMode,
} from '../types/organizer';
import { formatBytes } from '../utils/organizerEngine';

interface SidebarConfigProps {
  folders: SourceFolder[];
  files: ManagedFile[];
  config: OrganizationConfig;
  isDraggingOver: boolean;
  onAddFoldersInput: (fileList: FileList) => void;
  onAddFilesInput: (fileList: FileList) => void;
  onToggleFolder: (folderId: string) => void;
  onRemoveFolder: (folderId: string) => void;
  onClearAll: () => void;
  onUpdateConfig: (updater: (prev: OrganizationConfig) => OrganizationConfig) => void;
}

const DIMENSION_META: Record<HierarchyDimension, { label: string; hint: string }> = {
  type: { label: 'File Type', hint: 'Images, Documents, Videos...' },
  date: { label: 'Modified Date', hint: 'Year / Month / Day' },
  size: { label: 'File Size', hint: 'Small, Medium, Large' },
  source: { label: 'Source Folder', hint: 'Original folder name' },
};

export const SidebarConfig: React.FC<SidebarConfigProps> = ({
  folders,
  files,
  config,
  isDraggingOver,
  onAddFoldersInput,
  onAddFilesInput,
  onToggleFolder,
  onRemoveFolder,
  onClearAll,
  onUpdateConfig,
}) => {
  const folderInputRef = useRef<HTMLInputElement>(null);
  const filesInputRef = useRef<HTMLInputElement>(null);

  const folderStats = React.useMemo(() => {
    const map = new Map<string, { count: number; size: number }>();
    for (const f of files) {
      const curr = map.get(f.sourceFolderId) || { count: 0, size: 0 };
      curr.count += 1;
      curr.size += f.size;
      map.set(f.sourceFolderId, curr);
    }
    return map;
  }, [files]);

  const moveDimension = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= config.hierarchyOrder.length) return;
    onUpdateConfig((prev) => {
      const nextOrder = [...prev.hierarchyOrder];
      const [item] = nextOrder.splice(index, 1);
      nextOrder.splice(target, 0, item);
      return { ...prev, hierarchyOrder: nextOrder };
    });
  };

  const toggleDimension = (dim: HierarchyDimension) => {
    onUpdateConfig((prev) => ({
      ...prev,
      enabledDimensions: {
        ...prev.enabledDimensions,
        [dim]: !prev.enabledDimensions[dim],
      },
    }));
  };

  const applyPresetOrder = (
    order: HierarchyDimension[],
    enabled: Record<HierarchyDimension, boolean>
  ) => {
    onUpdateConfig((prev) => ({
      ...prev,
      hierarchyOrder: order,
      enabledDimensions: enabled,
    }));
  };

  return (
    <aside className="w-full lg:w-[328px] shrink-0 border-b lg:border-b-0 lg:border-r border-slate-200 bg-white flex flex-col">
      {/* Hidden native inputs */}
      <input
        ref={folderInputRef}
        type="file"
        multiple
        webkitdirectory=""
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onAddFoldersInput(e.target.files);
          }
          e.target.value = '';
        }}
      />
      <input
        ref={filesInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onAddFilesInput(e.target.files);
          }
          e.target.value = '';
        }}
      />

      <div className="p-5 space-y-6 overflow-y-auto lg:max-h-[calc(100vh-57px)]">
        {/* 1. Source Folders */}
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-slate-900">Source Folders</h2>
            {folders.length > 0 && (
              <button
                type="button"
                onClick={onClearAll}
                className="text-xs font-medium text-slate-500 hover:text-red-600 transition-colors whitespace-nowrap shrink-0"
              >
                Clear All
              </button>
            )}
          </div>

          <div
            className={`rounded-lg border border-dashed p-3.5 transition-colors ${
              isDraggingOver
                ? 'border-blue-600 bg-blue-50/60'
                : 'border-slate-300 bg-slate-50/70'
            }`}
          >
            <p className="text-xs text-slate-600 leading-relaxed mb-3">
              Drop multiple folders anywhere on this workspace, or pick folders one by one to combine them.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => folderInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                <FolderInput className="w-3.5 h-3.5" />
                Add Folder
              </button>
              <button
                type="button"
                onClick={() => filesInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                <FilePlus className="w-3.5 h-3.5" />
                Add Files
              </button>
            </div>
          </div>

          {folders.length > 0 && (
            <ul className="mt-3 divide-y divide-slate-100 border border-slate-200 rounded-lg bg-white">
              {folders.map((folder) => {
                const st = folderStats.get(folder.id) || { count: 0, size: 0 };
                return (
                  <li
                    key={folder.id}
                    className="flex items-center justify-between gap-2 px-3 py-2.5 hover:bg-slate-50/80 transition-colors"
                  >
                    <label className="flex items-start gap-2.5 min-w-0 cursor-pointer flex-1">
                      <input
                        type="checkbox"
                        checked={folder.included}
                        onChange={() => onToggleFolder(folder.id)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                      />
                      <div className="min-w-0 flex-1">
                        <div
                          className={`text-xs font-medium truncate ${
                            folder.included ? 'text-slate-900' : 'text-slate-400 line-through'
                          }`}
                          title={folder.name}
                        >
                          {folder.name}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                          {st.count} {st.count === 1 ? 'file' : 'files'} · {formatBytes(st.size)}
                        </div>
                      </div>
                    </label>
                    <button
                      type="button"
                      onClick={() => onRemoveFolder(folder.id)}
                      title={`Remove ${folder.name}`}
                      aria-label={`Remove ${folder.name}`}
                      className="p-1.5 text-slate-400 hover:text-red-600 rounded transition-colors shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <hr className="border-slate-200" />

        {/* 2. Hierarchy Order */}
        <section>
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-sm font-semibold text-slate-900">Folder Organization Order</h2>
          </div>
          <p className="text-xs text-slate-500 mb-3">
            Enable and reorder nesting levels for the unified destination folder.
          </p>

          <div className="flex flex-wrap gap-1.5 mb-3">
            <button
              type="button"
              onClick={() =>
                applyPresetOrder(['type', 'date', 'size', 'source'], {
                  type: true,
                  date: true,
                  size: true,
                  source: false,
                })
              }
              className="px-2.5 py-1 text-[11px] font-medium rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 transition-colors whitespace-nowrap shrink-0"
            >
              Type / Date / Size
            </button>
            <button
              type="button"
              onClick={() =>
                applyPresetOrder(['date', 'type', 'size', 'source'], {
                  type: true,
                  date: true,
                  size: false,
                  source: false,
                })
              }
              className="px-2.5 py-1 text-[11px] font-medium rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 transition-colors whitespace-nowrap shrink-0"
            >
              Date / Type
            </button>
            <button
              type="button"
              onClick={() =>
                applyPresetOrder(['size', 'type', 'date', 'source'], {
                  type: true,
                  date: false,
                  size: true,
                  source: false,
                })
              }
              className="px-2.5 py-1 text-[11px] font-medium rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 transition-colors whitespace-nowrap shrink-0"
            >
              Size / Type
            </button>
          </div>

          <ul className="divide-y divide-slate-100 border border-slate-200 rounded-lg bg-white">
            {config.hierarchyOrder.map((dim, idx) => {
              const enabled = config.enabledDimensions[dim];
              const meta = DIMENSION_META[dim];
              return (
                <li
                  key={dim}
                  className="flex items-center justify-between gap-2 px-3 py-2"
                >
                  <label className="flex items-center gap-2.5 min-w-0 cursor-pointer flex-1">
                    <input
                      type="checkbox"
                      checked={enabled}
                      onChange={() => toggleDimension(dim)}
                      className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                    />
                    <div className="min-w-0">
                      <div
                        className={`text-xs font-medium ${
                          enabled ? 'text-slate-900' : 'text-slate-400'
                        }`}
                      >
                        {meta.label}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">{meta.hint}</div>
                    </div>
                  </label>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveDimension(idx, -1)}
                      aria-label={`Move ${meta.label} up`}
                      className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 disabled:pointer-events-none rounded"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === config.hierarchyOrder.length - 1}
                      onClick={() => moveDimension(idx, 1)}
                      aria-label={`Move ${meta.label} down`}
                      className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 disabled:pointer-events-none rounded"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <hr className="border-slate-200" />

        {/* 3. Classification Rules */}
        <section className="space-y-4">
          <h2 className="text-sm font-semibold text-slate-900">Sorting & Rule Details</h2>

          {/* File Type Mode */}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              File Type Grouping
            </label>
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-md">
              {(
                [
                  { id: 'category', label: 'Smart Category' },
                  { id: 'extension', label: 'By Extension' },
                ] as Array<{ id: TypeGroupingMode; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    onUpdateConfig((prev) => ({ ...prev, typeGroupingMode: opt.id }))
                  }
                  className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                    config.typeGroupingMode === opt.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Date Granularity */}
          <div>
            <label
              htmlFor="date-granularity"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Date Folder Format
            </label>
            <select
              id="date-granularity"
              value={config.dateGranularity}
              onChange={(e) =>
                onUpdateConfig((prev) => ({
                  ...prev,
                  dateGranularity: e.target.value as DateGranularity,
                }))
              }
              className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              <option value="year-month">Year-Month (2026-11)</option>
              <option value="year-month-nested">Year / Month (2026 / 2026-11)</option>
              <option value="year">Year Only (2026)</option>
              <option value="full-date">Exact Date (2026-11-14)</option>
            </select>
          </div>

          {/* Size Preset */}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Size Buckets
            </label>
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-md">
              {(
                [
                  { id: '3-tier', label: '3-Tier' },
                  { id: '5-tier', label: '5-Tier' },
                  { id: 'custom', label: 'Custom' },
                ] as Array<{ id: SizePreset; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateConfig((prev) => ({ ...prev, sizePreset: opt.id }))}
                  className={`px-2 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                    config.sizePreset === opt.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {config.sizePreset === 'custom' && (
              <div className="mt-2 grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    Small Max (MB)
                  </label>
                  <input
                    type="number"
                    min={0.1}
                    step={0.5}
                    value={config.customSizeThresholds.smallMaxMB}
                    onChange={(e) => {
                      const val = Math.max(0.1, Number(e.target.value) || 1);
                      onUpdateConfig((prev) => ({
                        ...prev,
                        customSizeThresholds: { ...prev.customSizeThresholds, smallMaxMB: val },
                      }));
                    }}
                    className="w-full rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    Medium Max (MB)
                  </label>
                  <input
                    type="number"
                    min={1}
                    step={1}
                    value={config.customSizeThresholds.mediumMaxMB}
                    onChange={(e) => {
                      const val = Math.max(1, Number(e.target.value) || 10);
                      onUpdateConfig((prev) => ({
                        ...prev,
                        customSizeThresholds: { ...prev.customSizeThresholds, mediumMaxMB: val },
                      }));
                    }}
                    className="w-full rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-mono tabular-nums"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Collision Strategy */}
          <div>
            <label
              htmlFor="collision-strategy"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Duplicate & Name Collisions
            </label>
            <select
              id="collision-strategy"
              value={config.collisionStrategy}
              onChange={(e) =>
                onUpdateConfig((prev) => ({
                  ...prev,
                  collisionStrategy: e.target.value as CollisionStrategy,
                }))
              }
              className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              <option value="rename">Auto-rename duplicates (file (1).ext)</option>
              <option value="skip-duplicate">Skip exact duplicates (same name & size)</option>
              <option value="keep-newest">Keep newest modified copy only</option>
              <option value="prefix-source">Prefix with source folder name</option>
            </select>
          </div>

          <div className="space-y-2 pt-1">
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={config.preserveOriginalSubfolders}
                onChange={(e) =>
                  onUpdateConfig((prev) => ({
                    ...prev,
                    preserveOriginalSubfolders: e.target.checked,
                  }))
                }
                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
              />
              Preserve inner source subfolders
            </label>

            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={config.ignoreHiddenFiles}
                onChange={(e) =>
                  onUpdateConfig((prev) => ({
                    ...prev,
                    ignoreHiddenFiles: e.target.checked,
                  }))
                }
                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
              />
              Ignore hidden/system files (.DS_Store)
            </label>
          </div>
        </section>

        <hr className="border-slate-200" />

        {/* 4. Output Target */}
        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">Destination & Save Choice</h2>

          <div>
            <label
              htmlFor="dest-folder-name"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Destination Folder / Archive Name
            </label>
            <input
              id="dest-folder-name"
              type="text"
              value={config.destinationFolderName}
              onChange={(e) =>
                onUpdateConfig((prev) => ({
                  ...prev,
                  destinationFolderName: e.target.value,
                }))
              }
              placeholder="Organized_Files"
              className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-mono text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-md">
            <button
              type="button"
              onClick={() => onUpdateConfig((prev) => ({ ...prev, outputMode: 'zip' }))}
              className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                config.outputMode === 'zip'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FolderArchive className="w-3.5 h-3.5" />
              Save as ZIP
            </button>
            <button
              type="button"
              onClick={() => onUpdateConfig((prev) => ({ ...prev, outputMode: 'folder' }))}
              className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                config.outputMode === 'folder'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <HardDrive className="w-3.5 h-3.5" />
              Local Folder
            </button>
          </div>

          {config.outputMode === 'zip' ? (
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600">ZIP Compression</span>
                <select
                  value={config.zipCompression}
                  onChange={(e) =>
                    onUpdateConfig((prev) => ({
                      ...prev,
                      zipCompression: e.target.value as 'DEFLATE' | 'STORE',
                    }))
                  }
                  className="rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-800"
                >
                  <option value="DEFLATE">Balanced (Smaller ZIP)</option>
                  <option value="STORE">Fast (Uncompressed)</option>
                </select>
              </div>
            </div>
          ) : (
            <p className="text-[11px] text-slate-500 leading-relaxed flex items-start gap-1.5">
              <FolderOpen className="w-3.5 h-3.5 shrink-0 mt-0.5 text-slate-400" />
              Writes organized subfolders directly into a chosen folder on your device (when browser permissions allow; otherwise export as ZIP).
            </p>
          )}

          <div className="space-y-2">
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={config.wrapInRootFolder}
                onChange={(e) =>
                  onUpdateConfig((prev) => ({
                    ...prev,
                    wrapInRootFolder: e.target.checked,
                  }))
                }
                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
              />
              Wrap files inside "{config.destinationFolderName || 'Organized_Files'}/"
            </label>

            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={config.includeManifest}
                onChange={(e) =>
                  onUpdateConfig((prev) => ({
                    ...prev,
                    includeManifest: e.target.checked,
                  }))
                }
                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
              />
              Include organization_manifest.csv report
            </label>
          </div>
        </section>
      </div>
    </aside>
  );
};
