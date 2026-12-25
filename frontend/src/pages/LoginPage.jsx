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
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import NewspaperIcon from '@mui/icons-material/Newspaper';
import { authApi, saveAuth } from '../api/authClient';

const PASSWORD_REGEX = /^(?=.*[A-Z])(?=.*\d)(?=.*[^a-zA-Z0-9]).{5,}$/;

export const LoginPage = ({ onLoginSuccess }) => {
  const [news, setNews] = useState([]);
  const [newsLoading, setNewsLoading] = useState(true);
  const [selectedNews, setSelectedNews] = useState(null);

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

  const fetchNews = async (forceRefresh = false) => {
    setNewsLoading(true);
    try {
      const data = await authApi.getTopNews(forceRefresh);
      setNews(Array.isArray(data) ? data.slice(0, 5) : []);
    } catch {
      setNews([]);
    } finally {
      setNewsLoading(false);
    }
  };

  useEffect(() => {
    fetchNews(false);
    // Auto-refresh top market news every 1 hour
    const timer = setInterval(() => fetchNews(true), 60 * 60 * 1000);
    return () => clearInterval(timer);
  }, []);

  const getSentimentColor = (sentiment) => {
    if (sentiment === 'BULLISH') return 'success';
    if (sentiment === 'POSITIVE') return 'info';
    if (sentiment === 'BEARISH' || sentiment === 'NEGATIVE') return 'error';
    return 'default';
  };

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
        height: { md: '100vh' },
        minHeight: '100vh',
        overflow: { md: 'hidden' },
        position: 'relative',
        background: 'linear-gradient(-45deg, #070b14, #0b1324, #091926, #0b1120)',
        backgroundSize: '300% 300%',
        animation: 'bgGradientShift 18s ease infinite',
        '@keyframes bgGradientShift': {
          '0%': { backgroundPosition: '0% 50%' },
          '50%': { backgroundPosition: '100% 50%' },
          '100%': { backgroundPosition: '0% 50%' },
        },
        '@keyframes barWave': {
          '0%, 100%': { transform: 'scaleY(0.45)', opacity: 0.25 },
          '50%': { transform: 'scaleY(1)', opacity: 0.65 },
        },
        display: 'flex',
        alignItems: 'center',
        p: { xs: 1.5, md: 2.5 },
      }}
    >
      {/* Live Stock Market Candlestick & Pie Chart Background */}
      <Box
        sx={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          overflow: 'hidden',
          zIndex: 0,
        }}
      >
        {/* Slowly rotating Pie/Donut Chart */}
        <Box
          sx={{
            position: 'absolute',
            top: '8%',
            right: '6%',
            width: 240,
            height: 240,
            opacity: 0.25,
            animation: 'spinSlow 36s linear infinite',
            '@keyframes spinSlow': {
              '0%': { transform: 'rotate(0deg)' },
              '100%': { transform: 'rotate(360deg)' },
            },
          }}
        >
          <svg viewBox="0 0 100 100" width="100%" height="100%">
            <circle cx="50" cy="50" r="38" fill="none" stroke="#10B981" strokeWidth="10" strokeDasharray="85 160" />
            <circle cx="50" cy="50" r="38" fill="none" stroke="#38BDF8" strokeWidth="10" strokeDasharray="65 180" strokeDashoffset="-90" />
            <circle cx="50" cy="50" r="38" fill="none" stroke="#F43F5E" strokeWidth="10" strokeDasharray="45 200" strokeDashoffset="-160" />
          </svg>
        </Box>

        {/* Green & Red Candlesticks */}
        <Box
          sx={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'space-around',
            px: 3,
            pb: 2,
            opacity: 0.6,
          }}
        >
          {[
            { h: 38, bull: true }, { h: 55, bull: true }, { h: 42, bull: false }, { h: 72, bull: true },
            { h: 50, bull: false }, { h: 85, bull: true }, { h: 64, bull: true }, { h: 90, bull: true },
            { h: 52, bull: false }, { h: 68, bull: true }, { h: 80, bull: true }, { h: 58, bull: false },
            { h: 92, bull: true }, { h: 62, bull: false }, { h: 76, bull: true }, { h: 48, bull: false },
            { h: 84, bull: true }, { h: 66, bull: true },
          ].map((c, idx) => (
            <Box
              key={idx}
              sx={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                width: '2.4%',
                height: `${c.h}%`,
                transformOrigin: 'bottom',
                animation: `barWave ${3.8 + (idx % 5) * 0.8}s ease-in-out ${(idx % 4) * 0.35}s infinite`,
              }}
            >
              {/* Upper wick */}
              <Box sx={{ width: '2px', height: '18%', bgcolor: c.bull ? '#34D399' : '#FB7185' }} />
              {/* Candle body */}
              <Box
                sx={{
                  width: '100%',
                  flex: 1,
                  borderRadius: '3px',
                  bgcolor: c.bull ? 'rgba(16, 185, 129, 0.75)' : 'rgba(244, 63, 94, 0.75)',
                  boxShadow: c.bull ? '0 0 14px rgba(16, 185, 129, 0.45)' : '0 0 14px rgba(244, 63, 94, 0.45)',
                }}
              />
              {/* Lower wick */}
              <Box sx={{ width: '2px', height: '14%', bgcolor: c.bull ? '#34D399' : '#FB7185' }} />
            </Box>
          ))}
        </Box>
      </Box>

      <Grid container spacing={2.5} sx={{ maxWidth: 1380, mx: 'auto', height: { md: '100%' }, alignItems: 'stretch', position: 'relative', zIndex: 1 }}>
        {/* Left Side: Top 5 Indian Stock Market News */}
        <Grid item xs={12} md={7} lg={8} sx={{ height: { md: '100%' } }}>
          <Paper
            elevation={0}
            sx={{
              height: '100%',
              p: { xs: 2, md: 2.5 },
              borderRadius: 3,
              bgcolor: 'rgba(13, 19, 33, 0.55)',
              backdropFilter: 'blur(8px)',
              border: '1px solid rgba(255,255,255,0.08)',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <Stack direction="row" alignItems="center" justifyContent="space-between" mb={0.5}>
              <Stack direction="row" alignItems="center" spacing={1.25}>
                <TrendingUpIcon color="primary" fontSize="medium" />
                <Box>
                  <Typography variant="h6" fontWeight={700} color="text.primary" lineHeight={1.2}>
                    Indian Market Pulse
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    #1 US Market Sentiment • Live Indian Stock Headlines (Click to read)
                  </Typography>
                </Box>
              </Stack>
              <IconButton
                size="small"
                onClick={() => fetchNews(true)}
                disabled={newsLoading}
                title="Refresh Live News"
                sx={{ color: 'primary.light', border: '1px solid rgba(56,189,248,0.25)' }}
              >
                <RefreshIcon fontSize="small" />
              </IconButton>
            </Stack>

            <Divider sx={{ my: 1.25, borderColor: 'rgba(255,255,255,0.08)' }} />

            {newsLoading ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', flex: 1 }}>
                <CircularProgress />
              </Box>
            ) : (
              <Stack spacing={1.1} sx={{ flex: 1, justifyContent: 'space-between' }}>
                {news.map((item) => (
                  <Paper
                    key={item.rank}
                    variant="outlined"
                    onClick={() => setSelectedNews(item)}
                    sx={{
                      p: 1.25,
                      borderRadius: 2,
                      bgcolor: 'rgba(30, 41, 59, 0.30)',
                      borderColor: 'rgba(255,255,255,0.07)',
                      cursor: 'pointer',
                      transition: 'border-color 0.2s, transform 0.2s, background-color 0.2s',
                      '&:hover': {
                        borderColor: 'primary.main',
                        transform: 'translateX(3px)',
                        bgcolor: 'rgba(30, 41, 59, 0.50)',
                      },
                    }}
                  >
                    <Stack direction="row" justifyContent="space-between" alignItems="center" mb={0.4}>
                      <Stack direction="row" spacing={0.75} alignItems="center">
                        <NewspaperIcon sx={{ fontSize: 14, color: 'primary.light' }} />
                        <Chip label={`#${item.rank} • ${item.sector}`} size="small" color={item.rank === 1 ? 'warning' : 'primary'} variant="outlined" sx={{ height: 20, fontSize: '0.7rem' }} />
                        {item.source && (
                          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.68rem' }}>
                            {item.source}
                          </Typography>
                        )}
                      </Stack>
                      <Chip
                        label={item.sentiment}
                        size="small"
                        color={getSentimentColor(item.sentiment)}
                        sx={{ fontWeight: 700, height: 20, fontSize: '0.68rem' }}
                      />
                    </Stack>
                    <Typography variant="body2" fontWeight={600} color="text.primary" sx={{ lineHeight: 1.3, mb: 0.25 }}>
                      {item.title}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', lineHeight: 1.3 }}>
                      {item.summary}
                    </Typography>
                  </Paper>
                ))}
              </Stack>
            )}
          </Paper>
        </Grid>

        {/* Right Side: Enterprise Login Panel */}
        <Grid item xs={12} md={5} lg={4} sx={{ height: { md: '100%' } }}>
          <Paper
            elevation={6}
            sx={{
              height: '100%',
              p: { xs: 2.5, md: 3 },
              borderRadius: 3,
              bgcolor: 'rgba(13, 19, 33, 0.65)',
              backdropFilter: 'blur(8px)',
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

      {/* Full News Reader Modal */}
      <Dialog
        open={Boolean(selectedNews)}
        onClose={() => setSelectedNews(null)}
        maxWidth="sm"
        fullWidth
      >
        {selectedNews && (
          <>
            <DialogTitle sx={{ pb: 1 }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1}>
                <Stack direction="row" spacing={1} alignItems="center">
                  <Chip
                    label={`#${selectedNews.rank} • ${selectedNews.sector}`}
                    size="small"
                    color={selectedNews.rank === 1 ? 'warning' : 'primary'}
                    variant="outlined"
                  />
                  <Chip
                    label={selectedNews.sentiment}
                    size="small"
                    color={getSentimentColor(selectedNews.sentiment)}
                    sx={{ fontWeight: 700 }}
                  />
                </Stack>
                {selectedNews.source && (
                  <Typography variant="caption" color="text.secondary" fontWeight={600}>
                    {selectedNews.source}
                  </Typography>
                )}
              </Stack>
              <Typography variant="h6" fontWeight={700} lineHeight={1.3}>
                {selectedNews.title}
              </Typography>
            </DialogTitle>
            <DialogContent dividers>
              <Typography variant="body1" color="text.primary" sx={{ lineHeight: 1.7, mb: 2 }}>
                {selectedNews.fullContent || selectedNews.summary}
              </Typography>
              {selectedNews.timestamp && (
                <Typography variant="caption" color="text.secondary" display="block">
                  Published: {selectedNews.timestamp}
                </Typography>
              )}
            </DialogContent>
            <DialogActions sx={{ px: 3, py: 2, justifyContent: 'space-between' }}>
              <Button onClick={() => setSelectedNews(null)}>Close</Button>
              {selectedNews.link && (
                <Button
                  variant="contained"
                  endIcon={<OpenInNewIcon fontSize="small" />}
                  component="a"
                  href={selectedNews.link}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Read Full Article
                </Button>
              )}
            </DialogActions>
          </>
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

