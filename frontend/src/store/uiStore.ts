import { create } from 'zustand';

export type DownloadMode = 'video' | 'mp3';
export type ThemeMode = 'light' | 'dark';

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  message: string;
}

interface UiState {
  selectedMode: DownloadMode;
  selectedQuality: string;
  embedMetadata: boolean;
  theme: ThemeMode;
  toasts: ToastItem[];
  isQueuePanelOpen: boolean;
  isHistoryDrawerOpen: boolean;

  setSelectedMode: (mode: DownloadMode) => void;
  setSelectedQuality: (quality: string) => void;
  setEmbedMetadata: (embed: boolean) => void;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  addToast: (toast: Omit<ToastItem, 'id'>) => void;
  removeToast: (id: string) => void;
  setQueuePanelOpen: (isOpen: boolean) => void;
  setHistoryDrawerOpen: (isOpen: boolean) => void;
}

function getInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') {
    return 'dark';
  }

  const stored = window.localStorage.getItem('yt-downloader-theme');
  if (stored === 'light' || stored === 'dark') {
    return stored;
  }

  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export const useUiStore = create<UiState>((set) => ({
  selectedMode: 'video',
  selectedQuality: '720p',
  embedMetadata: true,
  theme: getInitialTheme(),
  toasts: [],
  isQueuePanelOpen: true,
  isHistoryDrawerOpen: false,

  setSelectedMode: (selectedMode) =>
    set({
      selectedMode,
      selectedQuality: selectedMode === 'mp3' ? '192k' : '720p',
    }),

  setSelectedQuality: (selectedQuality) => set({ selectedQuality }),

  setEmbedMetadata: (embedMetadata) => set({ embedMetadata }),

  setTheme: (theme) => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('yt-downloader-theme', theme);
    }
    set({ theme });
  },

  toggleTheme: () =>
    set((state) => {
      const nextTheme: ThemeMode = state.theme === 'dark' ? 'light' : 'dark';
      if (typeof window !== 'undefined') {
        window.localStorage.setItem('yt-downloader-theme', nextTheme);
      }
      return { theme: nextTheme };
    }),

  addToast: (toast) =>
    set((state) => ({
      toasts: [
        ...state.toasts.slice(-4),
        {
          ...toast,
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        },
      ],
    })),

  removeToast: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    })),

  setQueuePanelOpen: (isQueuePanelOpen) => set({ isQueuePanelOpen }),

  setHistoryDrawerOpen: (isHistoryDrawerOpen) => set({ isHistoryDrawerOpen }),
}));
