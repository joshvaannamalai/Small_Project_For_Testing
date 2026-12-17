import { useEffect } from 'react';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import DownloadIcon from '@mui/icons-material/Download';
import LiveTvIcon from '@mui/icons-material/LiveTv';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Checkbox from '@mui/material/Checkbox';
import Chip from '@mui/material/Chip';
import FormControlLabel from '@mui/material/FormControlLabel';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import type { InspectResponse } from '../../api/mediaApi';
import { useUiStore } from '../../store/uiStore';
import { Button } from '../Common/Button';
import { FormatSelector } from './FormatSelector';
import { QualitySelector } from './QualitySelector';

interface VideoPreviewCardProps {
  url: string;
  metadata: InspectResponse;
  onDownload: () => void;
  isDownloading: boolean;
}

export function formatDuration(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) {
    return '0:00';
  }

  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = Math.floor(totalSeconds % 60);

  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function VideoPreviewCard({
  metadata,
  onDownload,
  isDownloading,
}: VideoPreviewCardProps) {
  const selectedMode = useUiStore((state) => state.selectedMode);
  const selectedQuality = useUiStore((state) => state.selectedQuality);
  const embedMetadata = useUiStore((state) => state.embedMetadata);
  const setSelectedMode = useUiStore((state) => state.setSelectedMode);
  const setSelectedQuality = useUiStore((state) => state.setSelectedQuality);
  const setEmbedMetadata = useUiStore((state) => state.setEmbedMetadata);

  const qualityOptions =
    selectedMode === 'video' ? metadata.videoQualities : metadata.audioBitrates;

  useEffect(() => {
    if (qualityOptions.length > 0 && !qualityOptions.includes(selectedQuality)) {
      const preferred =
        selectedMode === 'video'
          ? qualityOptions.includes('720p')
            ? '720p'
            : qualityOptions[0]
          : qualityOptions.includes('192k')
            ? '192k'
            : qualityOptions[0];
      setSelectedQuality(preferred);
    }
  }, [qualityOptions, selectedMode, selectedQuality, setSelectedQuality]);

  return (
    <Card
      variant="outlined"
      aria-label="Video preview and download options"
      sx={{ borderRadius: 3 }}
    >
      <CardContent sx={{ p: { xs: 2.5, sm: 3 } }}>
        <Box
          sx={{
            display: 'grid',
            gap: 3,
            gridTemplateColumns: { xs: '1fr', md: '280px 1fr' },
          }}
        >
          <Box
            sx={{
              position: 'relative',
              overflow: 'hidden',
              borderRadius: 2.5,
              bgcolor: 'action.hover',
              aspectRatio: '16 / 9',
            }}
          >
            {metadata.thumbnailUrl ? (
              <Box
                component="img"
                src={metadata.thumbnailUrl}
                alt={metadata.title}
                sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              />
            ) : (
              <Box
                sx={{
                  height: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'text.secondary',
                }}
              >
                <Typography variant="caption">No thumbnail</Typography>
              </Box>
            )}

            <Chip
              size="small"
              icon={<AccessTimeIcon sx={{ fontSize: '14px !important', color: '#fff !important' }} />}
              label={formatDuration(metadata.durationSeconds)}
              sx={{
                position: 'absolute',
                bottom: 8,
                right: 8,
                bgcolor: 'rgba(2, 6, 23, 0.85)',
                color: '#fff',
                fontWeight: 600,
                fontSize: '0.7rem',
              }}
            />
          </Box>

          <Stack justifyContent="space-between" spacing={2}>
            <Box>
              <Typography variant="subtitle1" fontWeight={700} lineHeight={1.35}>
                {metadata.title}
              </Typography>
              <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mt: 0.75 }}>
                <LiveTvIcon fontSize="small" color="action" />
                <Typography variant="caption" color="text.secondary" fontWeight={500}>
                  {metadata.channel}
                </Typography>
              </Stack>
            </Box>

            <Stack spacing={2}>
              <FormatSelector selectedMode={selectedMode} onChange={setSelectedMode} />

              <QualitySelector
                label={selectedMode === 'video' ? 'Video Resolution' : 'Audio Bitrate'}
                options={qualityOptions}
                selectedQuality={selectedQuality}
                onChange={setSelectedQuality}
              />

              {selectedMode === 'mp3' && (
                <FormControlLabel
                  control={
                    <Checkbox
                      size="small"
                      checked={embedMetadata}
                      onChange={(e) => setEmbedMetadata(e.target.checked)}
                    />
                  }
                  label={
                    <Typography variant="caption" fontWeight={500}>
                      Embed ID3 metadata &amp; cover thumbnail in MP3
                    </Typography>
                  }
                  sx={{ m: 0 }}
                />
              )}

              <Box>
                <Button
                  onClick={onDownload}
                  isLoading={isDownloading}
                  size="lg"
                  leftIcon={<DownloadIcon fontSize="small" />}
                >
                  {selectedMode === 'video'
                    ? `Download MP4 (${selectedQuality})`
                    : `Download MP3 (${selectedQuality})`}
                </Button>
              </Box>
            </Stack>
          </Stack>
        </Box>
      </CardContent>
    </Card>
  );
}
