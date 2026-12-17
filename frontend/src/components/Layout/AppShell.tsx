import { useEffect, useMemo, type ReactNode } from 'react';
import Box from '@mui/material/Box';
import Container from '@mui/material/Container';
import CssBaseline from '@mui/material/CssBaseline';
import { createTheme, ThemeProvider } from '@mui/material/styles';
import { useDownloadHub } from '../../hooks/useDownloadHub';
import { useUiStore } from '../../store/uiStore';
import { ToastContainer } from '../Common/Toast';
import { FooterDisclaimer } from './FooterDisclaimer';
import { Header } from './Header';

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const themeMode = useUiStore((state) => state.theme);
  const { connectionState } = useDownloadHub();

  useEffect(() => {
    const root = document.documentElement;
    if (themeMode === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [themeMode]);

  const muiTheme = useMemo(
    () =>
      createTheme({
        palette: {
          mode: themeMode,
          primary: {
            main: '#e11d48',
            dark: '#be123c',
            light: '#fb7185',
          },
          background: {
            default: themeMode === 'dark' ? '#090d16' : '#f8fafc',
            paper: themeMode === 'dark' ? '#0f172a' : '#ffffff',
          },
        },
        shape: {
          borderRadius: 10,
        },
        typography: {
          fontFamily:
            'Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        },
      }),
    [themeMode]
  );

  return (
    <ThemeProvider theme={muiTheme}>
      <CssBaseline />
      <Box sx={{ display: 'flex', minHeight: '100vh', flexDirection: 'column' }}>
        <Header hubStatus={connectionState} />
        <Container
          component="main"
          maxWidth="lg"
          sx={{ flex: 1, py: { xs: 3, sm: 4 } }}
        >
          {children}
        </Container>
        <FooterDisclaimer />
        <ToastContainer />
      </Box>
    </ThemeProvider>
  );
}
