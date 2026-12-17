import { useState } from 'react';
import Stack from '@mui/material/Stack';
import { VideoPreviewSkeleton } from '../components/Common/Skeleton';
import { VideoPreviewCard } from '../components/Preview/VideoPreviewCard';
import { DownloadQueuePanel } from '../components/Queue/DownloadQueuePanel';
import { UrlInputCard } from '../components/UrlInput/UrlInputCard';
import { useInspectMedia } from '../hooks/useInspectMedia';
import { useStartDownload } from '../hooks/useStartDownload';
import { useUiStore } from '../store/uiStore';

export function HomePage() {
  const [urlInput, setUrlInput] = useState('');
  const [inspectedUrl, setInspectedUrl] = useState('');

  const selectedMode = useUiStore((state) => state.selectedMode);
  const selectedQuality = useUiStore((state) => state.selectedQuality);
  const embedMetadata = useUiStore((state) => state.embedMetadata);

  const inspectMutation = useInspectMedia();
  const downloadMutation = useStartDownload();

  const handleInspect = (normalizedUrl: string) => {
    setInspectedUrl(normalizedUrl);
    inspectMutation.mutate(normalizedUrl);
  };

  const handleStartDownload = () => {
    if (!inspectedUrl || !inspectMutation.data) return;

    downloadMutation.mutate({
      url: inspectedUrl,
      mode: selectedMode,
      quality: selectedQuality,
      embedMetadata: selectedMode === 'mp3' ? embedMetadata : false,
      title: inspectMutation.data.title,
      thumbnailUrl: inspectMutation.data.thumbnailUrl,
    });
  };

  return (
    <Stack spacing={3}>
      <UrlInputCard
        url={urlInput}
        onUrlChange={setUrlInput}
        onInspect={handleInspect}
        isLoading={inspectMutation.isPending}
        errorMessage={inspectMutation.isError ? inspectMutation.error.message : null}
      />

      {inspectMutation.isPending && <VideoPreviewSkeleton />}

      {!inspectMutation.isPending && inspectMutation.data && (
        <VideoPreviewCard
          url={inspectedUrl}
          metadata={inspectMutation.data}
          onDownload={handleStartDownload}
          isDownloading={downloadMutation.isPending}
        />
      )}

      <DownloadQueuePanel />
    </Stack>
  );
}
