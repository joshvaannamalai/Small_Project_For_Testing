import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, History } from 'lucide-react';
import type { HistoryItem } from '../api/historyApi';
import { Button } from '../components/Common/Button';
import { EmptyState } from '../components/Common/EmptyState';
import { Modal } from '../components/Common/Modal';
import { Skeleton } from '../components/Common/Skeleton';
import { HistoryFilters, type HistoryFormatFilter } from '../components/History/HistoryFilters';
import { HistoryPagination } from '../components/History/HistoryPagination';
import { HistoryTable } from '../components/History/HistoryTable';
import { useDeleteHistory } from '../hooks/useDeleteHistory';
import { useHistory } from '../hooks/useHistory';
import { useStartDownload } from '../hooks/useStartDownload';

export function HistoryPage() {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [format, setFormat] = useState<HistoryFormatFilter>('all');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [itemToDelete, setItemToDelete] = useState<HistoryItem | null>(null);
  const [deleteLocalFile, setDeleteLocalFile] = useState(true);
  const [redownloadingId, setRedownloadingId] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const historyQuery = useHistory({
    page,
    pageSize: 10,
    format,
    search: debouncedSearch,
  });

  const deleteMutation = useDeleteHistory();
  const startDownloadMutation = useStartDownload();

  const handleFormatChange = (nextFormat: HistoryFormatFilter) => {
    setFormat(nextFormat);
    setPage(1);
  };

  const handleRedownload = (item: HistoryItem) => {
    setRedownloadingId(item.id);
    startDownloadMutation.mutate(
      {
        url: item.url,
        mode: item.format === 'mp3' ? 'mp3' : 'video',
        quality: item.quality,
        embedMetadata: item.format === 'mp3',
        title: item.title,
        thumbnailUrl: item.thumbnailUrl,
      },
      {
        onSettled: () => setRedownloadingId(null),
        onSuccess: () => navigate('/'),
      }
    );
  };

  const handleConfirmDelete = () => {
    if (!itemToDelete) return;
    deleteMutation.mutate(
      { id: itemToDelete.id, deleteFile: deleteLocalFile },
      {
        onSuccess: () => {
          setItemToDelete(null);
          setDeleteLocalFile(true);
        },
      }
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
          Download History
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Browse past downloads, filter by format, re-download media, or clean up stored files.
        </p>
      </div>

      <HistoryFilters
        search={searchInput}
        onSearchChange={setSearchInput}
        format={format}
        onFormatChange={handleFormatChange}
      />

      {historyQuery.isLoading ? (
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      ) : historyQuery.isError ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-5 w-5 shrink-0" />
            <span>{historyQuery.error.message}</span>
          </div>
          <Button variant="secondary" size="sm" onClick={() => void historyQuery.refetch()}>
            Retry
          </Button>
        </div>
      ) : !historyQuery.data || historyQuery.data.items.length === 0 ? (
        <EmptyState
          icon={<History className="h-5 w-5" />}
          title="No download history found"
          description={
            debouncedSearch || format !== 'all'
              ? 'No items matched your search or format filter. Try adjusting your filters.'
              : 'Your completed and failed downloads will appear here automatically.'
          }
          action={
            debouncedSearch || format !== 'all' ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setSearchInput('');
                  setDebouncedSearch('');
                  setFormat('all');
                  setPage(1);
                }}
              >
                Reset Filters
              </Button>
            ) : (
              <Button size="sm" onClick={() => navigate('/')}>
                Start a Download
              </Button>
            )
          }
        />
      ) : (
        <>
          <HistoryTable
            items={historyQuery.data.items}
            onRedownload={handleRedownload}
            onDeleteRequest={(item) => setItemToDelete(item)}
            isRedownloadingId={redownloadingId}
          />
          <HistoryPagination
            page={historyQuery.data.page}
            totalPages={historyQuery.data.totalPages}
            totalCount={historyQuery.data.totalCount}
            onPageChange={setPage}
          />
        </>
      )}

      <Modal
        isOpen={Boolean(itemToDelete)}
        title="Delete History Entry"
        onClose={() => setItemToDelete(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setItemToDelete(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              isLoading={deleteMutation.isPending}
              onClick={handleConfirmDelete}
            >
              Delete
            </Button>
          </>
        }
      >
        <p>
          Are you sure you want to remove{' '}
          <strong className="text-slate-900 dark:text-white">{itemToDelete?.title}</strong> from
          your download history?
        </p>
        <label className="mt-4 flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={deleteLocalFile}
            onChange={(e) => setDeleteLocalFile(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
          />
          Also delete the downloaded file from server storage
        </label>
      </Modal>
    </div>
  );
}
