import React, { useState, useEffect } from 'react';
import {
  Dialog, DialogTitle, DialogContent, DialogActions, Button,
  Grid, Typography, TextField, Box, Alert, Slider, Divider
} from '@mui/material';
import TuneIcon from '@mui/icons-material/Tune';
import SaveIcon from '@mui/icons-material/Save';

export const WeightsConfigModal = ({ open, onClose, currentConfig, onSave }) => {
  const [techWeight, setTechWeight] = useState(30);
  const [fundWeight, setFundWeight] = useState(30);
  const [newsWeight, setNewsWeight] = useState(20);
  const [ownWeight, setOwnWeight] = useState(20);
  const [bullishThreshold, setBullishThreshold] = useState(65);
  const [bearishThreshold, setBearishThreshold] = useState(40);
  const [minConfidence, setMinConfidence] = useState(40);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (currentConfig) {
      setTechWeight(Math.round((currentConfig.technical_weight || 0.3) * 100));
      setFundWeight(Math.round((currentConfig.fundamental_weight || 0.3) * 100));
      setNewsWeight(Math.round((currentConfig.news_weight || 0.2) * 100));
      setOwnWeight(Math.round((currentConfig.ownership_weight || 0.2) * 100));
      setBullishThreshold(currentConfig.bullish_threshold || 65);
      setBearishThreshold(currentConfig.bearish_threshold || 40);
      setMinConfidence(currentConfig.min_confidence_threshold || 40);
    }
  }, [currentConfig, open]);

  const totalWeight = techWeight + fundWeight + newsWeight + ownWeight;
  const isSumValid = totalWeight === 100;

  const handleSave = async () => {
    if (!isSumValid) {
      setError(`Active weights must sum to exactly 100% (currently ${totalWeight}%).`);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave({
        technical_weight: techWeight / 100.0,
        fundamental_weight: fundWeight / 100.0,
        news_weight: newsWeight / 100.0,
        ownership_weight: ownWeight / 100.0,
        sector_weight: 0.0,
        bullish_threshold: Number(bullishThreshold),
        bearish_threshold: Number(bearishThreshold),
        min_confidence_threshold: Number(minConfidence)
      });
      onClose();
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'Failed to update scoring configuration.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <TuneIcon sx={{ color: '#8b5cf6' }} />
        Configure Opportunity Engine Scoring Weights
      </DialogTitle>
      <DialogContent dividers>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Adjust the relative importance of each research dimension. Weights are dynamically renormalised when a dimension has missing data, but configured active weights must sum to 100%.
        </Typography>

        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

        {/* Weights Sliders */}
        <Box sx={{ mb: 3 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
            <Typography variant="caption" fontWeight={600}>Technical Analysis Weight</Typography>
            <Typography variant="caption" fontWeight={700} color="#38bdf8">{techWeight}%</Typography>
          </Box>
          <Slider
            value={techWeight}
            onChange={(e, val) => setTechWeight(val)}
            min={0}
            max={100}
            step={5}
            sx={{ color: '#38bdf8' }}
          />

          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5, mt: 1 }}>
            <Typography variant="caption" fontWeight={600}>Fundamental Analysis Weight</Typography>
            <Typography variant="caption" fontWeight={700} color="#10b981">{fundWeight}%</Typography>
          </Box>
          <Slider
            value={fundWeight}
            onChange={(e, val) => setFundWeight(val)}
            min={0}
            max={100}
            step={5}
            sx={{ color: '#10b981' }}
          />

          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5, mt: 1 }}>
            <Typography variant="caption" fontWeight={600}>News & Catalysts Weight</Typography>
            <Typography variant="caption" fontWeight={700} color="#f59e0b">{newsWeight}%</Typography>
          </Box>
          <Slider
            value={newsWeight}
            onChange={(e, val) => setNewsWeight(val)}
            min={0}
            max={100}
            step={5}
            sx={{ color: '#f59e0b' }}
          />

          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5, mt: 1 }}>
            <Typography variant="caption" fontWeight={600}>Ownership & Institutional Weight</Typography>
            <Typography variant="caption" fontWeight={700} color="#8b5cf6">{ownWeight}%</Typography>
          </Box>
          <Slider
            value={ownWeight}
            onChange={(e, val) => setOwnWeight(val)}
            min={0}
            max={100}
            step={5}
            sx={{ color: '#8b5cf6' }}
          />

          <Box sx={{ p: 1.5, borderRadius: 1.5, bgcolor: isSumValid ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)', border: '1px solid', borderColor: isSumValid ? '#10b981' : '#ef4444', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography variant="caption" fontWeight={700}>Total Weight Sum:</Typography>
            <Typography variant="body2" fontWeight={800} color={isSumValid ? '#10b981' : '#ef4444'}>
              {totalWeight}% {isSumValid ? '✓ Valid' : '(Must equal 100%)'}
            </Typography>
          </Box>
        </Box>

        <Divider sx={{ my: 2 }} />

        {/* Opportunity Thresholds */}
        <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5 }}>
          Classification & Confidence Thresholds
        </Typography>

        <Grid container spacing={2}>
          <Grid item xs={4}>
            <TextField
              size="small"
              label="Bullish Threshold"
              type="number"
              value={bullishThreshold}
              onChange={(e) => setBullishThreshold(e.target.value)}
              helperText="Min score (e.g. 65)"
            />
          </Grid>
          <Grid item xs={4}>
            <TextField
              size="small"
              label="Bearish Threshold"
              type="number"
              value={bearishThreshold}
              onChange={(e) => setBearishThreshold(e.target.value)}
              helperText="Max score (e.g. 40)"
            />
          </Grid>
          <Grid item xs={4}>
            <TextField
              size="small"
              label="Min Confidence %"
              type="number"
              value={minConfidence}
              onChange={(e) => setMinConfidence(e.target.value)}
              helperText="Data requirement (e.g. 40)"
            />
          </Grid>
        </Grid>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant="contained"
          startIcon={<SaveIcon />}
          onClick={handleSave}
          disabled={!isSumValid || saving}
        >
          {saving ? 'Saving...' : 'Apply Weights'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default WeightsConfigModal;

