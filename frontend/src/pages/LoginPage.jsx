import React, { useState, useEffect } from 'react';
import {
  Box,
  Grid,
  Paper,
  Typography,
  TextField,
  Button,
  Alert,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  IconButton,
  Divider,
  CircularProgress,
  Stack,
  Snackbar,
} from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import NewspaperIcon from '@mui/icons-material/Newspaper';
import { authApi, saveAuth } from '../api/authClient';

const PASSWORD_REGEX = /^(?=.*[A-Z])(?=.*\d)(?=.*[^a-zA-Z0-9]).{5,}$/;

export const LoginPage = ({ onLoginSuccess }) => {
  const [news, setNews] = useState([]);
  const [newsLoading, setNewsLoading] = useState(true);

  // Login state
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);

  // Register Modal state
  const [regOpen, setRegOpen] = useState(false);
  const [regForm, setRegForm] = useState({ firstName: '', lastName: '', email: '', mobile: '', captchaCode: '' });
  const [captcha, setCaptcha] = useState({ captchaId: '', imageBase64: '' });
  const [regError, setRegError] = useState('');
  const [regSuccess, setRegSuccess] = useState('');
  const [regLoading, setRegLoading] = useState(false);

  // Forgot/Reset Password Modal state
  const [resetOpen, setResetOpen] = useState(false);
  const [resetStep, setResetStep] = useState(1); // 1: enter email, 2: enter OTP + new password
  const [resetEmail, setResetEmail] = useState('');
  const [resetOtp, setResetOtp] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [resetError, setResetError] = useState('');
  const [resetSuccess, setResetSuccess] = useState('');
  const [resetLoading, setResetLoading] = useState(false);

  // Top-right Snackbar
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'info' });
  const showToast = (message, severity = 'info') => setSnackbar({ open: true, message, severity });

  useEffect(() => {
    const fetchNews = async () => {
      try {
        const data = await authApi.getTopNews();
        setNews(Array.isArray(data) ? data.slice(0, 5) : []);
      } catch {
        setNews([]);
      } finally {
        setNewsLoading(false);
      }
    };
    fetchNews();
  }, []);

  const loadCaptcha = async () => {
    try {
      const data = await authApi.getCaptcha();
      setCaptcha(data);
    } catch {
      setRegError('Unable to load captcha from server.');
    }
  };

  const handleOpenRegister = () => {
    setRegError('');
    setRegSuccess('');
    setRegForm({ firstName: '', lastName: '', email: '', mobile: '', captchaCode: '' });
    setRegOpen(true);
    loadCaptcha();
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    setLoginLoading(true);
    try {
      const data = await authApi.login({ username, password });
      saveAuth(data);
      onLoginSuccess(data);
    } catch (err) {
      setLoginError(err.response?.data?.error || 'Login failed. Please check your credentials.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setRegError('');
    setRegSuccess('');
    setRegLoading(true);
    try {
      const res = await authApi.register({
        ...regForm,
        captchaId: captcha.captchaId,
      });
      setRegSuccess(res.message || 'Registered! Check your email for username & password.');
      showToast(res.message || 'Registered! Check your email for username & password.', 'success');
      setRegForm({ firstName: '', lastName: '', email: '', mobile: '', captchaCode: '' });
    } catch (err) {
      const msg = err.response?.data?.error || 'Registration failed.';
      setRegError(msg);
      showToast(msg, 'error');
      loadCaptcha();
    } finally {
      setRegLoading(false);
    }
  };

  const handleSendOtp = async (e) => {
    e.preventDefault();
    setResetError('');
    setResetSuccess('');
    setResetLoading(true);
    try {
      const res = await authApi.forgotPassword(resetEmail);
      const msg = res.message || 'OTP sent to your email (valid for 5 minutes).';
      setResetSuccess(msg);
      showToast(msg, 'success');
      setResetStep(2);
    } catch (err) {
      const msg = err.response?.data?.error || 'Failed to send OTP.';
      setResetError(msg);
      showToast(msg, 'error');
    } finally {
      setResetLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setResetError('');
    setResetSuccess('');
    if (!/^\d{6}$/.test(resetOtp.trim())) {
      const msg = 'Please enter a valid 6-digit OTP.';
      setResetError(msg);
      showToast(msg, 'error');
      return;
    }
    if (!PASSWORD_REGEX.test(resetNewPassword)) {
      const msg = 'Password must be at least 5 characters with 1 uppercase, 1 number, and 1 special character.';
      setResetError(msg);
      showToast(msg, 'error');
      return;
    }
    setResetLoading(true);
    try {
      const res = await authApi.resetPassword({
        email: resetEmail,
        otp: resetOtp,
        newPassword: resetNewPassword,
      });
      const msg = res.message || 'Password reset successful!';
      setResetSuccess(msg);
      showToast(msg, 'success');
      setTimeout(() => {
        setResetOpen(false);
        setResetStep(1);
        setResetOtp('');
        setResetNewPassword('');
      }, 1200);
    } catch (err) {
      const msg = err.response?.data?.error || 'Password reset failed.';
      setResetError(msg);
      showToast(msg, 'error');
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        background: 'linear-gradient(135deg, #0b1120 0%, #111827 60%, #0f172a 100%)',
        display: 'flex',
        alignItems: 'stretch',
        p: { xs: 2, md: 4 },
      }}
    >
      <Grid container spacing={3} sx={{ maxWidth: 1400, mx: 'auto', alignItems: 'stretch' }}>
        {/* Left Side: Top 5 Indian Stock Market News */}
        <Grid item xs={12} md={7} lg={8}>
          <Paper
            elevation={0}
            sx={{
              height: '100%',
              p: { xs: 2.5, md: 4 },
              borderRadius: 3,
              bgcolor: 'rgba(17, 24, 39, 0.85)',
              border: '1px solid rgba(255,255,255,0.08)',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <Stack direction="row" alignItems="center" spacing={1.5} mb={1}>
              <TrendingUpIcon color="primary" fontSize="large" />
              <Box>
                <Typography variant="h5" fontWeight={700} color="text.primary">
                  NIFTY 500 Market Intelligence
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Top 5 Indian Stock Market Headlines
                </Typography>
              </Box>
            </Stack>

            <Divider sx={{ my: 2, borderColor: 'rgba(255,255,255,0.08)' }} />

            {newsLoading ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', flex: 1 }}>
                <CircularProgress />
              </Box>
            ) : (
              <Stack spacing={2} sx={{ flex: 1 }}>
                {news.map((item) => (
                  <Paper
                    key={item.rank}
                    variant="outlined"
                    sx={{
                      p: 2,
                      borderRadius: 2,
                      bgcolor: 'rgba(30, 41, 59, 0.5)',
                      borderColor: 'rgba(255,255,255,0.07)',
                      transition: 'border-color 0.2s',
                      '&:hover': { borderColor: 'primary.main' },
                    }}
                  >
                    <Stack direction="row" justifyContent="space-between" alignItems="center" mb={0.75}>
                      <Stack direction="row" spacing={1} alignItems="center">
                        <NewspaperIcon sx={{ fontSize: 16, color: 'primary.light' }} />
                        <Chip label={`#${item.rank} • ${item.sector}`} size="small" color="primary" variant="outlined" />
                      </Stack>
                      <Chip
                        label={item.sentiment}
                        size="small"
                        color={item.sentiment === 'BULLISH' ? 'success' : 'info'}
                        sx={{ fontWeight: 600 }}
                      />
                    </Stack>
                    <Typography variant="subtitle1" fontWeight={600} color="text.primary" gutterBottom>
                      {item.title}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {item.summary}
                    </Typography>
                  </Paper>
                ))}
              </Stack>
            )}
          </Paper>
        </Grid>

        {/* Right Side: Enterprise Login Panel */}
        <Grid item xs={12} md={5} lg={4}>
          <Paper
            elevation={6}
            sx={{
              height: '100%',
              p: { xs: 3, md: 4 },
              borderRadius: 3,
              bgcolor: 'rgba(15, 23, 42, 0.95)',
              border: '1px solid rgba(56, 189, 248, 0.2)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
            }}
          >
            <Box sx={{ textAlign: 'center', mb: 3 }}>
              <Box
                sx={{
                  width: 52,
                  height: 52,
                  borderRadius: '50%',
                  bgcolor: 'rgba(56, 189, 248, 0.12)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  mb: 1.5,
                }}
              >
                <LockOutlinedIcon color="primary" fontSize="large" />
              </Box>
              <Typography variant="h5" fontWeight={700}>
                Sign In
              </Typography>
              <Typography variant="body2" color="text.secondary" mt={0.5}>
                Access Technical, Fundamental &amp; AI Screener
              </Typography>
            </Box>

            {loginError && (
              <Alert severity="error" sx={{ mb: 2 }}>
                {loginError}
              </Alert>
            )}

            <Box component="form" onSubmit={handleLogin}>
              <TextField
                fullWidth
                label="Username or Email"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                margin="normal"
                required
                autoFocus
              />
              <TextField
                fullWidth
                label="Password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                margin="normal"
                required
              />

              <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 0.5, mb: 2 }}>
                <Button
                  size="small"
                  onClick={() => {
                    setResetError('');
                    setResetSuccess('');
                    setResetStep(1);
                    setResetOpen(true);
                  }}
                >
                  Forgot / Reset Password?
                </Button>
              </Box>

              <Button
                type="submit"
                fullWidth
                variant="contained"
                size="large"
                disabled={loginLoading}
                sx={{ py: 1.25, fontWeight: 700 }}
              >
                {loginLoading ? <CircularProgress size={22} color="inherit" /> : 'Login'}
              </Button>
            </Box>

            <Divider sx={{ my: 3, borderColor: 'rgba(255,255,255,0.08)' }} />

            <Box sx={{ textAlign: 'center' }}>
              <Typography variant="body2" color="text.secondary" mb={1}>
                Don&apos;t have an account?
              </Typography>
              <Button variant="outlined" fullWidth onClick={handleOpenRegister}>
                Register New User
              </Button>
            </Box>
          </Paper>
        </Grid>
      </Grid>

      {/* Register Modal */}
      <Dialog open={regOpen} onClose={() => setRegOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle fontWeight={700}>Register New User</DialogTitle>
        <Box component="form" onSubmit={handleRegister}>
          <DialogContent dividers>
            {regError && <Alert severity="error" sx={{ mb: 2 }}>{regError}</Alert>}
            {regSuccess && <Alert severity="success" sx={{ mb: 2 }}>{regSuccess}</Alert>}

            <Grid container spacing={1.5}>
              <Grid item xs={6}>
                <TextField
                  fullWidth
                  label="First Name"
                  value={regForm.firstName}
                  onChange={(e) => setRegForm({ ...regForm, firstName: e.target.value })}
                  required
                />
              </Grid>
              <Grid item xs={6}>
                <TextField
                  fullWidth
                  label="Last Name"
                  value={regForm.lastName}
                  onChange={(e) => setRegForm({ ...regForm, lastName: e.target.value })}
                  required
                />
              </Grid>
            </Grid>

            <TextField
              fullWidth
              label="Email"
              type="email"
              value={regForm.email}
              onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
              margin="normal"
              required
            />
            <TextField
              fullWidth
              label="Mobile Number"
              value={regForm.mobile}
              onChange={(e) => setRegForm({ ...regForm, mobile: e.target.value })}
              margin="normal"
              required
            />

            <Box sx={{ mt: 2, mb: 1, display: 'flex', alignItems: 'center', gap: 1.5 }}>
              {captcha.imageBase64 && (
                <img
                  src={captcha.imageBase64}
                  alt="Captcha"
                  style={{ borderRadius: 6, border: '1px solid rgba(255,255,255,0.2)', height: 48 }}
                />
              )}
              <IconButton onClick={loadCaptcha} title="Refresh Captcha" color="primary">
                <RefreshIcon />
              </IconButton>
            </Box>

            <TextField
              fullWidth
              label="Enter Captcha"
              value={regForm.captchaCode}
              onChange={(e) => setRegForm({ ...regForm, captchaCode: e.target.value })}
              margin="dense"
              required
            />
          </DialogContent>
          <DialogActions sx={{ px: 3, py: 2 }}>
            <Button onClick={() => setRegOpen(false)}>Close</Button>
            <Button type="submit" variant="contained" disabled={regLoading}>
              {regLoading ? <CircularProgress size={20} color="inherit" /> : 'Register'}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      {/* Forgot / Reset Password Modal */}
      <Dialog open={resetOpen} onClose={() => setResetOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle fontWeight={700}>Reset Password via Email OTP</DialogTitle>
        {resetStep === 1 ? (
          <Box component="form" onSubmit={handleSendOtp}>
            <DialogContent dividers>
              {resetError && <Alert severity="error" sx={{ mb: 2 }}>{resetError}</Alert>}
              {resetSuccess && <Alert severity="success" sx={{ mb: 2 }}>{resetSuccess}</Alert>}
              <TextField
                fullWidth
                label="Registered Email"
                type="email"
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                required
              />
            </DialogContent>
            <DialogActions sx={{ px: 3, py: 2 }}>
              <Button onClick={() => setResetOpen(false)}>Cancel</Button>
              <Button type="submit" variant="contained" disabled={resetLoading}>
                {resetLoading ? <CircularProgress size={20} color="inherit" /> : 'Send OTP'}
              </Button>
            </DialogActions>
          </Box>
        ) : (
          <Box component="form" onSubmit={handleResetPassword}>
            <DialogContent dividers>
              {resetError && <Alert severity="error" sx={{ mb: 2 }}>{resetError}</Alert>}
              {resetSuccess && <Alert severity="success" sx={{ mb: 2 }}>{resetSuccess}</Alert>}
              <TextField
                fullWidth
                label="6-Digit OTP"
                value={resetOtp}
                onChange={(e) => setResetOtp(e.target.value)}
                margin="dense"
                required
              />
              <TextField
                fullWidth
                label="New Password"
                type="password"
                value={resetNewPassword}
                onChange={(e) => setResetNewPassword(e.target.value)}
                margin="normal"
                helperText="Min 5 chars: 1 uppercase, 1 number, 1 special char"
                required
              />
            </DialogContent>
            <DialogActions sx={{ px: 3, py: 2 }}>
              <Button onClick={() => setResetStep(1)}>Back</Button>
              <Button type="submit" variant="contained" disabled={resetLoading}>
                {resetLoading ? <CircularProgress size={20} color="inherit" /> : 'Reset Password'}
              </Button>
            </DialogActions>
          </Box>
        )}
      </Dialog>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={4500}
        onClose={() => setSnackbar((s) => ({ ...s, open: false }))}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        <Alert
          onClose={() => setSnackbar((s) => ({ ...s, open: false }))}
          severity={snackbar.severity}
          variant="filled"
          sx={{ width: '100%' }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

