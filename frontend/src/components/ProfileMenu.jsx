import React, { useState } from 'react';
import {
  Box,
  IconButton,
  Menu,
  Typography,
  Divider,
  Button,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Alert,
  CircularProgress,
  Avatar,
  Stack,
} from '@mui/material';
import LockResetIcon from '@mui/icons-material/LockReset';
import LogoutIcon from '@mui/icons-material/Logout';
import SettingsIcon from '@mui/icons-material/Settings';
import { authApi } from '../api/authClient';

const PASSWORD_REGEX = /^(?=.*[A-Z])(?=.*\d)(?=.*[^a-zA-Z0-9]).{5,}$/;

export const ProfileMenu = ({ user, onLogout, onOpenSettings }) => {
  const [anchorEl, setAnchorEl] = useState(null);
  const [cpOpen, setCpOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [cpError, setCpError] = useState('');
  const [cpSuccess, setCpSuccess] = useState('');
  const [cpLoading, setCpLoading] = useState(false);

  const open = Boolean(anchorEl);

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setCpError('');
    setCpSuccess('');
    if (!PASSWORD_REGEX.test(newPassword)) {
      setCpError('Password must be at least 5 characters with 1 uppercase, 1 number, and 1 special character.');
      return;
    }
    setCpLoading(true);
    try {
      const res = await authApi.changePassword({ currentPassword, newPassword });
      setCpSuccess(res.message || 'Password changed successfully.');
      setCurrentPassword('');
      setNewPassword('');
      setTimeout(() => setCpOpen(false), 1200);
    } catch (err) {
      setCpError(err.response?.data?.error || 'Failed to change password.');
    } finally {
      setCpLoading(false);
    }
  };

  if (!user) return null;

  const fullName = [user.firstName, user.lastName].filter(Boolean).join(' ') || user.username;
  const initials = `${user.firstName?.[0] || ''}${user.lastName?.[0] || user.username?.[0] || 'U'}`.toUpperCase();

  return (
    <>
      <Box sx={{ display: 'flex', alignItems: 'center' }}>
        <IconButton
          onClick={(e) => setAnchorEl(e.currentTarget)}
          size="small"
          sx={{
            height: 36,
            border: '1px solid rgba(148, 163, 184, 0.2)',
            bgcolor: 'rgba(15, 23, 42, 0.65)',
            borderRadius: 2,
            px: 1,
            gap: 0.9,
            transition: 'all 0.15s ease',
            '&:hover': {
              borderColor: 'rgba(0, 229, 163, 0.45)',
              bgcolor: 'rgba(15, 23, 42, 0.92)',
            },
          }}
        >
          <Avatar sx={{ width: 24, height: 24, fontSize: 11, fontWeight: 800, bgcolor: 'rgba(0, 229, 163, 0.2)', color: '#00E5A3', border: '1px solid rgba(0, 229, 163, 0.4)' }}>
            {initials}
          </Avatar>
          <Typography variant="caption" fontWeight={600} sx={{ color: '#E2E8F0', display: { xs: 'none', sm: 'block' }, whiteSpace: 'nowrap' }}>
            {fullName}
          </Typography>
        </IconButton>
      </Box>

      <Menu
        anchorEl={anchorEl}
        open={open}
        onClose={() => setAnchorEl(null)}
        PaperProps={{
          sx: {
            width: 280,
            p: 2,
            mt: 1,
            bgcolor: '#0f172a',
            border: '1px solid rgba(255,255,255,0.12)',
          },
        }}
        transformOrigin={{ horizontal: 'right', vertical: 'top' }}
        anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
      >
        <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1}>
          <Typography variant="subtitle1" fontWeight={700}>
            {fullName}
          </Typography>
        </Stack>

        <Divider sx={{ my: 1, borderColor: 'rgba(255,255,255,0.08)' }} />

        <Box sx={{ mb: 1.5 }}>
          <Typography variant="caption" color="text.secondary" display="block">
            Name: <strong style={{ color: '#e2e8f0' }}>{user.firstName} {user.lastName}</strong>
          </Typography>
          <Typography variant="caption" color="text.secondary" display="block">
            Email: <strong style={{ color: '#e2e8f0' }}>{user.email}</strong>
          </Typography>
          <Typography variant="caption" color="text.secondary" display="block">
            Mobile: <strong style={{ color: '#e2e8f0' }}>{user.mobile}</strong>
          </Typography>
        </Box>

        {onOpenSettings && (
          <Button
            fullWidth
            size="small"
            variant="outlined"
            startIcon={<SettingsIcon />}
            onClick={() => {
              setAnchorEl(null);
              onOpenSettings();
            }}
            sx={{
              mb: 1,
              color: '#CBD5E1',
              borderColor: 'rgba(148,163,184,0.3)',
              '&:hover': {
                borderColor: '#38BDF8',
                color: '#F8FAFC',
                bgcolor: 'rgba(56,189,248,0.1)',
              },
            }}
          >
            Settings
          </Button>
        )}

        <Button
          fullWidth
          size="small"
          variant="outlined"
          startIcon={<LockResetIcon />}
          onClick={() => {
            setAnchorEl(null);
            setCpError('');
            setCpSuccess('');
            setCpOpen(true);
          }}
          sx={{ mb: 1 }}
        >
          Change Password
        </Button>

        <Divider sx={{ my: 1, borderColor: 'rgba(255,255,255,0.08)' }} />

        <Button
          fullWidth
          size="small"
          variant="contained"
          color="error"
          startIcon={<LogoutIcon />}
          onClick={() => {
            setAnchorEl(null);
            onLogout();
          }}
        >
          Logout
        </Button>
      </Menu>

      <Dialog open={cpOpen} onClose={() => setCpOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle fontWeight={700}>Change Password</DialogTitle>
        <Box component="form" onSubmit={handleChangePassword}>
          <DialogContent dividers>
            {cpError && <Alert severity="error" sx={{ mb: 2 }}>{cpError}</Alert>}
            {cpSuccess && <Alert severity="success" sx={{ mb: 2 }}>{cpSuccess}</Alert>}
            <TextField
              fullWidth
              label="Current Password"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              margin="dense"
              required
            />
            <TextField
              fullWidth
              label="New Password"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              margin="normal"
              helperText="Min 5 chars: 1 uppercase, 1 number, 1 special char"
              required
            />
          </DialogContent>
          <DialogActions sx={{ px: 3, py: 2 }}>
            <Button onClick={() => setCpOpen(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={cpLoading}>
              {cpLoading ? <CircularProgress size={20} color="inherit" /> : 'Update Password'}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>
    </>
  );
};

