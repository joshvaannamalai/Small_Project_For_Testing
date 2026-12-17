import { apiFetch } from './mediaApi';

export interface HistoryItem {
  id: string;
  url: string;
  title: string;
  thumbnailUrl: string;
  format: 'video' | 'mp3' | string;
  quality: string;
  fileSize: number;
  status: string;
  createdAt: string;
  fileAvailable: boolean;
}

export interface PagedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

export interface HistoryQueryParams {
  page: number;
  pageSize: number;
  format: 'all' | 'video' | 'mp3';
  search: string;
}

export function fetchHistory(params: HistoryQueryParams): Promise<PagedResult<HistoryItem>> {
  const searchParams = new URLSearchParams({
    page: String(params.page),
    pageSize: String(params.pageSize),
    format: params.format,
    search: params.search,
  });

  return apiFetch<PagedResult<HistoryItem>>(`/api/history?${searchParams.toString()}`);
}

export function deleteHistoryItem(params: { id: string; deleteFile: boolean }): Promise<void> {
  return apiFetch<void>(
    `/api/history/${encodeURIComponent(params.id)}?deleteFile=${params.deleteFile}`,
    { method: 'DELETE' }
  );
}
