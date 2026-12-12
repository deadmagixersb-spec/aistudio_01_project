import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Eye } from 'lucide-react';
import { PlannedFileEntry } from '../types/organizer';
import { formatBytes, formatDateShort } from '../utils/organizerEngine';
import { getCategoryIcon } from './DestinationTreeView';

export type LedgerSortField = 'name' | 'type' | 'date' | 'size' | 'destination';

interface FileLedgerViewProps {
  entries: PlannedFileEntry[];
  searchQuery: string;
  categoryFilter: string;
  sizeFilter: string;
  onToggleFileIncluded: (fileId: string) => void;
  onPreviewFile: (entry: PlannedFileEntry) => void;
}

export const FileLedgerView: React.FC<FileLedgerViewProps> = ({
  entries,
  searchQuery,
  categoryFilter,
  sizeFilter,
  onToggleFileIncluded,
  onPreviewFile,
}) => {
  const [sortField, setSortField] = useState<LedgerSortField>('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const toggleSort = (field: LedgerSortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'size' || field === 'date' ? 'desc' : 'asc');
    }
  };

  const filteredAndSorted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = entries.filter((entry) => {
      if (categoryFilter !== 'all' && entry.category !== categoryFilter) return false;
      if (sizeFilter !== 'all' && entry.sizeBucket !== sizeFilter) return false;
      if (!q) return true;
      return (
        entry.file.name.toLowerCase().includes(q) ||
        entry.targetFileName.toLowerCase().includes(q) ||
        entry.file.sourceFolderName.toLowerCase().includes(q) ||
        entry.targetFullPath.toLowerCase().includes(q) ||
        entry.category.toLowerCase().includes(q)
      );
    });

    filtered.sort((a, b) => {
      let cmp = 0;
      switch (sortField) {
        case 'name':
          cmp = a.file.name.localeCompare(b.file.name);
          break;
        case 'type':
          cmp = a.category.localeCompare(b.category) || a.file.extension.localeCompare(b.file.extension);
          break;
        case 'date':
          cmp = a.file.lastModified - b.file.lastModified;
          break;
        case 'size':
          cmp = a.file.size - b.file.size;
          break;
        case 'destination':
          cmp = a.targetFullPath.localeCompare(b.targetFullPath);
          break;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return filtered;
  }, [entries, searchQuery, categoryFilter, sizeFilter, sortField, sortDir]);

  const renderSortIcon = (field: LedgerSortField) => {
    if (sortField !== field) return <ArrowUpDown className="w-3 h-3 text-slate-400" />;
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-blue-600" />
    ) : (
      <ArrowDown className="w-3 h-3 text-blue-600" />
    );
  };

  const renderStatusText = (entry: PlannedFileEntry) => {
    switch (entry.status) {
      case 'ready':
        return <span className="text-emerald-700 font-medium">Ready</span>;
      case 'renamed':
        return (
          <span className="text-amber-700 font-medium" title={entry.statusReason}>
            Renamed
          </span>
        );
      case 'skipped-duplicate':
        return (
          <span className="text-slate-500 font-medium" title={entry.statusReason}>
            Duplicate skipped
          </span>
        );
      case 'excluded':
        return (
          <span className="text-slate-400" title={entry.statusReason}>
            Excluded
          </span>
        );
    }
  };

  return (
    <div className="border border-slate-200 rounded-lg bg-white overflow-hidden">
      <div className="overflow-x-auto max-h-[560px]">
        <table className="w-full text-left border-collapse">
          <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 z-10">
            <tr className="text-[11px] font-semibold text-slate-600">
              <th className="py-2.5 pl-4 pr-2 w-9">Include</th>
              <th className="py-2.5 px-3">
                <button
                  type="button"
                  onClick={() => toggleSort('name')}
                  className="inline-flex items-center gap-1 hover:text-slate-900 whitespace-nowrap"
                >
                  Source File {renderSortIcon('name')}
                </button>
              </th>
              <th className="py-2.5 px-3">
                <button
                  type="button"
                  onClick={() => toggleSort('destination')}
                  className="inline-flex items-center gap-1 hover:text-slate-900 whitespace-nowrap"
                >
                  Target Path {renderSortIcon('destination')}
                </button>
              </th>
              <th className="py-2.5 px-3">
                <button
                  type="button"
                  onClick={() => toggleSort('type')}
                  className="inline-flex items-center gap-1 hover:text-slate-900 whitespace-nowrap"
                >
                  Type {renderSortIcon('type')}
                </button>
              </th>
              <th className="py-2.5 px-3 text-right">
                <button
                  type="button"
                  onClick={() => toggleSort('date')}
                  className="inline-flex items-center justify-end gap-1 hover:text-slate-900 whitespace-nowrap ml-auto"
                >
                  Modified {renderSortIcon('date')}
                </button>
              </th>
              <th className="py-2.5 px-3 text-right">
                <button
                  type="button"
                  onClick={() => toggleSort('size')}
                  className="inline-flex items-center justify-end gap-1 hover:text-slate-900 whitespace-nowrap ml-auto"
                >
                  Size {renderSortIcon('size')}
                </button>
              </th>
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 pl-2 pr-4 text-right">Inspect</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 text-xs">
            {filteredAndSorted.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-12 text-center text-slate-500">
                  No files match the current filter criteria.
                </td>
              </tr>
            ) : (
              filteredAndSorted.map((entry) => {
                const isExcluded = entry.status === 'excluded' || entry.status === 'skipped-duplicate';
                return (
                  <tr
                    key={entry.file.id}
                    className={`h-10 transition-colors hover:bg-slate-50/90 ${
                      isExcluded ? 'opacity-60' : ''
                    }`}
                  >
                    <td className="py-2 pl-4 pr-2">
                      <input
                        type="checkbox"
                        checked={entry.file.included}
                        onChange={() => onToggleFileIncluded(entry.file.id)}
                        aria-label={`Include ${entry.file.name}`}
                        className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                      />
                    </td>
                    <td className="py-2 px-3 max-w-[230px]">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="shrink-0">{getCategoryIcon(entry.category, 'w-3.5 h-3.5')}</span>
                        <div className="min-w-0">
                          <div className="font-medium text-slate-900 truncate" title={entry.file.name}>
                            {entry.file.name}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {entry.file.sourceFolderName}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-2 px-3 max-w-[280px]">
                      <div
                        className="font-mono text-[11px] text-slate-700 truncate"
                        title={entry.targetFullPath}
                      >
                        {entry.targetFullPath}
                      </div>
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap text-slate-600">
                      {entry.category}
                      {entry.file.extension ? ` · .${entry.file.extension}` : ''}
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {formatDateShort(entry.file.lastModified)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {formatBytes(entry.file.size)}
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap">{renderStatusText(entry)}</td>
                    <td className="py-2 pl-2 pr-4 text-right">
                      <button
                        type="button"
                        onClick={() => onPreviewFile(entry)}
                        aria-label={`Inspect ${entry.file.name}`}
                        className="p-1 text-slate-400 hover:text-blue-600 rounded transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
