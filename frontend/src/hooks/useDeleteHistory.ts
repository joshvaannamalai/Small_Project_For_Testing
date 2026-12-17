import { useMutation, useQueryClient } from '@tanstack/react-query';
import { deleteHistoryItem } from '../api/historyApi';
import { useUiStore } from '../store/uiStore';

export function useDeleteHistory() {
  const queryClient = useQueryClient();
  const addToast = useUiStore((state) => state.addToast);

  return useMutation<void, Error, { id: string; deleteFile: boolean }>({
    mutationFn: deleteHistoryItem,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['history'] });
      addToast({
        type: 'success',
        title: 'History Deleted',
        message: 'The download record was removed.',
      });
    },
    onError: (error) => {
      addToast({
        type: 'error',
        title: 'Delete Failed',
        message: error.message || 'Could not delete the history item.',
      });
    },
  });
}
