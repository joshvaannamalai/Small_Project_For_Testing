import ClearAllIcon from '@mui/icons-material/ClearAll';
import PlaylistAddCheckIcon from '@mui/icons-material/PlaylistAddCheck';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { clearCompletedQueueJobs } from '../../api/mediaApi';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { clearCompleted } from '../../store/queueStore';
import { Button } from '../Common/Button';
import { EmptyState } from '../Common/EmptyState';
import { DownloadQueueItem } from './DownloadQueueItem';

export function DownloadQueuePanel() {
  const dispatch = useAppDispatch();
  const jobOrder = useAppSelector((state) => state.queue.jobOrder);
  const jobs = useAppSelector((state) => state.queue.jobs);

  const orderedJobs = jobOrder.map((id) => jobs[id]).filter(Boolean);
  const hasCompletedOrFailed = orderedJobs.some(
    (job) => job.status === 'Completed' || job.status === 'Failed'
  );

  const handleClearCompleted = async () => {
    dispatch(clearCompleted());
    try {
      await clearCompletedQueueJobs();
    } catch {
      // Already cleared locally
    }
  };

  return (
    <Card variant="outlined" aria-label="Live download queue" sx={{ borderRadius: 3 }}>
      <CardContent sx={{ p: { xs: 2.5, sm: 3 } }}>
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="center"
          spacing={2}
          sx={{ mb: 2.5 }}
        >
          <Box>
            <Typography variant="subtitle1" fontWeight={700}>
              Download Queue
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Real-time download progress and completed files ready to save.
            </Typography>
          </Box>

          {hasCompletedOrFailed && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void handleClearCompleted()}
              leftIcon={<ClearAllIcon fontSize="small" />}
            >
              Clear Finished
            </Button>
          )}
        </Stack>

        {orderedJobs.length === 0 ? (
          <EmptyState
            icon={<PlaylistAddCheckIcon />}
            title="No active downloads"
            description="Fetch a YouTube video above and start a download to track live progress here."
          />
        ) : (
          <Stack spacing={1.5}>
            {orderedJobs.map((job) => (
              <DownloadQueueItem key={job.jobId} job={job} />
            ))}
          </Stack>
        )}
      </CardContent>
    </Card>
  );
}
