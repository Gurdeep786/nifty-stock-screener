import React, { useState } from 'react';
import { Box, Typography, Paper, ToggleButtonGroup, ToggleButton, Stack, Tooltip } from '@mui/material';

export const FinancialCharts = ({ annualMetrics = [], quarterlyMetrics = [] }) => {
  const [periodType, setPeriodType] = useState('ANNUAL');

  const rawList = periodType === 'ANNUAL' ? annualMetrics : quarterlyMetrics;
  // Sort chronologically (left to right)
  const sortedData = [...rawList].sort((a, b) => new Date(a.statement_date) - new Date(b.statement_date)).slice(-6);

  if (!sortedData || sortedData.length === 0) {
    return (
      <Paper sx={{ p: 3, textAlign: 'center', bgcolor: 'background.paper', borderRadius: 2 }}>
        <Typography variant="body2" color="text.secondary">
          No historical statement data available to render trend charts.
        </Typography>
      </Paper>
    );
  }

  // Calculate scales for SVG bar rendering
  const maxRevenue = Math.max(...sortedData.map(d => d.revenue_crore || 0), 100);
  const maxProfit = Math.max(...sortedData.map(d => Math.abs(d.net_profit_crore || 0)), 50);

  return (
    <Paper sx={{ p: 3, bgcolor: 'background.paper', borderRadius: 2 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Box>
          <Typography variant="h6" fontWeight={700}>
            Financial Performance & Growth Trends
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Revenue, EBITDA, and Net Profit in INR Crores (₹ Cr)
          </Typography>
        </Box>
        <ToggleButtonGroup
          value={periodType}
          exclusive
          onChange={(e, val) => val && setPeriodType(val)}
          size="small"
        >
          <ToggleButton value="ANNUAL">Annual</ToggleButton>
          <ToggleButton value="QUARTERLY">Quarterly</ToggleButton>
        </ToggleButtonGroup>
      </Box>

      {/* SVG Multi-Bar Chart */}
      <Box sx={{ width: '100%', overflowX: 'auto', py: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-around', minWidth: 450, height: 220, borderBottom: '1px solid rgba(255,255,255,0.1)', pb: 1 }}>
          {sortedData.map((d, idx) => {
            const revHeight = Math.max(10, ((d.revenue_crore || 0) / maxRevenue) * 160);
            const ebitdaHeight = Math.max(5, ((d.ebitda_crore || 0) / maxRevenue) * 160);
            const patVal = d.net_profit_crore || 0;
            const patHeight = Math.max(5, (Math.abs(patVal) / maxProfit) * 120);
            const isPatNegative = patVal < 0;

            return (
              <Box key={idx} sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: 60 }}>
                {/* Bars group */}
                <Box sx={{ display: 'flex', alignItems: 'flex-end', gap: 0.5, height: 170 }}>
                  {/* Revenue Bar */}
                  <Tooltip title={`Revenue: ₹${d.revenue_crore ? d.revenue_crore.toLocaleString() : 'N/A'} Cr (YoY: ${d.revenue_growth_yoy ? d.revenue_growth_yoy + '%' : 'N/A'})`}>
                    <Box
                      sx={{
                        width: 14,
                        height: `${revHeight}px`,
                        bgcolor: '#3b82f6',
                        borderRadius: '3px 3px 0 0',
                        transition: 'height 0.3s ease',
                        cursor: 'pointer',
                        '&:hover': { bgcolor: '#60a5fa' }
                      }}
                    />
                  </Tooltip>

                  {/* EBITDA Bar */}
                  <Tooltip title={`EBITDA: ₹${d.ebitda_crore ? d.ebitda_crore.toLocaleString() : 'N/A'} Cr (Margin: ${d.ebitda_margin ? d.ebitda_margin + '%' : 'N/A'})`}>
                    <Box
                      sx={{
                        width: 14,
                        height: `${ebitdaHeight}px`,
                        bgcolor: '#8b5cf6',
                        borderRadius: '3px 3px 0 0',
                        transition: 'height 0.3s ease',
                        cursor: 'pointer',
                        '&:hover': { bgcolor: '#a78bfa' }
                      }}
                    />
                  </Tooltip>

                  {/* Net Profit Bar */}
                  <Tooltip title={`Net Profit: ₹${patVal ? patVal.toLocaleString() : 'N/A'} Cr (Margin: ${d.net_profit_margin ? d.net_profit_margin + '%' : 'N/A'})`}>
                    <Box
                      sx={{
                        width: 14,
                        height: `${patHeight}px`,
                        bgcolor: isPatNegative ? '#ef4444' : '#10b981',
                        borderRadius: '3px 3px 0 0',
                        transition: 'height 0.3s ease',
                        cursor: 'pointer',
                        '&:hover': { bgcolor: isPatNegative ? '#f87171' : '#34d399' }
                      }}
                    />
                  </Tooltip>
                </Box>

                {/* Period Label */}
                <Typography variant="caption" sx={{ mt: 1, fontWeight: 600, color: 'text.secondary' }}>
                  {d.period}
                </Typography>
              </Box>
            );
          })}
        </Box>
      </Box>

      {/* Chart Legend */}
      <Stack direction="row" spacing={3} justifyContent="center" sx={{ mt: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Box sx={{ width: 12, height: 12, bgcolor: '#3b82f6', borderRadius: 0.5 }} />
          <Typography variant="caption" color="text.secondary">Revenue</Typography>
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Box sx={{ width: 12, height: 12, bgcolor: '#8b5cf6', borderRadius: 0.5 }} />
          <Typography variant="caption" color="text.secondary">EBITDA</Typography>
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Box sx={{ width: 12, height: 12, bgcolor: '#10b981', borderRadius: 0.5 }} />
          <Typography variant="caption" color="text.secondary">Net Profit (PAT)</Typography>
        </Box>
      </Stack>
    </Paper>
  );
};

export default FinancialCharts;

