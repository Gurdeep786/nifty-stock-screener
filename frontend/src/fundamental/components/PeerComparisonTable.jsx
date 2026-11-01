import React from 'react';
import {
  Box, Typography, Paper, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, Chip, Tooltip
} from '@mui/material';

const VERDICT_CONFIG = {
  UNDERVALUED_RELATIVE_TO_PEERS: { label: 'Discount to Peers', color: '#10b981', bg: 'rgba(16, 185, 129, 0.15)' },
  PREMIUM_VALUATION: { label: 'Trading at Premium', color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.15)' },
  IN_LINE_WITH_PEERS: { label: 'In-Line with Peers', color: '#06b6d4', bg: 'rgba(6, 182, 212, 0.15)' },
  UNAVAILABLE: { label: 'Peer Data Limited', color: '#9ca3af', bg: 'rgba(156, 163, 175, 0.15)' },
};

export const PeerComparisonTable = ({ peerData, onSelectStock }) => {
  if (!peerData || !peerData.peer_metrics || peerData.peer_metrics.length === 0) {
    return (
      <Paper sx={{ p: 3, textAlign: 'center', bgcolor: 'background.paper', borderRadius: 2 }}>
        <Typography variant="body2" color="text.secondary">
          Insufficient listed peer data available for this industry classification.
        </Typography>
      </Paper>
    );
  }

  const verdict = VERDICT_CONFIG[peerData.valuation_verdict] || VERDICT_CONFIG.UNAVAILABLE;

  return (
    <Paper sx={{ p: 3, bgcolor: 'background.paper', borderRadius: 2 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Box>
          <Typography variant="h6" fontWeight={700}>
            Industry Peer Benchmarking
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Sector: {peerData.sector || 'N/A'} • Industry: {peerData.industry || 'N/A'}
          </Typography>
        </Box>
        <Chip
          label={verdict.label}
          sx={{
            bgcolor: verdict.bg,
            color: verdict.color,
            fontWeight: 700,
            border: `1px solid ${verdict.color}`,
          }}
        />
      </Box>

      <TableContainer>
        <Table size="small">
          <TableHead>
            <TableRow sx={{ bgcolor: 'rgba(255,255,255,0.03)' }}>
              <TableCell sx={{ fontWeight: 700 }}>Company</TableCell>
              <TableCell align="right" sx={{ fontWeight: 700 }}>Mkt Cap (₹ Cr)</TableCell>
              <TableCell align="right" sx={{ fontWeight: 700 }}>P/E</TableCell>
              <TableCell align="right" sx={{ fontWeight: 700 }}>P/B</TableCell>
              <TableCell align="right" sx={{ fontWeight: 700 }}>EV/EBITDA</TableCell>
              <TableCell align="right" sx={{ fontWeight: 700 }}>ROE (%)</TableCell>
              <TableCell align="right" sx={{ fontWeight: 700 }}>ROCE (%)</TableCell>
              <TableCell align="right" sx={{ fontWeight: 700 }}>Net Margin</TableCell>
              <TableCell align="right" sx={{ fontWeight: 700 }}>YoY Growth</TableCell>
              <TableCell align="right" sx={{ fontWeight: 700 }}>D/E</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {peerData.peer_metrics.map((p) => {
              const isTarget = p.is_target_stock;

              return (
                <TableRow
                  key={p.symbol}
                  onClick={() => onSelectStock && onSelectStock(p.symbol)}
                  sx={{
                    bgcolor: isTarget ? 'rgba(59, 130, 246, 0.12)' : 'inherit',
                    cursor: onSelectStock ? 'pointer' : 'default',
                    borderLeft: isTarget ? '3px solid #3b82f6' : 'none',
                    '&:hover': { bgcolor: 'rgba(255,255,255,0.05)' }
                  }}
                >
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Typography variant="body2" fontWeight={isTarget ? 700 : 500} color={isTarget ? 'primary.main' : 'text.primary'}>
                        {p.symbol}
                      </Typography>
                      {p.is_sector_leader && (
                        <Tooltip title="Industry Leader (Largest Market Cap)">
                          <Chip label="Leader" size="small" color="primary" variant="outlined" sx={{ height: 22, fontSize: '0.75rem' }} />
                        </Tooltip>
                      )}
                      {isTarget && (
                        <Chip label="Current" size="small" color="info" sx={{ height: 22, fontSize: '0.75rem' }} />
                      )}
                    </Box>
                    <Typography variant="caption" color="text.secondary" noWrap sx={{ maxWidth: 140, display: 'block' }}>
                      {p.company_name}
                    </Typography>
                  </TableCell>

                  <TableCell align="right">{p.market_cap_crore ? p.market_cap_crore.toLocaleString() : 'N/A'}</TableCell>
                  <TableCell align="right" sx={{ fontWeight: isTarget ? 700 : 400 }}>{p.pe_ratio ? p.pe_ratio.toFixed(1) : 'N/A'}</TableCell>
                  <TableCell align="right">{p.pb_ratio ? p.pb_ratio.toFixed(1) : 'N/A'}</TableCell>
                  <TableCell align="right">{p.ev_to_ebitda ? p.ev_to_ebitda.toFixed(1) : 'N/A'}</TableCell>
                  <TableCell align="right" sx={{ color: (p.roe || 0) >= 15 ? '#10b981' : 'inherit' }}>
                    {p.roe ? p.roe.toFixed(1) + '%' : 'N/A'}
                  </TableCell>
                  <TableCell align="right">{p.roce ? p.roce.toFixed(1) + '%' : 'N/A'}</TableCell>
                  <TableCell align="right">{p.net_profit_margin ? p.net_profit_margin.toFixed(1) + '%' : 'N/A'}</TableCell>
                  <TableCell align="right" sx={{ color: (p.revenue_growth_yoy || 0) > 0 ? '#10b981' : '#ef4444' }}>
                    {p.revenue_growth_yoy ? (p.revenue_growth_yoy > 0 ? `+${p.revenue_growth_yoy.toFixed(1)}%` : `${p.revenue_growth_yoy.toFixed(1)}%`) : 'N/A'}
                  </TableCell>
                  <TableCell align="right">{p.debt_to_equity !== null ? p.debt_to_equity.toFixed(2) + 'x' : 'N/A'}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>
    </Paper>
  );
};

export default PeerComparisonTable;

