import { createTheme } from '@mui/material/styles';

const PALETTES = {
  current: {
    mode: 'dark',
    background: { default: '#060913', paper: '#0C1222' },
    primary: { main: '#00E5A3', light: '#52F7C7', dark: '#00B884', contrastText: '#04120D' },
    secondary: { main: '#00C2FF', light: '#5CE1FF', dark: '#0095CC', contrastText: '#03131A' },
    error: { main: '#FF4D6D' },
    warning: { main: '#FFB020' },
    info: { main: '#38BDF8' },
    text: { primary: '#F1F5F9', secondary: '#94A3B8' },
    divider: 'rgba(0, 194, 255, 0.12)',
  },
  creamy: {
    mode: 'light',
    background: { default: '#FAF7F2', paper: '#FFFFFF' },
    primary: { main: '#0F766E', light: '#14B8A6', dark: '#115E59', contrastText: '#FFFFFF' },
    secondary: { main: '#0284C7', light: '#38BDF8', dark: '#0369A1', contrastText: '#FFFFFF' },
    error: { main: '#DC2626' },
    warning: { main: '#D97706' },
    info: { main: '#0284C7' },
    text: { primary: '#1E293B', secondary: '#475569' },
    divider: 'rgba(15, 23, 42, 0.10)',
  },
  dark: {
    mode: 'dark',
    background: { default: '#000000', paper: '#111114' },
    primary: { main: '#22C55E', light: '#4ADE80', dark: '#16A34A', contrastText: '#052E16' },
    secondary: { main: '#38BDF8', light: '#7DD3FC', dark: '#0284C7', contrastText: '#082F49' },
    error: { main: '#EF4444' },
    warning: { main: '#F59E0B' },
    info: { main: '#38BDF8' },
    text: { primary: '#F4F4F5', secondary: '#A1A1AA' },
    divider: 'rgba(255, 255, 255, 0.10)',
  },
};

export function getAppTheme(mode = 'current') {
  if (mode === 'current') {
    return theme;
  }

  const palette = PALETTES[mode] || PALETTES.current;
  const isCreamy = mode === 'creamy';

  const surfaceBg = isCreamy ? '#FFFFFF' : '#18181B';
  const elevatedBg = isCreamy ? '#FDFBF7' : '#1F1F23';
  const borderCol = isCreamy ? 'rgba(15, 23, 42, 0.12)' : 'rgba(255, 255, 255, 0.10)';
  const shadow = isCreamy
    ? '0 4px 20px rgba(15, 23, 42, 0.06)'
    : '0 8px 24px rgba(0, 0, 0, 0.5)';

  return createTheme({
    ...theme,
    palette,
    components: {
      MuiAppBar: {
        styleOverrides: {
          root: {
            backgroundColor: surfaceBg,
            color: palette.text.primary,
            borderBottom: `1px solid ${borderCol}`,
            boxShadow: shadow,
            backgroundImage: 'none',
          },
        },
      },
      MuiPaper: {
        styleOverrides: {
          root: {
            backgroundColor: surfaceBg,
            color: palette.text.primary,
            border: `1px solid ${borderCol}`,
            boxShadow: shadow,
            backgroundImage: 'none',
          },
        },
      },
      MuiCard: {
        styleOverrides: {
          root: {
            backgroundColor: surfaceBg,
            color: palette.text.primary,
            border: `1px solid ${borderCol}`,
            boxShadow: shadow,
            backgroundImage: 'none',
          },
        },
      },
      MuiDialog: {
        styleOverrides: {
          paper: {
            backgroundColor: surfaceBg,
            color: palette.text.primary,
            border: `1px solid ${borderCol}`,
            backgroundImage: 'none',
          },
        },
      },
      MuiMenu: {
        styleOverrides: {
          paper: {
            backgroundColor: surfaceBg,
            color: palette.text.primary,
            border: `1px solid ${borderCol}`,
            boxShadow: shadow,
            backgroundImage: 'none',
          },
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            backgroundColor: elevatedBg,
            '& fieldset': { borderColor: borderCol },
          },
        },
      },
      MuiTableCell: {
        styleOverrides: {
          root: {
            borderBottom: `1px solid ${borderCol}`,
            color: palette.text.primary,
          },
          head: {
            backgroundColor: elevatedBg,
            color: palette.text.secondary,
            fontWeight: 700,
          },
        },
      },
    },
  });
}

export const theme = createTheme({
  palette: {
    mode: 'dark',
    background: {
      default: '#060913',
      paper: '#0C1222',
    },
    primary: {
      main: '#00E5A3', // Cyber Emerald
      light: '#52F7C7',
      dark: '#00B884',
      contrastText: '#04120D',
    },
    secondary: {
      main: '#00C2FF', // Tactical Cyan
      light: '#5CE1FF',
      dark: '#0095CC',
      contrastText: '#03131A',
    },
    error: {
      main: '#FF4D6D', // Neon Crimson
    },
    warning: {
      main: '#FFB020', // Tactical Amber Gold
    },
    info: {
      main: '#38BDF8', // Telemetry Sky
    },
    text: {
      primary: '#F1F5F9',
      secondary: '#94A3B8',
    },
    divider: 'rgba(0, 194, 255, 0.12)',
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
          background:
            'radial-gradient(circle at 12% 0%, rgba(0, 229, 163, 0.065) 0%, transparent 40%), radial-gradient(circle at 88% 0%, rgba(0, 194, 255, 0.065) 0%, transparent 45%), #060913',
          backgroundAttachment: 'fixed',
          scrollbarWidth: 'thin',
          scrollbarColor: 'rgba(0, 194, 255, 0.35) #060913',
        },
        '*::-webkit-scrollbar': {
          width: '8px',
          height: '8px',
        },
        '*::-webkit-scrollbar-track': {
          background: '#060913',
        },
        '*::-webkit-scrollbar-thumb': {
          background: 'rgba(148, 163, 184, 0.25)',
          borderRadius: '4px',
        },
        '*::-webkit-scrollbar-thumb:hover': {
          background: 'rgba(0, 229, 163, 0.5)',
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: 'none',
          border: '1px solid rgba(0, 194, 255, 0.13)',
          boxShadow: '0 8px 32px rgba(2, 6, 23, 0.55)',
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          background: 'linear-gradient(180deg, rgba(16, 24, 45, 0.96) 0%, rgba(11, 17, 32, 0.98) 100%)',
          border: '1px solid rgba(0, 194, 255, 0.15)',
          boxShadow: '0 10px 30px rgba(0, 0, 0, 0.45)',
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
          transition: 'all 0.18s ease',
        },
        containedPrimary: {
          background: 'linear-gradient(135deg, #00E5A3 0%, #00B8D4 100%)',
          color: '#04120D',
          fontWeight: 700,
          '&:hover': {
            background: 'linear-gradient(135deg, #2FF5BA 0%, #00D2F0 100%)',
            boxShadow: '0 0 18px rgba(0, 229, 163, 0.35)',
          },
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
