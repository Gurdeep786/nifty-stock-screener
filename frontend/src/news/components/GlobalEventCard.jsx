import React, { useState } from 'react';
import {
  Paper, Box, Typography, Chip, Grid, Collapse, Button,
  Divider, Stack, Link
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import PublicIcon from '@mui/icons-material/Public';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';

export const GlobalEventCard = ({ event, onSelectStock }) => {
  const [expanded, setExpanded] = useState(false);

  if (!event) return null;

  const isPos = event.impact_direction.includes('POSITIVE');
  const isNeg = event.impact_direction.includes('NEGATIVE');
  const dirColor = isPos ? '#10b981' : (isNeg ? '#ef4444' : '#f59e0b');

  return (
    <Paper
      variant="outlined"
      sx={{
        p: 2.5,
        mb: 2.5,
        bgcolor: 'background.paper',
        borderRadius: 2,
        borderColor: 'rgba(255, 255, 255, 0.08)'
      }}
    >
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 1.5, mb: 1.5 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <PublicIcon sx={{ color: 'primary.main', fontSize: 24 }} />
          <Box>
            <Typography variant="h6" fontWeight={700} sx={{ fontSize: '1rem', lineHeight: 1.2 }}>
              {event.title}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Category: <strong>{event.category.replace('_', ' ')}</strong> • Date: <strong>{event.event_date}</strong>
            </Typography>
          </Box>
        </Box>

        <Stack direction="row" spacing={1}>
          <Chip
            label={event.impact_direction}
            size="small"
            sx={{
              fontWeight: 700,
              color: dirColor,
              bgcolor: `${dirColor}15`,
              border: `1px solid ${dirColor}40`
            }}
          />
          <Chip
            label={`Horizon: ${event.impact_horizon}`}
            size="small"
            variant="outlined"
            sx={{ fontSize: '0.8rem' }}
          />
        </Stack>
      </Box>

      {/* 1. What Happened & 2. Why it matters */}
      <Typography variant="body2" sx={{ mb: 1.5, color: 'text.secondary', lineHeight: 1.5, fontSize: '0.925rem' }}>
        <strong>1. What Happened:</strong> {event.what_happened}
      </Typography>

      <Typography variant="body2" sx={{ mb: 2, color: 'text.secondary', lineHeight: 1.5, fontSize: '0.925rem' }}>
        <strong>2. Why it Matters:</strong> {event.why_it_matters}
      </Typography>

      {/* 3. Affected Sectors & 4. Affected Indian Companies preview */}
      <Grid container spacing={2} sx={{ mb: 1.5 }}>
        <Grid item xs={12} md={6}>
          <Typography variant="caption" fontWeight={700} color="primary.main" sx={{ display: 'block', mb: 0.5, fontSize: '0.85rem' }}>
            3. Affected Indian Sectors:
          </Typography>
          <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
            {event.affected_sectors && event.affected_sectors.map((s, idx) => (
              <Chip
                key={idx}
                label={`${s.sector} (${s.impact})`}
                size="small"
                sx={{
                  fontSize: '0.78rem',
                  height: 24,
                  bgcolor: s.impact === 'POSITIVE' ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                  color: s.impact === 'POSITIVE' ? '#10b981' : '#ef4444'
                }}
              />
            ))}
          </Stack>
        </Grid>

        <Grid item xs={12} md={6}>
          <Typography variant="caption" fontWeight={700} color="primary.main" sx={{ display: 'block', mb: 0.5, fontSize: '0.85rem' }}>
            4. Affected Indian Companies:
          </Typography>
          <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
            {event.affected_companies && event.affected_companies.map((c, idx) => (
              <Chip
                key={idx}
                label={`${c.symbol} (${c.impact})`}
                size="small"
                onClick={() => onSelectStock && onSelectStock(c.symbol)}
                sx={{
                  fontSize: '0.78rem',
                  height: 24,
                  cursor: onSelectStock ? 'pointer' : 'default',
                  fontWeight: 700,
                  bgcolor: c.impact === 'POSITIVE' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                  color: c.impact === 'POSITIVE' ? '#10b981' : '#ef4444'
                }}
              />
            ))}
          </Stack>
        </Grid>
      </Grid>

      {/* Accordion Toggle for Deep Analysis (Evidence, Uncertainties, Sources) */}
      <Button
        size="small"
        endIcon={expanded ? <ExpandLessIcon /> : <ExpandMoreIcon />}
        onClick={() => setExpanded(!expanded)}
        sx={{ textTransform: 'none', fontSize: '0.85rem', p: 0, mt: 0.5 }}
      >
        {expanded ? 'Hide Deep Impact Analysis' : 'View Evidence & Uncertainties (Points 7 & 8)'}
      </Button>

      <Collapse in={expanded} timeout="auto" unmountOnExit>
        <Box sx={{ mt: 2, pt: 2, borderTop: '1px solid rgba(255, 255, 255, 0.06)' }}>
          <Grid container spacing={2}>
            <Grid item xs={12} md={6}>
              <Paper variant="outlined" sx={{ p: 1.5, bgcolor: 'rgba(255, 255, 255, 0.02)' }}>
                <Typography variant="caption" fontWeight={700} color="#10b981" sx={{ display: 'block', mb: 0.5, fontSize: '0.85rem' }}>
                  7. Supporting Empirical Evidence:
                </Typography>
                <Typography variant="body2" sx={{ fontSize: '0.875rem', color: 'text.secondary', lineHeight: 1.5 }}>
                  {event.evidence}
                </Typography>
              </Paper>
            </Grid>

            <Grid item xs={12} md={6}>
              <Paper variant="outlined" sx={{ p: 1.5, bgcolor: 'rgba(255, 255, 255, 0.02)' }}>
                <Typography variant="caption" fontWeight={700} color="#f59e0b" sx={{ display: 'block', mb: 0.5 }}>
                  8. Critical Uncertainties & Sensitivity:
                </Typography>
                <Typography variant="body2" sx={{ fontSize: '0.8rem', color: 'text.secondary', lineHeight: 1.45 }}>
                  {event.uncertainties}
                </Typography>
              </Paper>
            </Grid>
          </Grid>

          {event.source_references && event.source_references.length > 0 && (
            <Box sx={{ mt: 1.5, display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
              <Typography variant="caption" color="text.secondary">Primary Sources:</Typography>
              {event.source_references.map((ref, idx) => (
                <Link
                  key={idx}
                  href={ref.url}
                  target="_blank"
                  rel="noopener"
                  sx={{ display: 'flex', alignItems: 'center', gap: 0.5, fontSize: '0.825rem' }}
                >
                  {ref.source} <OpenInNewIcon sx={{ fontSize: 12 }} />
                </Link>
              ))}
            </Box>
          )}
        </Box>
      </Collapse>
    </Paper>
  );
};

export default GlobalEventCard;

