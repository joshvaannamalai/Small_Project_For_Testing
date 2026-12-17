import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Snackbar from '@mui/material/Snackbar';
import Stack from '@mui/material/Stack';
import { useUiStore } from '../../store/uiStore';

export function ToastContainer() {
  const toasts = useUiStore((state) => state.toasts);
  const removeToast = useUiStore((state) => state.removeToast);

  if (toasts.length === 0) {
    return null;
  }

  return (
    <Snackbar
      open={toasts.length > 0}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
    >
      <Stack spacing={1.25} sx={{ maxWidth: 380, width: '100%' }}>
        {toasts.map((toast) => (
          <Alert
            key={toast.id}
            severity={toast.type}
            variant="filled"
            onClose={() => removeToast(toast.id)}
            sx={{ borderRadius: 2.5, boxShadow: 4 }}
          >
            <AlertTitle sx={{ fontWeight: 700, fontSize: '0.875rem' }}>
              {toast.title}
            </AlertTitle>
            {toast.message}
          </Alert>
        ))}
      </Stack>
    </Snackbar>
  );
}
