import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Edit3,
  Eye,
  File as FileIcon,
  FileAudio,
  FileCode2,
  FileSpreadsheet,
  FileText,
  FileVideo,
  Folder,
  FolderArchive,
  FolderOpen,
  Image as ImageIcon,
} from 'lucide-react';
import {
  DestinationFolderNode,
  FileCategory,
  PlannedFileEntry,
} from '../types/organizer';
import { formatBytes, formatDateShort } from '../utils/organizerEngine';

interface DestinationTreeViewProps {
  tree: DestinationFolderNode;
  searchQuery: string;
  onToggleFileIncluded: (fileId: string) => void;
  onRenameFile: (fileId: string, newName: string) => void;
  onPreviewFile: (entry: PlannedFileEntry) => void;
}

export function getCategoryIcon(category: FileCategory, className = 'w-4 h-4') {
  switch (category) {
    case 'Images':
      return <ImageIcon className={`${className} text-blue-600`} />;
    case 'Documents':
      return <FileText className={`${className} text-slate-600`} />;
    case 'Spreadsheets & Data':
      return <FileSpreadsheet className={`${className} text-emerald-600`} />;
    case 'Videos':
      return <FileVideo className={`${className} text-indigo-600`} />;
    case 'Audio':
      return <FileAudio className={`${className} text-amber-600`} />;
    case 'Archives':
      return <FolderArchive className={`${className} text-orange-600`} />;
    case 'Code & Config':
      return <FileCode2 className={`${className} text-cyan-700`} />;
    default:
      return <FileIcon className={`${className} text-slate-500`} />;
  }
}

function collectFilesInSubtree(node: DestinationFolderNode): PlannedFileEntry[] {
  const list = [...node.files];
  for (const child of node.children) {
    list.push(...collectFilesInSubtree(child));
  }
  return list;
}

function findNodeById(node: DestinationFolderNode, id: string): DestinationFolderNode | null {
  if (node.id === id) return node;
  for (const child of node.children) {
    const found = findNodeById(child, id);
    if (found) return found;
  }
  return null;
}

export const DestinationTreeView: React.FC<DestinationTreeViewProps> = ({
  tree,
  searchQuery,
  onToggleFileIncluded,
  onRenameFile,
  onPreviewFile,
}) => {
  const [selectedNodeId, setSelectedNodeId] = useState<string>('root');
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(new Set());
  const [editingFileId, setEditingFileId] = useState<string | null>(null);
  const [editingValue, setEditingValue] = useState<string>('');

  const selectedNode = useMemo(
    () => findNodeById(tree, selectedNodeId) || tree,
    [tree, selectedNodeId]
  );

  const displayedFiles = useMemo(() => {
    const allInSelected = collectFilesInSubtree(selectedNode);
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allInSelected;
    return allInSelected.filter(
      (e) =>
        e.targetFileName.toLowerCase().includes(q) ||
        e.file.sourceFolderName.toLowerCase().includes(q) ||
        e.targetFullPath.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q)
    );
  }, [selectedNode, searchQuery]);

  const toggleCollapse = (id: string) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const expandAll = () => setCollapsedIds(new Set());

  const collapseBranches = () => {
    const ids = new Set<string>();
    const walk = (n: DestinationFolderNode) => {
      if (n.id !== 'root' && n.children.length > 0) ids.add(n.id);
      n.children.forEach(walk);
    };
    walk(tree);
    setCollapsedIds(ids);
  };

  const renderTreeNode = (node: DestinationFolderNode) => {
    const hasChildren = node.children.length > 0;
    const isCollapsed = collapsedIds.has(node.id);
    const isSelected = selectedNode.id === node.id;

    return (
      <div key={node.id}>
        <div
          className={`group flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md cursor-pointer transition-colors ${
            isSelected
              ? 'bg-blue-50 text-blue-900 font-medium'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
          style={{ paddingLeft: `${node.depth * 14 + 8}px` }}
          onClick={() => setSelectedNodeId(node.id)}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            {hasChildren ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleCollapse(node.id);
                }}
                aria-label={isCollapsed ? 'Expand folder' : 'Collapse folder'}
                className="p-0.5 text-slate-400 hover:text-slate-700 rounded shrink-0"
              >
                {isCollapsed ? (
                  <ChevronRight className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            ) : (
              <span className="w-4 shrink-0" />
            )}

            {isSelected || !isCollapsed ? (
              <FolderOpen
                className={`w-4 h-4 shrink-0 ${
                  isSelected ? 'text-blue-600' : 'text-slate-500'
                }`}
              />
            ) : (
              <Folder className="w-4 h-4 shrink-0 text-slate-400" />
            )}
            <span className="text-xs truncate">{node.name}</span>
          </div>

          <span className="text-[11px] font-mono tabular-nums text-slate-500 shrink-0">
            {node.totalFileCount}
          </span>
        </div>

        {hasChildren && !isCollapsed && (
          <div>{node.children.map((child) => renderTreeNode(child))}</div>
        )}
      </div>
    );
  };

  const commitRename = (fileId: string) => {
    const trimmed = editingValue.trim();
    if (trimmed) {
      onRenameFile(fileId, trimmed);
    }
    setEditingFileId(null);
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-[310px_1fr] border border-slate-200 rounded-lg bg-white overflow-hidden min-h-[460px]">
      {/* Left: Destination Folder Hierarchy */}
      <div className="border-b md:border-b-0 md:border-r border-slate-200 bg-slate-50/50 flex flex-col">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 bg-white">
          <span className="text-xs font-semibold text-slate-900">Destination Structure</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={expandAll}
              className="text-[11px] font-medium text-slate-500 hover:text-slate-900 whitespace-nowrap"
            >
              Expand
            </button>
            <span className="text-slate-300">/</span>
            <button
              type="button"
              onClick={collapseBranches}
              className="text-[11px] font-medium text-slate-500 hover:text-slate-900 whitespace-nowrap"
            >
              Collapse
            </button>
          </div>
        </div>

        <div className="p-2 overflow-y-auto max-h-[540px] flex-1">
          {renderTreeNode(tree)}
        </div>
      </div>

      {/* Right: Files inside selected folder */}
      <div className="flex flex-col min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-slate-200 bg-white">
          <div className="min-w-0">
            <div className="text-xs font-mono text-slate-800 truncate">
              /{selectedNode.path || selectedNode.name}
            </div>
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap shrink-0">
            {displayedFiles.length} {displayedFiles.length === 1 ? 'file' : 'files'} ·{' '}
            {formatBytes(displayedFiles.reduce((acc, f) => acc + f.file.size, 0))}
          </div>
        </div>

        {displayedFiles.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <FolderOpen className="w-8 h-8 text-slate-300 mb-2" />
            <p className="text-sm font-medium text-slate-700">No files match this view</p>
            <p className="text-xs text-slate-500 mt-1">
              Select another folder in the hierarchy or clear your search filter.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 overflow-y-auto max-h-[540px]">
            {displayedFiles.map((entry) => {
              const isEditing = editingFileId === entry.file.id;
              return (
                <li
                  key={entry.file.id}
                  className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-slate-50/80 transition-colors"
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div className="mt-0.5 shrink-0">{getCategoryIcon(entry.category)}</div>
                    <div className="min-w-0 flex-1">
                      {isEditing ? (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            autoFocus
                            value={editingValue}
                            onChange={(e) => setEditingValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') commitRename(entry.file.id);
                              if (e.key === 'Escape') setEditingFileId(null);
                            }}
                            onBlur={() => commitRename(entry.file.id)}
                            className="w-full max-w-xs rounded border border-blue-600 px-2 py-0.5 text-xs font-mono text-slate-900 focus:outline-none"
                          />
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-xs font-medium text-slate-900 truncate">
                            {entry.targetFileName}
                          </span>
                          {entry.status === 'renamed' && (
                            <span className="text-[11px] font-medium text-amber-700 whitespace-nowrap shrink-0">
                              Auto-renamed
                            </span>
                          )}
                        </div>
                      )}

                      <div className="text-[11px] text-slate-500 truncate mt-0.5">
                        <span>From {entry.file.sourceFolderName}</span>
                        <span aria-hidden="true"> · </span>
                        <span className="font-mono">{entry.targetFullPath}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    <div className="hidden sm:block text-right font-mono tabular-nums text-[11px] text-slate-500">
                      <div>{formatBytes(entry.file.size)}</div>
                      <div>{formatDateShort(entry.file.lastModified)}</div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onPreviewFile(entry)}
                        title="Inspect file"
                        aria-label={`Inspect ${entry.targetFileName}`}
                        className="p-1.5 text-slate-400 hover:text-blue-600 rounded transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingFileId(entry.file.id);
                          setEditingValue(entry.file.customName || entry.file.name);
                        }}
                        title="Rename output file"
                        aria-label={`Rename ${entry.targetFileName}`}
                        className="p-1.5 text-slate-400 hover:text-slate-700 rounded transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleFileIncluded(entry.file.id)}
                        className="px-2 py-1 text-[11px] font-medium text-slate-500 hover:text-red-600 rounded transition-colors whitespace-nowrap"
                      >
                        Exclude
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
};
