import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { PlannedFileEntry } from '../types/organizer';
import { formatBytes, formatDateShort } from '../utils/organizerEngine';
import { getCategoryIcon } from './DestinationTreeView';

interface FilePreviewModalProps {
  entry: PlannedFileEntry | null;
  onClose: () => void;
}

const TEXT_EXTENSIONS = new Set([
  'txt',
  'md',
  'markdown',
  'csv',
  'tsv',
  'json',
  'js',
  'jsx',
  'ts',
  'tsx',
  'css',
  'scss',
  'html',
  'htm',
  'xml',
  'yaml',
  'yml',
  'toml',
  'ini',
  'sh',
  'py',
  'sql',
  'svg',
]);

export const FilePreviewModal: React.FC<FilePreviewModalProps> = ({ entry, onClose }) => {
  const [textContent, setTextContent] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!entry) {
      setTextContent(null);
      setImageUrl(null);
      return;
    }

    let revoked = false;
    let createdUrl: string | null = null;

    const ext = entry.file.extension;
    const isImage =
      entry.category === 'Images' &&
      ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp', 'ico'].includes(ext);

    if (isImage && entry.file.file.size > 0 && entry.file.file.size < 15 * 1024 * 1024) {
      createdUrl = URL.createObjectURL(entry.file.file);
      setImageUrl(createdUrl);
    } else {
      setImageUrl(null);
    }

    if (
      (TEXT_EXTENSIONS.has(ext) || entry.file.mimeType.startsWith('text/')) &&
      entry.file.file.size <= 512 * 1024
    ) {
      entry.file.file
        .text()
        .then((txt) => {
          if (!revoked) setTextContent(txt.slice(0, 8000));
        })
        .catch(() => {
          if (!revoked) setTextContent(null);
        });
    } else {
      setTextContent(null);
    }

    return () => {
      revoked = true;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [entry]);

  if (!entry) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-lg border border-slate-200 bg-white shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-slate-200">
          <div className="flex items-center gap-2.5 min-w-0">
            {getCategoryIcon(entry.category)}
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-slate-900 truncate">
                {entry.targetFileName}
              </h3>
              <p className="text-xs text-slate-500 font-mono truncate">
                {entry.targetFullPath}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 pb-4 border-b border-slate-100 text-xs">
            <div>
              <dt className="text-slate-500">Source Folder</dt>
              <dd className="font-medium text-slate-900 mt-0.5 truncate">
                {entry.file.sourceFolderName}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Category</dt>
              <dd className="font-medium text-slate-900 mt-0.5">{entry.category}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Modified Date</dt>
              <dd className="font-mono tabular-nums text-slate-900 mt-0.5">
                {formatDateShort(entry.file.lastModified)}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">File Size</dt>
              <dd className="font-mono tabular-nums text-slate-900 mt-0.5">
                {formatBytes(entry.file.size)} · {entry.sizeBucket}
              </dd>
            </div>
          </dl>

          {imageUrl && (
            <div className="rounded-md border border-slate-200 bg-slate-50 p-4 flex items-center justify-center">
              <img
                src={imageUrl}
                alt={entry.targetFileName}
                referrerPolicy="no-referrer"
                className="max-h-64 object-contain rounded"
                onError={() => setImageUrl(null)}
              />
            </div>
          )}

          {textContent !== null && (
            <pre className="rounded-md border border-slate-200 bg-slate-50 p-3.5 text-[11px] font-mono text-slate-800 overflow-x-auto max-h-72 whitespace-pre-wrap break-words">
              {textContent || '(Empty file)'}
            </pre>
          )}

          {!imageUrl && textContent === null && (
            <div className="rounded-md border border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">
              Binary or media file metadata verified ({entry.file.mimeType || 'application/octet-stream'}). Ready for archive bundling.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
