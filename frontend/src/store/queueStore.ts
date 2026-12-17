import { configureStore, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { DownloadStatus, SignalRDownloadJob } from '../api/mediaApi';

export interface DownloadJob {
  jobId: string;
  title: string;
  thumbnailUrl?: string;
  status: DownloadStatus;
  progress: number;
  speed: string;
  eta: string;
  format: 'video' | 'mp3';
  quality: string;
  errorMessage?: string | null;
  fileSize?: number;
}

interface QueueState {
  jobs: Record<string, DownloadJob>;
  jobOrder: string[];
}

const initialState: QueueState = {
  jobs: {},
  jobOrder: [],
};

const queueSlice = createSlice({
  name: 'queue',
  initialState,
  reducers: {
    jobAdded(state, action: PayloadAction<SignalRDownloadJob>) {
      const job = action.payload;
      state.jobs[job.jobId] = job;
      if (!state.jobOrder.includes(job.jobId)) {
        state.jobOrder.unshift(job.jobId);
      }
    },

    progressUpdated(state, action: PayloadAction<SignalRDownloadJob>) {
      const payload = action.payload;
      const existing = state.jobs[payload.jobId];
      if (!existing) {
        state.jobs[payload.jobId] = payload;
        state.jobOrder.unshift(payload.jobId);
        return;
      }

      existing.progress = payload.progress;
      existing.speed = payload.speed;
      existing.eta = payload.eta;
      if (payload.title && existing.title === 'Untitled Video') {
        existing.title = payload.title;
      }
      if (payload.thumbnailUrl && !existing.thumbnailUrl) {
        existing.thumbnailUrl = payload.thumbnailUrl;
      }
    },

    statusChanged(state, action: PayloadAction<SignalRDownloadJob>) {
      const payload = action.payload;
      const existing = state.jobs[payload.jobId];
      if (!existing) {
        state.jobs[payload.jobId] = payload;
        state.jobOrder.unshift(payload.jobId);
        return;
      }

      existing.status = payload.status;
      existing.progress = payload.progress;
      existing.speed = payload.speed;
      existing.eta = payload.eta;
      existing.errorMessage = payload.errorMessage;
      existing.fileSize = payload.fileSize;
      if (payload.title) {
        existing.title = payload.title;
      }
      if (payload.thumbnailUrl) {
        existing.thumbnailUrl = payload.thumbnailUrl;
      }
    },

    jobRemoved(state, action: PayloadAction<string>) {
      const jobId = action.payload;
      delete state.jobs[jobId];
      state.jobOrder = state.jobOrder.filter((id) => id !== jobId);
    },

    clearCompleted(state) {
      state.jobOrder = state.jobOrder.filter((id) => {
        const job = state.jobs[id];
        if (!job || job.status === 'Completed' || job.status === 'Failed') {
          delete state.jobs[id];
          return false;
        }
        return true;
      });
    },

    resetQueue(state) {
      state.jobs = {};
      state.jobOrder = [];
    },
  },
});

export const {
  jobAdded,
  progressUpdated,
  statusChanged,
  jobRemoved,
  clearCompleted,
  resetQueue,
} = queueSlice.actions;

export const queueStore = configureStore({
  reducer: {
    queue: queueSlice.reducer,
  },
});

export type RootState = ReturnType<typeof queueStore.getState>;
export type AppDispatch = typeof queueStore.dispatch;
