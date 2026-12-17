import { useEffect, useState } from 'react';
import {
  HubConnection,
  HubConnectionBuilder,
  HubConnectionState,
  LogLevel,
} from '@microsoft/signalr';
import { useQueryClient } from '@tanstack/react-query';
import { API_BASE_URL, type SignalRDownloadJob } from '../api/mediaApi';
import { useAppDispatch } from '../store/hooks';
import {
  clearCompleted,
  jobAdded,
  jobRemoved,
  progressUpdated,
  statusChanged,
} from '../store/queueStore';
import { useUiStore } from '../store/uiStore';

export type HubStatus = 'connecting' | 'connected' | 'reconnecting' | 'disconnected';

export function useDownloadHub() {
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const [connectionState, setConnectionState] = useState<HubStatus>('connecting');

  useEffect(() => {
    let disposed = false;

    const connection: HubConnection = new HubConnectionBuilder()
      .withUrl(`${API_BASE_URL}/hubs/download-progress`)
      .withAutomaticReconnect([0, 2000, 5000, 10000, 20000])
      .configureLogging(LogLevel.Warning)
      .build();

    const syncSnapshot = async () => {
      if (connection.state !== HubConnectionState.Connected) {
        return;
      }

      try {
        const snapshot = await connection.invoke<SignalRDownloadJob[]>('GetQueueSnapshot');
        if (!disposed && Array.isArray(snapshot)) {
          // Insert oldest first so unshift places newest at the top
          [...snapshot].reverse().forEach((job) => {
            dispatch(jobAdded(job));
          });
        }
      } catch {
        // Ignore snapshot sync errors on transient reconnects
      }
    };

    connection.on('jobAdded', (payload: SignalRDownloadJob) => {
      dispatch(jobAdded(payload));
    });

    connection.on('progressUpdated', (payload: SignalRDownloadJob) => {
      dispatch(progressUpdated(payload));
    });

    connection.on('statusChanged', (payload: SignalRDownloadJob) => {
      dispatch(statusChanged(payload));

      if (payload.status === 'Completed') {
        void queryClient.invalidateQueries({ queryKey: ['history'] });
        useUiStore.getState().addToast({
          type: 'success',
          title: 'Download Complete',
          message: `${payload.title} (${payload.quality}) is ready to save.`,
        });
      } else if (payload.status === 'Failed') {
        void queryClient.invalidateQueries({ queryKey: ['history'] });
        useUiStore.getState().addToast({
          type: 'error',
          title: 'Download Failed',
          message: payload.errorMessage || `Failed to download ${payload.title}.`,
        });
      }
    });

    connection.on('jobRemoved', (payload: { jobId: string } | string) => {
      const id = typeof payload === 'string' ? payload : payload.jobId;
      if (id) {
        dispatch(jobRemoved(id));
      }
    });

    connection.on('clearCompleted', () => {
      dispatch(clearCompleted());
    });

    connection.onreconnecting(() => {
      if (!disposed) {
        setConnectionState('reconnecting');
      }
    });

    connection.onreconnected(() => {
      if (!disposed) {
        setConnectionState('connected');
        void syncSnapshot();
      }
    });

    connection.onclose(() => {
      if (!disposed) {
        setConnectionState('disconnected');
      }
    });

    const startConnection = async () => {
      setConnectionState('connecting');
      try {
        await connection.start();
        if (!disposed) {
          setConnectionState('connected');
          await syncSnapshot();
        }
      } catch {
        if (!disposed) {
          setConnectionState('disconnected');
        }
      }
    };

    void startConnection();

    return () => {
      disposed = true;
      void connection.stop();
    };
  }, [dispatch, queryClient]);

  return { connectionState };
}
