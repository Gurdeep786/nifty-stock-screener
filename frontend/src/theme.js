import { createTheme } from '@mui/material/styles';

export const theme = createTheme({
  palette: {
    mode: 'dark',
    background: {
      default: '#080E1E',
      paper: '#111A2E',
    },
    primary: {
      main: '#10B981', // Emerald Bullish
      light: '#34D399',
      dark: '#059669',
    },
    secondary: {
      main: '#3B82F6', // Blue Accent
      light: '#60A5FA',
      dark: '#2563EB',
    },
    error: {
      main: '#EF4444', // Crimson Bearish
    },
    warning: {
      main: '#F59E0B', // Breakout Amber
    },
    info: {
      main: '#06B6D4', // Volume Cyan
    },
    text: {
      primary: '#F8FAFC',
      secondary: '#94A3B8',
    },
    divider: 'rgba(255, 255, 255, 0.08)',
  },
  typography: {
    fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    fontSize: 15,
    htmlFontSize: 16.5,
    h1: {
      fontSize: '2.5rem',
      fontWeight: 800,
      letterSpacing: '-0.025em',
      lineHeight: 1.2,
    },
    h2: {
      fontSize: '2.1rem',
      fontWeight: 800,
      letterSpacing: '-0.02em',
      lineHeight: 1.25,
    },
    h3: {
      fontSize: '1.75rem',
      fontWeight: 700,
      letterSpacing: '-0.02em',
      lineHeight: 1.3,
    },
    h4: {
      fontSize: '1.5rem',
      fontWeight: 700,
      letterSpacing: '-0.015em',
      lineHeight: 1.35,
    },
    h5: {
      fontSize: '1.25rem',
      fontWeight: 700,
      letterSpacing: '-0.01em',
      lineHeight: 1.4,
    },
    h6: {
      fontSize: '1.125rem',
      fontWeight: 600,
      letterSpacing: '-0.005em',
      lineHeight: 1.4,
    },
    subtitle1: {
      fontSize: '1.05rem',
      fontWeight: 600,
      lineHeight: 1.5,
    },
    subtitle2: {
      fontSize: '0.95rem',
      fontWeight: 600,
      lineHeight: 1.5,
    },
    body1: {
      fontSize: '1.0rem',
      lineHeight: 1.6,
    },
    body2: {
      fontSize: '0.925rem',
      lineHeight: 1.55,
    },
    button: {
      fontSize: '0.925rem',
      textTransform: 'none',
      fontWeight: 600,
    },
    caption: {
      fontSize: '0.85rem',
      lineHeight: 1.45,
    },
    overline: {
      fontSize: '0.8rem',
      fontWeight: 700,
      letterSpacing: '0.08em',
      textTransform: 'uppercase',
    },
  },
  shape: {
    borderRadius: 8,
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        html: {
          fontSize: '16.5px', // Global rem baseline scale
          WebkitFontSmoothing: 'antialiased',
          MozOsxFontSmoothing: 'grayscale',
        },
        body: {
          fontSize: '1rem',
          lineHeight: 1.55,
          letterSpacing: '0.01em',
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: 'none',
          border: '1px solid rgba(255, 255, 255, 0.07)',
        },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        root: {
          fontSize: '0.925rem',
          padding: '10px 14px',
        },
        head: {
          fontSize: '0.925rem',
          fontWeight: 700,
          color: '#CBD5E1',
        },
        sizeSmall: {
          fontSize: '0.875rem',
          padding: '7px 12px',
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          fontWeight: 600,
          fontSize: '0.825rem',
          height: 28,
        },
        sizeSmall: {
          fontSize: '0.775rem',
          height: 24,
        },
      },
    },
    MuiTab: {
      styleOverrides: {
        root: {
          fontSize: '0.9rem',
          fontWeight: 600,
          textTransform: 'none',
          minHeight: 52,
        },
      },
    },
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 6,
          boxShadow: 'none',
          fontSize: '0.925rem',
          textTransform: 'none',
        },
        sizeSmall: {
          fontSize: '0.85rem',
          padding: '5px 12px',
        },
        sizeMedium: {
          fontSize: '0.925rem',
          padding: '7px 16px',
        },
        sizeLarge: {
          fontSize: '1.05rem',
          padding: '9px 20px',
        },
      },
    },
    MuiInputBase: {
      styleOverrides: {
        root: {
          fontSize: '0.925rem',
        },
        input: {
          fontSize: '0.925rem',
        },
      },
    },
    MuiInputLabel: {
      styleOverrides: {
        root: {
          fontSize: '0.925rem',
        },
      },
    },
    MuiSelect: {
      styleOverrides: {
        select: {
          fontSize: '0.925rem',
        },
      },
    },
    MuiMenuItem: {
      styleOverrides: {
        root: {
          fontSize: '0.925rem',
        },
      },
    },
    MuiTooltip: {
      styleOverrides: {
        tooltip: {
          fontSize: '0.825rem',
          padding: '6px 12px',
        },
      },
    },
    MuiAlert: {
      styleOverrides: {
        root: {
          fontSize: '0.925rem',
        },
        message: {
          fontSize: '0.925rem',
        },
      },
    },
  },
});
