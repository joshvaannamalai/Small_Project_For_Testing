import AudiotrackIcon from '@mui/icons-material/Audiotrack';
import MovieIcon from '@mui/icons-material/Movie';
import Box from '@mui/material/Box';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import type { DownloadMode } from '../../store/uiStore';

interface FormatSelectorProps {
  selectedMode: DownloadMode;
  onChange: (mode: DownloadMode) => void;
}

export function FormatSelector({ selectedMode, onChange }: FormatSelectorProps) {
  return (
    <Box>
      <Typography variant="caption" fontWeight={600} color="text.secondary" sx={{ display: 'block', mb: 0.75 }}>
        Format
      </Typography>
      <ToggleButtonGroup
        exclusive
        size="small"
        color="primary"
        value={selectedMode}
        aria-label="Download format"
        onChange={(_event, nextMode: DownloadMode | null) => {
          if (nextMode) onChange(nextMode);
        }}
      >
        <ToggleButton value="video" sx={{ textTransform: 'none', fontWeight: 600, gap: 0.75, px: 2 }}>
          <MovieIcon fontSize="small" />
          Video (MP4)
        </ToggleButton>
        <ToggleButton value="mp3" sx={{ textTransform: 'none', fontWeight: 600, gap: 0.75, px: 2 }}>
          <AudiotrackIcon fontSize="small" />
          Audio (MP3)
        </ToggleButton>
      </ToggleButtonGroup>
    </Box>
  );
}
