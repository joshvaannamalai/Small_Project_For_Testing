import LinearProgress from '@mui/material/LinearProgress';
import type { DownloadStatus } from '../../api/mediaApi';

interface ProgressBarProps {
  progress: number;
  status: DownloadStatus;
}

export function ProgressBar({ progress, status }: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, progress));

  const color =
    status === 'Completed'
      ? 'success'
      : status === 'Failed'
        ? 'error'
        : status === 'Converting'
          ? 'warning'
          : 'primary';

  return (
    <LinearProgress
      variant="determinate"
      value={clamped}
      color={color}
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
      sx={{ height: 8, borderRadius: 4 }}
    />
  );
}
