import { useState, type FormEvent } from 'react';
import ClearIcon from '@mui/icons-material/Clear';
import LinkIcon from '@mui/icons-material/Link';
import SearchIcon from '@mui/icons-material/Search';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { Button } from '../Common/Button';

interface UrlInputCardProps {
  url: string;
  onUrlChange: (value: string) => void;
  onInspect: (url: string) => void;
  isLoading: boolean;
  errorMessage?: string | null;
}

const YOUTUBE_HOST_HINT = /^(https?:\/\/)?(www\.|m\.)?(youtube\.com|youtu\.be)\/.+/i;

export function UrlInputCard({
  url,
  onUrlChange,
  onInspect,
  isLoading,
  errorMessage,
}: UrlInputCardProps) {
  const [clientError, setClientError] = useState<string | null>(null);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = url.trim();
    if (!trimmed) {
      setClientError('Please paste a YouTube video URL.');
      return;
    }

    if (!YOUTUBE_HOST_HINT.test(trimmed)) {
      setClientError(
        'Please enter a valid YouTube URL (youtube.com, m.youtube.com, or youtu.be).'
      );
      return;
    }

    setClientError(null);
    onInspect(trimmed);
  };

  const displayError = clientError || errorMessage;

  return (
    <Card variant="outlined" sx={{ borderRadius: 3 }}>
      <CardContent sx={{ p: { xs: 2.5, sm: 3 } }}>
        <Typography variant="h6" fontWeight={700}>
          Inspect &amp; Download Media
        </Typography>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5, mb: 2 }}>
          Paste a YouTube video or Shorts link to fetch available MP4 resolutions and MP3 audio bitrates.
        </Typography>

        <Box component="form" onSubmit={handleSubmit}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems="stretch">
            <TextField
              id="youtube-url-input"
              label="YouTube URL"
              type="url"
              fullWidth
              size="small"
              value={url}
              onChange={(e) => {
                onUrlChange(e.target.value);
                if (clientError) setClientError(null);
              }}
              placeholder="https://www.youtube.com/watch?v=..."
              autoComplete="off"
              error={Boolean(displayError)}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <LinkIcon fontSize="small" color="action" />
                  </InputAdornment>
                ),
                endAdornment: url ? (
                  <InputAdornment position="end">
                    <IconButton
                      aria-label="Clear URL"
                      size="small"
                      edge="end"
                      onClick={() => {
                        onUrlChange('');
                        setClientError(null);
                      }}
                    >
                      <ClearIcon fontSize="small" />
                    </IconButton>
                  </InputAdornment>
                ) : undefined,
              }}
            />

            <Button
              type="submit"
              size="lg"
              isLoading={isLoading}
              leftIcon={<SearchIcon fontSize="small" />}
              sx={{ flexShrink: 0, px: 3 }}
            >
              {isLoading ? 'Fetching...' : 'Fetch Info'}
            </Button>
          </Stack>
        </Box>

        {displayError && (
          <Alert severity="error" sx={{ mt: 2, borderRadius: 2 }}>
            {displayError}
          </Alert>
        )}
      </CardContent>
    </Card>
  );
}
