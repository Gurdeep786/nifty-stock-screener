import React from 'react';
import { Box, Typography } from '@mui/material';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip,
  Legend, CartesianGrid
} from 'recharts';

export const OwnershipTrendChart = ({ patterns = [] }) => {
  if (!patterns || patterns.length === 0) {
    return (
      <Box sx={{ p: 4, textAlign: 'center' }}>
        <Typography variant="caption" color="text.secondary">
          No historical quarterly shareholding patterns recorded.
        </Typography>
      </Box>
    );
  }

  const chartData = patterns.map((p) => ({
    period: p.period,
    Promoter: Number(p.promoter_holding || 0),
    FII: Number(p.fii_holding || 0),
    DII: Number(p.dii_holding || 0),
    Public: Number(p.public_holding || 0)
  }));

  return (
    <Box sx={{ width: '100%', height: 260 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255, 255, 255, 0.05)" />
          <XAxis dataKey="period" stroke="#64748b" fontSize={11} />
          <YAxis stroke="#64748b" fontSize={11} domain={[0, 100]} />
          <Tooltip
            contentStyle={{ backgroundColor: '#1e293b', borderColor: 'rgba(255,255,255,0.1)', fontSize: 12 }}
            formatter={(value) => [`${value.toFixed(2)}%`]}
          />
          <Legend wrapperStyle={{ fontSize: 11, paddingTop: 6 }} />
          <Bar dataKey="Promoter" stackId="a" fill="#8b5cf6" />
          <Bar dataKey="FII" stackId="a" fill="#10b981" />
          <Bar dataKey="DII" stackId="a" fill="#06b6d4" />
          <Bar dataKey="Public" stackId="a" fill="#f59e0b" />
        </BarChart>
      </ResponsiveContainer>
    </Box>
  );
};

export default OwnershipTrendChart;

