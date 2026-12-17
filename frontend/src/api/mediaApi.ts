export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? '';

export interface InspectRequest {
  url: string;
}

export interface InspectResponse {
  title: string;
  thumbnailUrl: string;
  channel: string;
  durationSeconds: number;
  videoQualities: string[];
  audioBitrates: string[];
}

export interface DownloadRequest {
  url: string;
  mode: 'video' | 'mp3';
  quality: string;
  embedMetadata: boolean;
  title?: string;
  thumbnailUrl?: string;
}

export interface DownloadResponse {
  jobId: string;
}

export type DownloadStatus = 'Queued' | 'Downloading' | 'Converting' | 'Completed' | 'Failed';

export interface SignalRDownloadJob {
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

export class ApiError extends Error {
  status: number;
  title: string;

  constructor(message: string, status = 500, title = 'Request Failed') {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.title = title;
  }
}

export async function parseApiResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    let title = 'Error';

    try {
      const data = await response.json();
      if (data?.detail) {
        message = data.detail;
      } else if (data?.title) {
        message = data.title;
      }
      if (data?.title) {
        title = data.title;
      }
      if (data?.errors && typeof data.errors === 'object') {
        const firstKey = Object.keys(data.errors)[0];
        const firstError = firstKey ? data.errors[firstKey]?.[0] : undefined;
        if (firstError) {
          message = firstError;
        }
      }
    } catch {
      if (response.status === 404) {
        message = 'Requested resource was not found.';
      }
    }

    throw new ApiError(message, response.status, title);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...init?.headers,
      },
    });
    return await parseApiResponse<T>(response);
  } catch (err) {
    if (err instanceof ApiError) {
      throw err;
    }
    throw new ApiError(
      'Unable to reach the server. Please check that the backend API is running and try again.',
      0,
      'Network Error'
    );
  }
}

export function inspectMedia(payload: InspectRequest): Promise<InspectResponse> {
  return apiFetch<InspectResponse>('/api/media/inspect', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function startDownload(payload: DownloadRequest): Promise<DownloadResponse> {
  return apiFetch<DownloadResponse>('/api/media/download', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function getDownloadQueue(): Promise<SignalRDownloadJob[]> {
  return apiFetch<SignalRDownloadJob[]>('/api/media/queue');
}

export function removeQueueJob(jobId: string): Promise<void> {
  return apiFetch<void>(`/api/media/queue/${encodeURIComponent(jobId)}`, {
    method: 'DELETE',
  });
}

export function clearCompletedQueueJobs(): Promise<string[]> {
  return apiFetch<string[]>('/api/media/queue/clear-completed', {
    method: 'POST',
  });
}

export function getMediaFileUrl(jobId: string): string {
  return `${API_BASE_URL}/api/media/file/${encodeURIComponent(jobId)}`;
}
