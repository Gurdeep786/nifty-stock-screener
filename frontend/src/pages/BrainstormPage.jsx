import React, { useMemo, useState } from 'react';
import {
  Box,
  Button,
  Checkbox,
  Chip,
  Grid,
  InputAdornment,
  Link,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import LightbulbIcon from '@mui/icons-material/Lightbulb';
import ChecklistIcon from '@mui/icons-material/Checklist';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import ShowChartIcon from '@mui/icons-material/ShowChart';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import RestartAltIcon from '@mui/icons-material/RestartAlt';

import manasRaw from '../resources/brainstorm/manas_arora_guidelines.txt?raw';
import growwRaw from '../resources/brainstorm/groww_momentum_method.txt?raw';
import indicatorsData from '../resources/brainstorm/chart_indicators.json';

const CHECKED_KEY_MANAS = 'pulsescan_brainstorm_checked_manas_v1';
const CHECKED_KEY_GROWW = 'pulsescan_brainstorm_checked_groww_v1';

const parseChecklistTxt = (rawText) => {
  const lines = String(rawText || '').split(/\r?\n/);
  const items = [];
  for (const line of lines) {
    const match = line.match(/^\s*(\d+)\.\s+(.*)$/);
    if (match) {
      items.push({ num: Number(match[1]), text: match[2].trim() });
    }
  }
  return items;
};

const loadChecked = (key) => {
  try {
    const raw = localStorage.getItem(key);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
};

export const BrainstormPage = () => {
  const [section, setSection] = useState('manas'); // 'manas' | 'groww' | 'indicators'
  const [search, setSearch] = useState('');
  const [indicatorCat, setIndicatorCat] = useState('All');
  const [checkedManas, setCheckedManas] = useState(() => loadChecked(CHECKED_KEY_MANAS));
  const [checkedGroww, setCheckedGroww] = useState(() => loadChecked(CHECKED_KEY_GROWW));

  const manasItems = useMemo(() => parseChecklistTxt(manasRaw), []);
  const growwItems = useMemo(() => parseChecklistTxt(growwRaw), []);

  const toggleCheck = (listType, num) => {
    const isManas = listType === 'manas';
    const setter = isManas ? setCheckedManas : setCheckedGroww;
    const key = isManas ? CHECKED_KEY_MANAS : CHECKED_KEY_GROWW;
    setter((prev) => {
      const next = prev.includes(num) ? prev.filter((n) => n !== num) : [...prev, num];
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const resetChecks = (listType) => {
    const isManas = listType === 'manas';
    const setter = isManas ? setCheckedManas : setCheckedGroww;
    const key = isManas ? CHECKED_KEY_MANAS : CHECKED_KEY_GROWW;
    setter([]);
    try {
      localStorage.removeItem(key);
    } catch {
      // ignore
    }
  };

  const q = search.trim().toLowerCase();

  const filteredManas = useMemo(
    () => (q ? manasItems.filter((i) => i.text.toLowerCase().includes(q) || String(i.num).includes(q)) : manasItems),
    [manasItems, q]
  );

  const filteredGroww = useMemo(
    () => (q ? growwItems.filter((i) => i.text.toLowerCase().includes(q) || String(i.num).includes(q)) : growwItems),
    [growwItems, q]
  );

  const indicatorCategories = useMemo(
    () => ['All', ...Array.from(new Set(indicatorsData.map((d) => d.category)))],
    []
  );

  const filteredIndicators = useMemo(
    () =>
      indicatorsData.filter((ind) => {
        if (indicatorCat !== 'All' && ind.category !== indicatorCat) return false;
        if (!q) return true;
        return (
          ind.name.toLowerCase().includes(q) ||
          ind.whatItDoes.toLowerCase().includes(q) ||
          ind.howToRead.toLowerCase().includes(q) ||
          ind.example.toLowerCase().includes(q)
        );
      }),
    [indicatorCat, q]
  );

  return (
    <Box sx={{ p: { xs: 1.5, sm: 2.5 }, maxWidth: 1440, mx: 'auto' }}>
      {/* Header */}
      <Paper
        sx={{
          p: { xs: 1.75, sm: 2.25 },
          mb: 2,
          borderRadius: 2.5,
          background: 'linear-gradient(135deg, rgba(11,18,34,0.96) 0%, rgba(15,23,42,0.92) 60%, rgba(6,78,59,0.22) 100%)',
          border: '1px solid rgba(56, 189, 248, 0.2)',
        }}
      >
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: { xs: 'flex-start', md: 'center' }, flexDirection: { xs: 'column', md: 'row' }, gap: 1.5 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
            <Box
              sx={{
                width: 42,
                height: 42,
                borderRadius: 2,
                bgcolor: 'rgba(251, 191, 36, 0.14)',
                border: '1px solid rgba(251, 191, 36, 0.35)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <LightbulbIcon sx={{ color: '#FBBF24', fontSize: 24 }} />
            </Box>
            <Box>
              <Typography variant="h5" sx={{ fontWeight: 800, color: '#F8FAFC', fontSize: { xs: '1.15rem', sm: '1.35rem' } }}>
                Brainstorm &amp; Trading Playbook
              </Typography>
              <Typography variant="caption" sx={{ color: '#94A3B8', fontSize: '0.8rem' }}>
                One-line swing entry rules &amp; plain-English guide to every indicator on our chart
              </Typography>
            </Box>
          </Box>

          <TextField
            size="small"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search rules or indicators..."
            sx={{
              width: { xs: '100%', md: 280 },
              '& .MuiOutlinedInput-root': {
                borderRadius: 2,
                bgcolor: 'rgba(6, 10, 20, 0.7)',
                fontSize: '0.84rem',
              },
            }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon sx={{ fontSize: 18, color: '#64748B' }} />
                </InputAdornment>
              ),
            }}
          />
        </Box>

        {/* Section Switcher Pills */}
        <Stack direction="row" spacing={1} sx={{ mt: 2, flexWrap: 'wrap', gap: 1 }}>
          <Button
            size="small"
            startIcon={<ChecklistIcon sx={{ fontSize: 17 }} />}
            onClick={() => setSection('manas')}
            sx={{
              textTransform: 'none',
              fontWeight: 700,
              fontSize: '0.8rem',
              px: 1.5,
              py: 0.6,
              borderRadius: 2,
              color: section === 'manas' ? '#052E16' : '#CBD5E1',
              bgcolor: section === 'manas' ? '#00E5A3' : 'rgba(15, 23, 42, 0.7)',
              border: section === 'manas' ? '1px solid #00E5A3' : '1px solid rgba(148,163,184,0.2)',
              '&:hover': { bgcolor: section === 'manas' ? '#34D399' : 'rgba(56,189,248,0.12)' },
            }}
          >
            Manas Arora Guidelines ({manasItems.length})
          </Button>

          <Button
            size="small"
            startIcon={<TrendingUpIcon sx={{ fontSize: 17 }} />}
            onClick={() => setSection('groww')}
            sx={{
              textTransform: 'none',
              fontWeight: 700,
              fontSize: '0.8rem',
              px: 1.5,
              py: 0.6,
              borderRadius: 2,
              color: section === 'groww' ? '#082F49' : '#CBD5E1',
              bgcolor: section === 'groww' ? '#38BDF8' : 'rgba(15, 23, 42, 0.7)',
              border: section === 'groww' ? '1px solid #38BDF8' : '1px solid rgba(148,163,184,0.2)',
              '&:hover': { bgcolor: section === 'groww' ? '#7DD3FC' : 'rgba(56,189,248,0.12)' },
            }}
          >
            Groww Momentum Method ({growwItems.length})
          </Button>

          <Button
            size="small"
            startIcon={<ShowChartIcon sx={{ fontSize: 17 }} />}
            onClick={() => setSection('indicators')}
            sx={{
              textTransform: 'none',
              fontWeight: 700,
              fontSize: '0.8rem',
              px: 1.5,
              py: 0.6,
              borderRadius: 2,
              color: section === 'indicators' ? '#1E1B4B' : '#CBD5E1',
              bgcolor: section === 'indicators' ? '#A78BFA' : 'rgba(15, 23, 42, 0.7)',
              border: section === 'indicators' ? '1px solid #A78BFA' : '1px solid rgba(148,163,184,0.2)',
              '&:hover': { bgcolor: section === 'indicators' ? '#C4B5FD' : 'rgba(167,139,250,0.14)' },
            }}
          >
            Indicators ({indicatorsData.length})
          </Button>
        </Stack>
      </Paper>

      {/* SECTION 1: MANAS ARORA GUIDELINES (EXACT 60 ONE-LINERS) */}
      {section === 'manas' && (
        <Paper
          sx={{
            p: { xs: 1.5, sm: 2 },
            borderRadius: 2.5,
            bgcolor: 'rgba(11, 18, 34, 0.92)',
            border: '1px solid rgba(0, 229, 163, 0.2)',
          }}
        >
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1, mb: 1.5 }}>
            <Box>
              <Typography variant="subtitle1" sx={{ fontWeight: 800, color: '#00E5A3' }}>
                Manas Arora Guidelines — Complete 60-Point One-Line Checklist
              </Typography>
              <Typography variant="caption" sx={{ color: '#94A3B8' }}>
                Source: Swing Trading Roadmap (18 Videos) — Trading with Groww • Tick points while reviewing a chart (auto-saved)
              </Typography>
            </Box>
            <Stack direction="row" spacing={1} alignItems="center">
              <Chip
                size="small"
                label={`${checkedManas.length} / ${manasItems.length} Checked`}
                sx={{
                  fontWeight: 700,
                  fontSize: '0.72rem',
                  bgcolor: 'rgba(0, 229, 163, 0.14)',
                  color: '#00E5A3',
                  border: '1px solid rgba(0, 229, 163, 0.35)',
                }}
              />
              {checkedManas.length > 0 && (
                <Button
                  size="small"
                  startIcon={<RestartAltIcon sx={{ fontSize: 15 }} />}
                  onClick={() => resetChecks('manas')}
                  sx={{ textTransform: 'none', fontSize: '0.72rem', color: '#94A3B8' }}
                >
                  Clear
                </Button>
              )}
            </Stack>
          </Box>

          <Grid container spacing={1}>
            {filteredManas.map((item) => {
              const checked = checkedManas.includes(item.num);
              return (
                <Grid item xs={12} md={6} key={`manas-${item.num}`}>
                  <Box
                    onClick={() => toggleCheck('manas', item.num)}
                    sx={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 0.75,
                      px: 1.1,
                      py: 0.75,
                      borderRadius: 1.5,
                      cursor: 'pointer',
                      bgcolor: checked ? 'rgba(0, 229, 163, 0.08)' : 'rgba(15, 23, 42, 0.65)',
                      border: checked ? '1px solid rgba(0, 229, 163, 0.4)' : '1px solid rgba(148, 163, 184, 0.12)',
                      '&:hover': {
                        bgcolor: checked ? 'rgba(0, 229, 163, 0.12)' : 'rgba(56, 189, 248, 0.08)',
                      },
                    }}
                  >
                    <Checkbox
                      size="small"
                      checked={checked}
                      sx={{ p: 0.15, mt: 0.1, color: '#475569', '&.Mui-checked': { color: '#00E5A3' } }}
                    />
                    <Chip
                      size="small"
                      label={item.num}
                      sx={{
                        height: 20,
                        minWidth: 28,
                        mt: 0.05,
                        fontSize: '0.68rem',
                        fontWeight: 800,
                        bgcolor: checked ? 'rgba(0, 229, 163, 0.22)' : 'rgba(56, 189, 248, 0.14)',
                        color: checked ? '#00E5A3' : '#38BDF8',
                      }}
                    />
                    <Typography
                      variant="body2"
                      sx={{
                        fontSize: '0.82rem',
                        lineHeight: 1.4,
                        color: checked ? '#E2E8F0' : '#CBD5E1',
                        fontWeight: checked ? 600 : 400,
                      }}
                    >
                      {item.text}
                    </Typography>
                  </Box>
                </Grid>
              );
            })}
            {!filteredManas.length && (
              <Grid item xs={12}>
                <Typography variant="body2" sx={{ color: '#64748B', textAlign: 'center', py: 3 }}>
                  No guideline matches &ldquo;{search}&rdquo;.
                </Typography>
              </Grid>
            )}
          </Grid>
        </Paper>
      )}

      {/* SECTION 2: GROWW MOMENTUM METHOD (ONE-LINERS) */}
      {section === 'groww' && (
        <Paper
          sx={{
            p: { xs: 1.5, sm: 2 },
            borderRadius: 2.5,
            bgcolor: 'rgba(11, 18, 34, 0.92)',
            border: '1px solid rgba(56, 189, 248, 0.24)',
          }}
        >
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1, mb: 1.5 }}>
            <Box>
              <Typography variant="subtitle1" sx={{ fontWeight: 800, color: '#38BDF8' }}>
                Groww Momentum Stock Method — One-Line Checklist
              </Typography>
              <Typography variant="caption" sx={{ color: '#94A3B8', display: 'inline-flex', alignItems: 'center', gap: 0.5, flexWrap: 'wrap' }}>
                Source: How to Find Momentum Stocks? (Complete Guide) •{' '}
                <Link
                  href="https://youtu.be/iwih1usQVXI"
                  target="_blank"
                  rel="noopener noreferrer"
                  sx={{ color: '#38BDF8', display: 'inline-flex', alignItems: 'center', gap: 0.3, fontWeight: 700 }}
                >
                  Watch Video <OpenInNewIcon sx={{ fontSize: 13 }} />
                </Link>
              </Typography>
            </Box>
            <Stack direction="row" spacing={1} alignItems="center">
              <Chip
                size="small"
                label={`${checkedGroww.length} / ${growwItems.length} Checked`}
                sx={{
                  fontWeight: 700,
                  fontSize: '0.72rem',
                  bgcolor: 'rgba(56, 189, 248, 0.14)',
                  color: '#38BDF8',
                  border: '1px solid rgba(56, 189, 248, 0.35)',
                }}
              />
              {checkedGroww.length > 0 && (
                <Button
                  size="small"
                  startIcon={<RestartAltIcon sx={{ fontSize: 15 }} />}
                  onClick={() => resetChecks('groww')}
                  sx={{ textTransform: 'none', fontSize: '0.72rem', color: '#94A3B8' }}
                >
                  Clear
                </Button>
              )}
            </Stack>
          </Box>

          <Grid container spacing={1}>
            {filteredGroww.map((item) => {
              const checked = checkedGroww.includes(item.num);
              return (
                <Grid item xs={12} md={6} key={`groww-${item.num}`}>
                  <Box
                    onClick={() => toggleCheck('groww', item.num)}
                    sx={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 0.75,
                      px: 1.1,
                      py: 0.85,
                      borderRadius: 1.5,
                      cursor: 'pointer',
                      bgcolor: checked ? 'rgba(56, 189, 248, 0.09)' : 'rgba(15, 23, 42, 0.65)',
                      border: checked ? '1px solid rgba(56, 189, 248, 0.42)' : '1px solid rgba(148, 163, 184, 0.12)',
                      '&:hover': { bgcolor: 'rgba(56, 189, 248, 0.1)' },
                    }}
                  >
                    <Checkbox
                      size="small"
                      checked={checked}
                      sx={{ p: 0.15, mt: 0.1, color: '#475569', '&.Mui-checked': { color: '#38BDF8' } }}
                    />
                    <Chip
                      size="small"
                      label={item.num}
                      sx={{
                        height: 20,
                        minWidth: 28,
                        mt: 0.05,
                        fontSize: '0.68rem',
                        fontWeight: 800,
                        bgcolor: checked ? 'rgba(56, 189, 248, 0.25)' : 'rgba(148, 163, 184, 0.14)',
                        color: checked ? '#7DD3FC' : '#CBD5E1',
                      }}
                    />
                    <Typography
                      variant="body2"
                      sx={{
                        fontSize: '0.83rem',
                        lineHeight: 1.4,
                        color: checked ? '#F8FAFC' : '#CBD5E1',
                        fontWeight: checked ? 600 : 400,
                      }}
                    >
                      {item.text}
                    </Typography>
                  </Box>
                </Grid>
              );
            })}
          </Grid>
        </Paper>
      )}

      {/* SECTION 3: CHART INDICATORS GUIDE */}
      {section === 'indicators' && (
        <Box>
          <Stack direction="row" spacing={0.75} sx={{ mb: 1.5, flexWrap: 'wrap', gap: 0.75 }}>
            {indicatorCategories.map((cat) => (
              <Chip
                key={cat}
                clickable
                size="small"
                label={cat}
                onClick={() => setIndicatorCat(cat)}
                sx={{
                  fontWeight: 700,
                  fontSize: '0.74rem',
                  bgcolor: indicatorCat === cat ? 'rgba(167, 139, 250, 0.22)' : 'rgba(15, 23, 42, 0.75)',
                  color: indicatorCat === cat ? '#C4B5FD' : '#94A3B8',
                  border: indicatorCat === cat ? '1px solid rgba(167, 139, 250, 0.55)' : '1px solid rgba(148, 163, 184, 0.18)',
                }}
              />
            ))}
          </Stack>

          <Grid container spacing={1.5}>
            {filteredIndicators.map((ind) => (
              <Grid item xs={12} md={6} key={ind.key}>
                <Paper
                  sx={{
                    p: 1.75,
                    height: '100%',
                    borderRadius: 2.25,
                    bgcolor: 'rgba(11, 18, 34, 0.94)',
                    border: `1px solid ${ind.color}40`,
                    borderTop: `3px solid ${ind.color}`,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 1,
                  }}
                >
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.9 }}>
                      <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: ind.color, flexShrink: 0 }} />
                      <Typography variant="subtitle1" sx={{ fontWeight: 800, color: '#F8FAFC', fontSize: '0.98rem' }}>
                        {ind.name}
                      </Typography>
                    </Box>
                    <Stack direction="row" spacing={0.6}>
                      <Chip
                        size="small"
                        label={ind.shortTag}
                        sx={{ height: 20, fontSize: '0.66rem', fontWeight: 700, bgcolor: `${ind.color}1C`, color: ind.color, border: `1px solid ${ind.color}4D` }}
                      />
                      <Chip
                        size="small"
                        label={ind.category}
                        sx={{ height: 20, fontSize: '0.65rem', fontWeight: 600, bgcolor: 'rgba(148,163,184,0.12)', color: '#94A3B8' }}
                      />
                    </Stack>
                  </Box>

                  <Box sx={{ fontSize: '0.82rem', color: '#CBD5E1', lineHeight: 1.48 }}>
                    <strong style={{ color: '#F8FAFC' }}>What it does:</strong> {ind.whatItDoes}
                  </Box>
                  <Box sx={{ fontSize: '0.82rem', color: '#CBD5E1', lineHeight: 1.48 }}>
                    <strong style={{ color: '#F8FAFC' }}>How to read:</strong> {ind.howToRead}
                  </Box>

                  <Box
                    sx={{
                      px: 1.1,
                      py: 0.65,
                      borderRadius: 1.25,
                      bgcolor: `${ind.color}12`,
                      border: `1px solid ${ind.color}33`,
                      fontSize: '0.76rem',
                      color: '#E2E8F0',
                      fontWeight: 600,
                    }}
                  >
                    Levels: {ind.levels}
                  </Box>

                  <Box
                    sx={{
                      px: 1.1,
                      py: 0.75,
                      borderRadius: 1.25,
                      bgcolor: 'rgba(15, 23, 42, 0.75)',
                      borderLeft: '3px solid #38BDF8',
                      fontSize: '0.78rem',
                      color: '#CBD5E1',
                      lineHeight: 1.45,
                    }}
                  >
                    <strong style={{ color: '#38BDF8' }}>Simple Example:</strong> {ind.example}
                  </Box>

                  <Box sx={{ mt: 'auto', pt: 0.5, fontSize: '0.76rem', color: '#00E5A3', fontWeight: 600 }}>
                    💡 Tip: {ind.swingTip}
                  </Box>
                </Paper>
              </Grid>
            ))}
          </Grid>
        </Box>
      )}
    </Box>
  );
};

export default BrainstormPage;

