import Box from '@mui/material/Box';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';

interface QualitySelectorProps {
  options: string[];
  selectedQuality: string;
  onChange: (quality: string) => void;
  label: string;
}

export function QualitySelector({
  options,
  selectedQuality,
  onChange,
  label,
}: QualitySelectorProps) {
  return (
    <Box>
      <Typography variant="caption" fontWeight={600} color="text.secondary" sx={{ display: 'block', mb: 0.75 }}>
        {label}
      </Typography>
      <ToggleButtonGroup
        exclusive
        size="small"
        color="primary"
        value={selectedQuality}
        aria-label={label}
        onChange={(_event, value: string | null) => {
          if (value) onChange(value);
        }}
        sx={{ flexWrap: 'wrap', gap: 0.75 }}
      >
        {options.map((option) => (
          <ToggleButton
            key={option}
            value={option}
            sx={{
              textTransform: 'none',
              fontWeight: 600,
              px: 1.75,
              borderRadius: '10px !important',
              borderLeft: '1px solid',
              borderColor: 'divider',
            }}
          >
            {option}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
    </Box>
  );
}
