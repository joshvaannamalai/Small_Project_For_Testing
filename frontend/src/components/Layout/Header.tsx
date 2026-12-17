import { Link as RouterLink, useLocation } from 'react-router-dom';
import DarkModeIcon from '@mui/icons-material/DarkMode';
import DownloadIcon from '@mui/icons-material/Download';
import HistoryIcon from '@mui/icons-material/History';
import LightModeIcon from '@mui/icons-material/LightMode';
import SmartDisplayIcon from '@mui/icons-material/SmartDisplay';
import AppBar from '@mui/material/AppBar';
import Badge from '@mui/material/Badge';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Container from '@mui/material/Container';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Toolbar from '@mui/material/Toolbar';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import type { HubStatus } from '../../hooks/useDownloadHub';
import { useAppSelector } from '../../store/hooks';
import { useUiStore } from '../../store/uiStore';

interface HeaderProps {
  hubStatus: HubStatus;
}

export function Header({ hubStatus }: HeaderProps) {
  const location = useLocation();
  const theme = useUiStore((state) => state.theme);
  const toggleTheme = useUiStore((state) => state.toggleTheme);
  const jobCount = useAppSelector((state) => state.queue.jobOrder.length);

  const isHistory = location.pathname.startsWith('/history');

  const statusMeta =
    hubStatus === 'connected'
      ? { color: '#10b981', label: 'Live updates connected' }
      : hubStatus === 'reconnecting' || hubStatus === 'connecting'
        ? { color: '#f59e0b', label: 'Connecting live updates' }
        : { color: '#94a3b8', label: 'Live updates offline' };

  return (
    <AppBar
      position="sticky"
      color="default"
      elevation={0}
      sx={{
        borderBottom: 1,
        borderColor: 'divider',
        backdropFilter: 'blur(12px)',
        bgcolor: (t) =>
          t.palette.mode === 'dark' ? 'rgba(9, 13, 22, 0.88)' : 'rgba(255, 255, 255, 0.9)',
      }}
    >
      <Container maxWidth="lg">
        <Toolbar disableGutters sx={{ justifyContent: 'space-between', minHeight: 64 }}>
          <Box
            component={RouterLink}
            to="/"
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1.5,
              textDecoration: 'none',
              color: 'inherit',
            }}
          >
            <Box
              sx={{
                width: 38,
                height: 38,
                borderRadius: 2.5,
                bgcolor: 'primary.main',
                color: 'primary.contrastText',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: 2,
              }}
            >
              <SmartDisplayIcon fontSize="small" />
            </Box>
            <Box>
              <Typography variant="subtitle1" fontWeight={700} lineHeight={1.2}>
                YouTube Downloader
              </Typography>
              <Stack
                direction="row"
                alignItems="center"
                spacing={0.75}
                sx={{ display: { xs: 'none', sm: 'flex' }, mt: 0.25 }}
              >
                <Box
                  sx={{
                    width: 7,
                    height: 7,
                    borderRadius: '50%',
                    bgcolor: statusMeta.color,
                  }}
                />
                <Typography variant="caption" color="text.secondary" fontSize="0.7rem">
                  {statusMeta.label}
                </Typography>
              </Stack>
            </Box>
          </Box>

          <Stack component="nav" aria-label="Primary navigation" direction="row" spacing={1} alignItems="center">
            <Button
              component={RouterLink}
              to="/"
              variant="text"
              color={!isHistory ? 'primary' : 'inherit'}
              startIcon={
                <Badge badgeContent={jobCount} color="primary" max={99}>
                  <DownloadIcon fontSize="small" />
                </Badge>
              }
              sx={{
                textTransform: 'none',
                fontWeight: 600,
                borderRadius: 2.5,
                bgcolor: !isHistory
                  ? (t) => (t.palette.mode === 'dark' ? 'rgba(225, 29, 72, 0.16)' : 'rgba(225, 29, 72, 0.08)')
                  : 'transparent',
              }}
            >
              Downloader
            </Button>

            <Button
              component={RouterLink}
              to="/history"
              color={isHistory ? 'primary' : 'inherit'}
              startIcon={<HistoryIcon fontSize="small" />}
              sx={{
                textTransform: 'none',
                fontWeight: 600,
                borderRadius: 2.5,
                bgcolor: isHistory
                  ? (t) => (t.palette.mode === 'dark' ? 'rgba(225, 29, 72, 0.16)' : 'rgba(225, 29, 72, 0.08)')
                  : 'transparent',
              }}
            >
              History
            </Button>

            <Tooltip title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}>
              <IconButton
                onClick={toggleTheme}
                aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                sx={{
                  border: 1,
                  borderColor: 'divider',
                  borderRadius: 2.5,
                  ml: 0.5,
                }}
              >
                {theme === 'dark' ? <LightModeIcon fontSize="small" /> : <DarkModeIcon fontSize="small" />}
              </IconButton>
            </Tooltip>
          </Stack>
        </Toolbar>
      </Container>
    </AppBar>
  );
}
