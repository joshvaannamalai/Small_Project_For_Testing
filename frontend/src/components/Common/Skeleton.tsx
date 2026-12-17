import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import MuiSkeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';

interface SkeletonProps {
  className?: string;
  height?: number;
}

export function Skeleton({ className, height = 36 }: SkeletonProps) {
  return (
    <MuiSkeleton
      variant="rounded"
      height={height}
      className={className}
      sx={{ borderRadius: 2 }}
    />
  );
}

export function VideoPreviewSkeleton() {
  return (
    <Card variant="outlined" sx={{ borderRadius: 3 }}>
      <CardContent sx={{ p: 3 }}>
        <Box
          sx={{
            display: 'grid',
            gap: 3,
            gridTemplateColumns: { xs: '1fr', md: '280px 1fr' },
          }}
        >
          <MuiSkeleton variant="rounded" height={160} sx={{ borderRadius: 2.5 }} />
          <Stack justifyContent="space-between" spacing={2}>
            <Box>
              <MuiSkeleton variant="text" width="80%" height={32} />
              <MuiSkeleton variant="text" width="35%" height={22} />
            </Box>
            <Stack spacing={1.5}>
              <MuiSkeleton variant="rounded" width={240} height={38} sx={{ borderRadius: 2 }} />
              <Stack direction="row" spacing={1}>
                <MuiSkeleton variant="rounded" width={72} height={34} sx={{ borderRadius: 2 }} />
                <MuiSkeleton variant="rounded" width={72} height={34} sx={{ borderRadius: 2 }} />
                <MuiSkeleton variant="rounded" width={72} height={34} sx={{ borderRadius: 2 }} />
              </Stack>
            </Stack>
          </Stack>
        </Box>
      </CardContent>
    </Card>
  );
}
