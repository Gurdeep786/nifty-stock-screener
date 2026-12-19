import React, { useState } from 'react';
import {
  Box,
  Button,
  Menu,
  MenuItem,
  ListItemIcon,
  ListItemText,
  Typography,
} from '@mui/material';
import PaletteIcon from '@mui/icons-material/Palette';
import CheckIcon from '@mui/icons-material/Check';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';

const THEME_OPTIONS = [
  { id: 'current', label: 'Current (Midnight)', swatch: '#0C1222' },
  { id: 'creamy', label: 'White Creamy', swatch: '#FAF7F2' },
  { id: 'dark', label: 'Dark Mode', swatch: '#000000' },
];

export const ThemeMenu = ({ themeMode, onChangeTheme }) => {
  const [anchorEl, setAnchorEl] = useState(null);
  const open = Boolean(anchorEl);

  const handleOpen = (e) => setAnchorEl(e.currentTarget);
  const handleClose = () => setAnchorEl(null);

  return (
    <Box
      onMouseLeave={handleClose}
      sx={{ display: 'flex', alignItems: 'center', ml: 1 }}
    >
      <Button
        size="small"
        onMouseEnter={handleOpen}
        onClick={handleOpen}
        startIcon={<PaletteIcon sx={{ fontSize: 17 }} />}
        endIcon={<KeyboardArrowDownIcon sx={{ fontSize: 16 }} />}
        sx={{
          textTransform: 'none',
          fontWeight: 600,
          fontSize: '0.82rem',
          border: '1px solid rgba(255,255,255,0.16)',
          borderRadius: 2,
          px: 1.25,
          py: 0.45,
        }}
      >
        Theme
      </Button>

      <Menu
        anchorEl={anchorEl}
        open={open}
        onClose={handleClose}
        MenuListProps={{
          onMouseLeave: handleClose,
        }}
        PaperProps={{
          sx: {
            minWidth: 200,
            mt: 0.5,
          },
        }}
        transformOrigin={{ horizontal: 'right', vertical: 'top' }}
        anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
      >
        {THEME_OPTIONS.map((opt) => (
          <MenuItem
            key={opt.id}
            selected={themeMode === opt.id}
            onClick={() => {
              onChangeTheme(opt.id);
              handleClose();
            }}
          >
            <ListItemIcon>
              <Box
                sx={{
                  width: 16,
                  height: 16,
                  borderRadius: '50%',
                  bgcolor: opt.swatch,
                  border: '1px solid rgba(128,128,128,0.6)',
                }}
              />
            </ListItemIcon>
            <ListItemText
              primary={<Typography variant="body2" fontWeight={600}>{opt.label}</Typography>}
            />
            {themeMode === opt.id && <CheckIcon fontSize="small" color="primary" sx={{ ml: 1 }} />}
          </MenuItem>
        ))}
      </Menu>
    </Box>
  );
};

