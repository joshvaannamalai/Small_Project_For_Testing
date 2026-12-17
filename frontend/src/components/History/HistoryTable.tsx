import { Download, Film, Music, RefreshCw, Trash2 } from 'lucide-react';
import type { HistoryItem } from '../../api/historyApi';
import { getMediaFileUrl } from '../../api/mediaApi';

interface HistoryTableProps {
  items: HistoryItem[];
  onRedownload: (item: HistoryItem) => void;
  onDeleteRequest: (item: HistoryItem) => void;
  isRedownloadingId?: string | null;
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '—';
  const units = ['B', 'KB', 'MB', 'GB'];
  let value = bytes;
  let idx = 0;
  while (value >= 1024 && idx < units.length - 1) {
    value /= 1024;
    idx++;
  }
  return `${value.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

function formatDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function HistoryTable({
  items,
  onRedownload,
  onDeleteRequest,
  isRedownloadingId,
}: HistoryTableProps) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <table className="min-w-full divide-y divide-slate-200 text-left text-sm dark:divide-slate-800">
        <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:bg-slate-950/60 dark:text-slate-400">
          <tr>
            <th scope="col" className="px-4 py-3.5">Media</th>
            <th scope="col" className="px-4 py-3.5">Format</th>
            <th scope="col" className="px-4 py-3.5">Quality</th>
            <th scope="col" className="px-4 py-3.5">Size</th>
            <th scope="col" className="px-4 py-3.5">Status</th>
            <th scope="col" className="px-4 py-3.5">Date</th>
            <th scope="col" className="px-4 py-3.5 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
          {items.map((item) => {
            const isCompleted = item.status === 'Completed';
            return (
              <tr
                key={item.id}
                className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
              >
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3 max-w-xs sm:max-w-sm">
                    <div className="h-11 w-20 shrink-0 overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-800">
                      {item.thumbnailUrl ? (
                        <img
                          src={item.thumbnailUrl}
                          alt={item.title}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-slate-400">
                          {item.format === 'mp3' ? (
                            <Music className="h-4 w-4" />
                          ) : (
                            <Film className="h-4 w-4" />
                          )}
                        </div>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900 dark:text-slate-100">
                        {item.title}
                      </p>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {item.url}
                      </p>
                    </div>
                  </div>
                </td>

                <td className="px-4 py-3 whitespace-nowrap">
                  <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold uppercase text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    {item.format === 'mp3' ? (
                      <Music className="h-3 w-3" />
                    ) : (
                      <Film className="h-3 w-3" />
                    )}
                    {item.format}
                  </span>
                </td>

                <td className="px-4 py-3 whitespace-nowrap text-xs font-medium text-slate-700 dark:text-slate-300">
                  {item.quality}
                </td>

                <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-600 dark:text-slate-400">
                  {formatBytes(item.fileSize)}
                </td>

                <td className="px-4 py-3 whitespace-nowrap">
                  <span
                    className={`inline-flex rounded-md px-2 py-0.5 text-xs font-semibold ${
                      isCompleted
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                    }`}
                  >
                    {item.status}
                  </span>
                </td>

                <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-500 dark:text-slate-400">
                  {formatDate(item.createdAt)}
                </td>

                <td className="px-4 py-3 whitespace-nowrap text-right">
                  <div className="inline-flex items-center justify-end gap-1.5">
                    {isCompleted && item.fileAvailable && (
                      <a
                        href={getMediaFileUrl(item.id)}
                        download
                        title="Save downloaded file"
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Save
                      </a>
                    )}

                    <button
                      type="button"
                      onClick={() => onRedownload(item)}
                      disabled={isRedownloadingId === item.id}
                      title="Re-download from YouTube"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${
                          isRedownloadingId === item.id ? 'animate-spin' : ''
                        }`}
                      />
                      Re-download
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteRequest(item)}
                      aria-label={`Delete ${item.title}`}
                      title="Delete history entry"
                      className="inline-flex items-center justify-center rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
