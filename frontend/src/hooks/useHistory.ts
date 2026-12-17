import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { fetchHistory, type HistoryQueryParams } from '../api/historyApi';

export function useHistory(params: HistoryQueryParams) {
  return useQuery({
    queryKey: ['history', params.page, params.pageSize, params.format, params.search],
    queryFn: () => fetchHistory(params),
    placeholderData: keepPreviousData,
  });
}
