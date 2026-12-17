import AudiotrackIcon from '@mui/icons-material/Audiotrack';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import DownloadIcon from '@mui/icons-material/Download';
import MovieIcon from '@mui/icons-material/Movie';
import Box from '@mui/material/Box';
import MuiButton from '@mui/material/Button';
import Chip, { type ChipProps } from '@mui/material/Chip';
import IconButton from '@mui/material/IconButton';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { getMediaFileUrl, removeQueueJob } from '../../api/mediaApi';
import { useAppDispatch } from '../../store/hooks';
import { jobRemoved, type DownloadJob } from '../../store/queueStore';
import { ProgressBar } from './ProgressBar';

interface DownloadQueueItemProps {
  job: DownloadJob;
}

const statusChipColor: Record<DownloadJob['status'], ChipProps['color']> = {
  Queued: 'default',
  Downloading: 'info',
  Converting: 'warning',
  Completed: 'success',
  Failed: 'error',
};

export function DownloadQueueItem({ job }: DownloadQueueItemProps) {
  const dispatch = useAppDispatch();

  const handleRemove = async () => {
    dispatch(jobRemoved(job.jobId));
    try {
      await removeQueueJob(job.jobId);
    } catch {
      // Already removed locally
    }
  };

  return (
    <Paper
      variant="outlined"
      sx={{
        p: 2,
        borderRadius: 2.5,
        bgcolor: 'background.default',
      }}
    >
      <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1.5}>
        <Stack direction="row" spacing={1.5} alignItems="flex-start" sx={{ minWidth: 0, flex: 1 }}>
          <Box
            sx={{
              width: 34,
              height: 34,
              borderRadius: 2,
              bgcolor: 'background.paper',
              border: 1,
              borderColor: 'divider',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              mt: 0.25,
            }}
          >
            {job.format === 'mp3' ? (
              <AudiotrackIcon fontSize="small" color="action" />
            ) : (
              <MovieIcon fontSize="small" color="action" />
            )}
          </Box>

          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography variant="body2" fontWeight={700} noWrap>
              {job.title}
            </Typography>
            <Stack
              direction="row"
              spacing={1}
              alignItems="center"
              flexWrap="wrap"
              useFlexGap
              sx={{ mt: 0.75 }}
            >
              <Chip
                size="small"
                label={job.status}
                color={statusChipColor[job.status]}
                sx={{ height: 22, fontSize: '0.7rem', fontWeight: 700 }}
              />
              <Typography variant="caption" color="text.secondary" fontWeight={600} sx={{ textTransform: 'uppercase' }}>
                {job.format} · {job.quality}
              </Typography>
              {job.speed && (
                <Typography variant="caption" color="text.secondary">
                  {job.speed}
                </Typography>
              )}
              {job.eta && job.status === 'Downloading' && (
                <Typography variant="caption" color="text.secondary">
                  ETA {job.eta}
                </Typography>
              )}
            </Stack>
          </Box>
        </Stack>

        <Stack direction="row" spacing={1} alignItems="center" sx={{ flexShrink: 0 }}>
          {job.status === 'Completed' && (
            <MuiButton
              component="a"
              href={getMediaFileUrl(job.jobId)}
              download
              size="small"
              variant="contained"
              color="success"
              startIcon={<DownloadIcon fontSize="small" />}
              sx={{ textTransform: 'none', fontWeight: 600, borderRadius: 2 }}
            >
              Save File
            </MuiButton>
          )}

          {(job.status === 'Completed' || job.status === 'Failed') && (
            <IconButton
              size="small"
              onClick={() => void handleRemove()}
              aria-label={`Remove ${job.title} from queue`}
            >
              <DeleteOutlineIcon fontSize="small" />
            </IconButton>
          )}
        </Stack>
      </Stack>

      <Box sx={{ mt: 1.75 }}>
        <ProgressBar progress={job.progress} status={job.status} />
        <Stack direction="row" justifyContent="space-between" sx={{ mt: 0.75 }}>
          <Typography
            variant="caption"
            color={job.errorMessage ? 'error.main' : 'text.secondary'}
          >
            {job.errorMessage ? job.errorMessage : `${job.progress.toFixed(1)}%`}
          </Typography>
          {job.status === 'Converting' && (
            <Typography variant="caption" color="text.secondary">
              Processing with FFmpeg...
            </Typography>
          )}
        </Stack>
      </Box>
    </Paper>
  );
}
