import type { ReactNode } from 'react';
import MuiButton, { type ButtonProps as MuiButtonProps } from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends Omit<MuiButtonProps, 'variant' | 'size' | 'color' | 'startIcon'> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  leftIcon?: ReactNode;
}

const muiVariantMap: Record<ButtonVariant, MuiButtonProps['variant']> = {
  primary: 'contained',
  secondary: 'outlined',
  danger: 'contained',
  ghost: 'text',
};

const muiColorMap: Record<ButtonVariant, MuiButtonProps['color']> = {
  primary: 'primary',
  secondary: 'inherit',
  danger: 'error',
  ghost: 'inherit',
};

const muiSizeMap: Record<ButtonSize, MuiButtonProps['size']> = {
  sm: 'small',
  md: 'medium',
  lg: 'large',
};

export function Button({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  leftIcon,
  disabled,
  children,
  sx,
  ...props
}: ButtonProps) {
  return (
    <MuiButton
      variant={muiVariantMap[variant]}
      color={muiColorMap[variant]}
      size={muiSizeMap[size]}
      disabled={disabled || isLoading}
      startIcon={isLoading ? <CircularProgress size={16} color="inherit" /> : leftIcon}
      sx={{
        textTransform: 'none',
        fontWeight: 600,
        borderRadius: 2.5,
        ...sx,
      }}
      {...props}
    >
      {children}
    </MuiButton>
  );
}
