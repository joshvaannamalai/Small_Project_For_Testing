import Pagination from '@mui/material/Pagination';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

interface HistoryPaginationProps {
  page: number;
  totalPages: number;
  totalCount: number;
  onPageChange: (page: number) => void;
}

export function HistoryPagination({
  page,
  totalPages,
  totalCount,
  onPageChange,
}: HistoryPaginationProps) {
  if (totalCount === 0) {
    return null;
  }

  return (
    <Paper variant="outlined" sx={{ px: 2.5, py: 1.5, borderRadius: 3 }}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1.5}
        alignItems="center"
        justifyContent="space-between"
      >
        <Typography variant="caption" color="text.secondary">
          Page <strong>{page}</strong> of <strong>{Math.max(1, totalPages)}</strong> ({totalCount}{' '}
          {totalCount === 1 ? 'item' : 'items'})
        </Typography>

        <Pagination
          count={Math.max(1, totalPages)}
          page={page}
          onChange={(_event, nextPage) => onPageChange(nextPage)}
          color="primary"
          size="small"
          shape="rounded"
        />
      </Stack>
    </Paper>
  );
}
