import PolicyIcon from '@mui/icons-material/Policy';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Container from '@mui/material/Container';
import Typography from '@mui/material/Typography';

export function FooterDisclaimer() {
  return (
    <Box
      component="footer"
      sx={{
        borderTop: 1,
        borderColor: 'divider',
        py: 2.5,
        bgcolor: 'background.paper',
      }}
    >
      <Container maxWidth="lg">
        <Alert
          severity="warning"
          variant="outlined"
          icon={<PolicyIcon fontSize="small" />}
          sx={{ borderRadius: 2.5, alignItems: 'center' }}
        >
          <Typography variant="caption" component="p" sx={{ lineHeight: 1.5 }}>
            <strong>Legal Notice:</strong> This application must only be used to download media that
            you own or have explicit permission to download. Do not bypass DRM, paywalls, or access
            controls, and always respect copyright laws and content creators&apos; rights.
          </Typography>
        </Alert>
      </Container>
    </Box>
  );
}
