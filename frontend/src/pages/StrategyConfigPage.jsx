import React, { useState, useEffect } from 'react';
import {
  Box, Grid, Paper, Typography, Slider, Switch, FormControlLabel,
  Button, Alert, Divider, TextField, Snackbar
} from '@mui/material';
import SaveIcon from '@mui/icons-material/Save';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import { discoveryApi } from '../api/client';
import { ThemeMenu } from '../components/ThemeMenu';

const DEFAULT_WEIGHTS = {
  trend: 0.25,
  momentum: 0.20,
  volume: 0.15,
  liquidity: 0.15,
  breakout: 0.15,
  volatility_suitability: 0.10,
};

export const StrategyConfigPage = ({ themeMode, onChangeTheme }) => {
  const [weights, setWeights] = useState(DEFAULT_WEIGHTS);
  const [minTurnoverCr, setMinTurnoverCr] = useState(1.0);
  const [isEnabled, setIsEnabled] = useState(true);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    discoveryApi.getConfig().then((cfg) => {
      if (cfg?.weights) setWeights(cfg.weights);
      if (cfg?.thresholds?.min_turnover_cr) setMinTurnoverCr(cfg.thresholds.min_turnover_cr);
      if (cfg?.is_enabled !== undefined) setIsEnabled(cfg.is_enabled);
    }).catch(() => {});
  }, []);

  const handleSliderChange = (name, val) => {
    setWeights((prev) => ({
      ...prev,
      [name]: val / 100.0,
    }));
  };

  const totalWeightPercent = Math.round(
    Object.values(weights).reduce((acc, curr) => acc + (curr * 100), 0)
  );

  const handleSave = async () => {
    setLoading(true);
    try {
      await discoveryApi.updateConfig({
        weights: weights,
        thresholds: { min_turnover_cr: minTurnoverCr },
        is_enabled: isEnabled,
      });
      setMessage('Strategy configuration saved and updated successfully!');
    } catch (err) {
      setMessage(`Failed to update config: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleResetDefaults = () => {
    setWeights(DEFAULT_WEIGHTS);
    setMinTurnoverCr(1.0);
    setMessage('Restored default quantitative weights.');
  };

  return (
    <Box sx={{ p: { xs: 1.5, sm: 3 }, maxWidth: 900, mx: 'auto' }}>
      <Paper sx={{ p: { xs: 2, sm: 2.5 }, mb: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5, borderRadius: 2 }}>
        <Box>
          <Typography variant="subtitle1" fontWeight={700}>Appearance &amp; Theme</Typography>
          <Typography variant="body2" color="text.secondary">Switch between Midnight, White Creamy, and Dark Mode</Typography>
        </Box>
        <ThemeMenu themeMode={themeMode} onChangeTheme={onChangeTheme} />
      </Paper>
      <Box sx={{ mb: 3 }}>
        <Typography variant="h5" sx={{ fontWeight: 700, mb: 0.5 }}>
          Strategy & Scoring Configuration
        </Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          Adjust multi-factor weights and screening threshold filters without modifying source code
        </Typography>
      </Box>

      <Paper sx={{ p: 3, mb: 3 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Typography variant="h6" sx={{ fontWeight: 600 }}>Active Discovery Strategy</Typography>
          <FormControlLabel
            control={
              <Switch
                checked={isEnabled}
                onChange={(e) => setIsEnabled(e.target.checked)}
                color="primary"
              />
            }
            label={isEnabled ? 'Enabled' : 'Disabled'}
          />
        </Box>

        <Divider sx={{ my: 2 }} />

        {/* Weights Sliders */}
        <Box sx={{ mb: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>Scoring Factor Weights</Typography>
          <Typography variant="body2" sx={{ color: totalWeightPercent === 100 ? 'primary.main' : 'warning.main', fontWeight: 700 }}>
            Total Weight: {totalWeightPercent}% {totalWeightPercent !== 100 && '(Will normalize automatically)'}
          </Typography>
        </Box>

        <Grid container spacing={3}>
          <Grid item xs={12} sm={6}>
            <Typography variant="body2" sx={{ mb: 1 }}>Trend Alignment Weight: {Math.round(weights.trend * 100)}%</Typography>
            <Slider
              value={Math.round(weights.trend * 100)}
              onChange={(e, val) => handleSliderChange('trend', val)}
              min={0}
              max={50}
              valueLabelDisplay="auto"
            />
          </Grid>

          <Grid item xs={12} sm={6}>
            <Typography variant="body2" sx={{ mb: 1 }}>Momentum (RSI/MACD) Weight: {Math.round(weights.momentum * 100)}%</Typography>
            <Slider
              value={Math.round(weights.momentum * 100)}
              onChange={(e, val) => handleSliderChange('momentum', val)}
              min={0}
              max={50}
              valueLabelDisplay="auto"
            />
          </Grid>

          <Grid item xs={12} sm={6}>
            <Typography variant="body2" sx={{ mb: 1 }}>Volume Baseline (RVOL) Weight: {Math.round(weights.volume * 100)}%</Typography>
            <Slider
              value={Math.round(weights.volume * 100)}
              onChange={(e, val) => handleSliderChange('volume', val)}
              min={0}
              max={50}
              valueLabelDisplay="auto"
            />
          </Grid>

          <Grid item xs={12} sm={6}>
            <Typography variant="body2" sx={{ mb: 1 }}>Liquidity Capacity Weight: {Math.round(weights.liquidity * 100)}%</Typography>
            <Slider
              value={Math.round(weights.liquidity * 100)}
              onChange={(e, val) => handleSliderChange('liquidity', val)}
              min={0}
              max={50}
              valueLabelDisplay="auto"
            />
          </Grid>

          <Grid item xs={12} sm={6}>
            <Typography variant="body2" sx={{ mb: 1 }}>Breakout Level Clearance Weight: {Math.round(weights.breakout * 100)}%</Typography>
            <Slider
              value={Math.round(weights.breakout * 100)}
              onChange={(e, val) => handleSliderChange('breakout', val)}
              min={0}
              max={50}
              valueLabelDisplay="auto"
            />
          </Grid>

          <Grid item xs={12} sm={6}>
            <Typography variant="body2" sx={{ mb: 1 }}>Volatility Suitability Weight: {Math.round((weights.volatility_suitability || 0.1) * 100)}%</Typography>
            <Slider
              value={Math.round((weights.volatility_suitability || 0.1) * 100)}
              onChange={(e, val) => handleSliderChange('volatility_suitability', val)}
              min={0}
              max={40}
              valueLabelDisplay="auto"
            />
          </Grid>
        </Grid>

        <Divider sx={{ my: 3 }} />

        {/* Liquidity Threshold */}
        <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1.5 }}>
          Liquidity Filtering Threshold
        </Typography>
        <Box sx={{ maxWidth: 320 }}>
          <TextField
            label="Minimum Daily Turnover (INR Crores)"
            type="number"
            size="small"
            value={minTurnoverCr}
            onChange={(e) => setMinTurnoverCr(parseFloat(e.target.value) || 0)}
            fullWidth
            helperText="Stocks below this 20-day turnover are disqualified for high slippage"
          />
        </Box>

        <Divider sx={{ my: 3 }} />

        {/* Buttons */}
        <Box sx={{ display: 'flex', gap: 2 }}>
          <Button
            variant="contained"
            color="primary"
            startIcon={<SaveIcon />}
            onClick={handleSave}
            disabled={loading}
          >
            Save Configuration
          </Button>

          <Button
            variant="outlined"
            startIcon={<RestartAltIcon />}
            onClick={handleResetDefaults}
          >
            Restore Defaults
          </Button>
        </Box>
      </Paper>

      <Snackbar
        open={Boolean(message)}
        autoHideDuration={4000}
        onClose={() => setMessage(null)}
        message={message}
      />
    </Box>
  );
};

