import { useMutation } from '@tanstack/react-query';
import {
  startDownload,
  type DownloadRequest,
  type DownloadResponse,
} from '../api/mediaApi';
import { useUiStore } from '../store/uiStore';

export function useStartDownload() {
  const addToast = useUiStore((state) => state.addToast);
  const setQueuePanelOpen = useUiStore((state) => state.setQueuePanelOpen);

  return useMutation<DownloadResponse, Error, DownloadRequest>({
    mutationFn: (payload: DownloadRequest) => startDownload(payload),
    onSuccess: (_data, variables) => {
      setQueuePanelOpen(true);
      addToast({
        type: 'info',
        title: 'Download Queued',
        message: `${variables.mode.toUpperCase()} (${variables.quality}) added to the queue.`,
      });
    },
    onError: (error) => {
      addToast({
        type: 'error',
        title: 'Failed to Queue Download',
        message: error.message || 'Unable to start download.',
      });
    },
  });
}
