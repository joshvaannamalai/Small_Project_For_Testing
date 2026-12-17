import SearchIcon from '@mui/icons-material/Search';
import InputAdornment from '@mui/material/InputAdornment';
import Stack from '@mui/material/Stack';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import TextField from '@mui/material/TextField';

export type HistoryFormatFilter = 'all' | 'video' | 'mp3';

interface HistoryFiltersProps {
  search: string;
  onSearchChange: (value: string) => void;
  format: HistoryFormatFilter;
  onFormatChange: (value: HistoryFormatFilter) => void;
}

export function HistoryFilters({
  search,
  onSearchChange,
  format,
  onFormatChange,
}: HistoryFiltersProps) {
  return (
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      spacing={2}
      justifyContent="space-between"
      alignItems={{ xs: 'stretch', sm: 'center' }}
    >
      <TextField
        id="history-search"
        label="Search history"
        type="search"
        size="small"
        value={search}
        onChange={(e) => onSearchChange(e.target.value)}
        placeholder="Search by title or YouTube URL..."
        sx={{ maxWidth: { sm: 380 }, width: '100%' }}
        InputProps={{
          startAdornment: (
            <InputAdornment position="start">
              <SearchIcon fontSize="small" color="action" />
            </InputAdornment>
          ),
        }}
      />

      <Tabs
        value={format}
        onChange={(_event, val: HistoryFormatFilter) => onFormatChange(val)}
        aria-label="Filter history by format"
        sx={{
          minHeight: 38,
          bgcolor: 'action.hover',
          borderRadius: 2.5,
          p: 0.5,
          '& .MuiTabs-indicator': { display: 'none' },
          '& .MuiTab-root': {
            minHeight: 30,
            py: 0.5,
            px: 1.75,
            textTransform: 'none',
            fontWeight: 600,
            fontSize: '0.75rem',
            borderRadius: 2,
          },
          '& .Mui-selected': {
            bgcolor: 'background.paper',
            boxShadow: 1,
          },
        }}
      >
        <Tab value="all" label="All" />
        <Tab value="video" label="Video (MP4)" />
        <Tab value="mp3" label="Audio (MP3)" />
      </Tabs>
    </Stack>
  );
}
