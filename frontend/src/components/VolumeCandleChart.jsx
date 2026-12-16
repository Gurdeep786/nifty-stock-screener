import React, { useMemo, useState } from 'react';
import { Box, Chip, ToggleButton, ToggleButtonGroup, Tooltip, Typography } from '@mui/material';
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';

const formatVolume = (vol) => {
  if (vol === null || vol === undefined) return '-';
  if (vol >= 10000000) return `${(vol / 10000000).toFixed(2)} Cr`;
  if (vol >= 100000) return `${(vol / 100000).toFixed(2)} L`;
  return Number(vol).toLocaleString('en-IN');
};

function CandleShape(props) {
  const { x, y, width, height, payload, volumeWeighted } = props;
  if (!payload || x === undefined || y === undefined || width === undefined || height === undefined) {
    return null;
  }
  const { open, high, low, close, rvol = 1, purple_dot: purpleDot } = payload;
  if (high === undefined || low === undefined || open === undefined || close === undefined) {
    return null;
  }

  const isUp = close >= open;
  const color = isUp ? '#00E5A3' : '#FF4D6D';
  const centerX = x + width / 2;

  const span = high - low;
  const ratio = span > 0 ? height / span : 0;
  const yOpen = span > 0 ? y + (high - open) * ratio : y;
  const yClose = span > 0 ? y + (high - close) * ratio : y;
  const bodyTop = Math.min(yOpen, yClose);
  const bodyHeight = Math.max(Math.abs(yClose - yOpen), 1.6);

  // Volume Candle mode: candle body thickness scales proportionally to RVOL
  const baseWidth = Math.max(width, 4);
  let candleWidth = Math.max(3, baseWidth * 0.72);
  if (volumeWeighted) {
    const scale = Math.min(Math.max(0.32 + rvol * 0.44, 0.34), 1.55);
    candleWidth = Math.max(2.2, baseWidth * scale);
  }

  return (
    <g>
      {/* High-Low Wick */}
      <line
        x1={centerX}
        y1={y}
        x2={centerX}
        y2={y + height}
        stroke={color}
        strokeWidth={1.35}
      />
      {/* Open-Close Body (thickness shows volume when Volume Candles is ON) */}
      <rect
        x={centerX - candleWidth / 2}
        y={bodyTop}
        width={candleWidth}
        height={bodyHeight}
        fill={color}
        fillOpacity={isUp ? 0.92 : 0.95}
        stroke={color}
        strokeWidth={0.8}
        rx={1}
      />
      {/* Purple Dot marker (>=5% move on >=5L shares) */}
      {purpleDot && (
        <circle
          cx={centerX}
          cy={Math.max(y - 7, 5)}
          r={3.5}
          fill="#C084FC"
          stroke="#060913"
          strokeWidth={1.1}
        />
      )}
    </g>
  );
}

function CustomCandleTooltip({ active, payload }) {
  if (!active || !payload || !payload.length) return null;
  const d = payload[0]?.payload;
  if (!d) return null;
  const isUp = (d.close ?? 0) >= (d.open ?? 0);
  const pct = d.day_change_pct ?? (d.open > 0 ? ((d.close - d.open) / d.open) * 100 : 0);

  return (
    <Box
      sx={{
        bgcolor: 'rgba(11, 18, 34, 0.96)',
        border: '1px solid rgba(0, 194, 255, 0.3)',
        borderRadius: 1.5,
        p: 1.25,
        minWidth: 195,
        boxShadow: '0 8px 24px rgba(0,0,0,0.65)',
      }}
    >
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.6 }}>
        <Typography variant="caption" sx={{ fontWeight: 700, color: '#F8FAFC' }}>
          {d.date}
        </Typography>
        <Typography
          variant="caption"
          sx={{ fontWeight: 700, color: isUp ? '#00E5A3' : '#FF4D6D' }}
        >
          {pct >= 0 ? '+' : ''}
          {Number(pct).toFixed(2)}%
        </Typography>
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 0.35, fontSize: '0.73rem', color: '#CBD5E1' }}>
        <span>O: ₹{Number(d.open).toFixed(2)}</span>
        <span>H: ₹{Number(d.high).toFixed(2)}</span>
        <span>L: ₹{Number(d.low).toFixed(2)}</span>
        <span style={{ fontWeight: 700, color: '#F8FAFC' }}>C: ₹{Number(d.close).toFixed(2)}</span>
      </Box>

      <Box sx={{ mt: 0.7, pt: 0.6, borderTop: '1px solid rgba(148,163,184,0.16)', fontSize: '0.72rem', color: '#94A3B8' }}>
        <div>
          Vol: <strong style={{ color: '#00C2FF' }}>{formatVolume(d.volume)}</strong> ({Number(d.rvol || 1).toFixed(2)}x avg)
        </div>
        {d.sma20 && (
          <div>
            20S: ₹{d.sma20} {d.ema21 ? `• 21E: ₹${d.ema21}` : ''}
          </div>
        )}
        {d.purple_dot && (
          <div style={{ color: '#C084FC', fontWeight: 700, marginTop: 2 }}>
            ● High-Momentum Day (&gt;=5% &amp; &gt;=5L Vol)
          </div>
        )}
      </Box>
    </Box>
  );
}

export function VolumeCandleChart({ data = [], priceHeight = 320, volumeHeight = 120 }) {
  const [chartStyle, setChartStyle] = useState('volume_candles'); // 'volume_candles' | 'candles' | 'line'

  const { enrichedData, avgVol30, yMin, yMax } = useMemo(() => {
    if (!data || !data.length) {
      return { enrichedData: [], avgVol30: 0, yMin: 'auto', yMax: 'auto' };
    }
    const tail30 = data.slice(-30);
    const meanVol =
      tail30.reduce((acc, item) => acc + (Number(item.volume) || 0), 0) / Math.max(tail30.length, 1);

    let minPrice = Infinity;
    let maxPrice = -Infinity;

    const mapped = data.map((d) => {
      const lo = Number(d.low ?? d.close);
      const hi = Number(d.high ?? d.close);
      if (lo < minPrice) minPrice = lo;
      if (hi > maxPrice) maxPrice = hi;
      const vol = Number(d.volume) || 0;
      const rvol = meanVol > 0 ? vol / meanVol : 1;
      return {
        ...d,
        hlRange: [lo, hi],
        rvol,
        isUp: Number(d.close) >= Number(d.open ?? d.close),
      };
    });

    const pad = Number.isFinite(maxPrice - minPrice) ? (maxPrice - minPrice) * 0.06 : 0;
    return {
      enrichedData: mapped,
      avgVol30: Math.round(meanVol),
      yMin: Number.isFinite(minPrice) ? Math.floor((minPrice - pad) * 100) / 100 : 'auto',
      yMax: Number.isFinite(maxPrice) ? Math.ceil((maxPrice + pad) * 100) / 100 : 'auto',
    };
  }, [data]);

  if (!enrichedData.length) return null;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      {/* Chart Mode Controls */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
          <ToggleButtonGroup
            size="small"
            exclusive
            value={chartStyle}
            onChange={(_, val) => {
              if (val) setChartStyle(val);
            }}
            sx={{
              '& .MuiToggleButton-root': {
                px: 1.25,
                py: 0.4,
                fontSize: '0.75rem',
                textTransform: 'none',
                color: '#94A3B8',
                borderColor: 'rgba(0, 194, 255, 0.2)',
                '&.Mui-selected': {
                  bgcolor: 'rgba(0, 229, 163, 0.16)',
                  color: '#00E5A3',
                  fontWeight: 700,
                },
              },
            }}
          >
            <ToggleButton value="volume_candles">Volume Candles</ToggleButton>
            <ToggleButton value="candles">Candles</ToggleButton>
            <ToggleButton value="line">Line</ToggleButton>
          </ToggleButtonGroup>

          <Tooltip title="Candle body width scales with Volume vs 30D Avg (thin = dry pullback, thick = high-volume thrust). Purple dots mark >=5% moves on >=5L shares.">
            <Chip
              size="small"
              label="● Purple Dot: >=5% & >=5L Vol"
              sx={{
                height: 22,
                fontSize: '0.7rem',
                bgcolor: 'rgba(192, 132, 252, 0.14)',
                color: '#C084FC',
                fontWeight: 600,
              }}
            />
          </Tooltip>
        </Box>

        <Typography variant="caption" sx={{ color: '#94A3B8' }}>
          30D Avg Vol: <strong style={{ color: '#00C2FF' }}>{formatVolume(avgVol30)}</strong>
        </Typography>
      </Box>

      {/* Price + Moving Averages + Volume Candlestick Chart */}
      <Box sx={{ width: '100%', height: priceHeight }}>
        <ResponsiveContainer>
          <ComposedChart data={enrichedData} margin={{ top: 10, right: 12, left: 4, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
            <XAxis
              dataKey="date"
              tick={{ fill: '#94A3B8', fontSize: 11 }}
              minTickGap={28}
              tickFormatter={(d) => (typeof d === 'string' && d.length >= 10 ? d.slice(5) : d)}
            />
            <YAxis
              domain={[yMin, yMax]}
              tick={{ fill: '#94A3B8', fontSize: 11 }}
              width={60}
              orientation="right"
            />
            <RechartsTooltip content={<CustomCandleTooltip />} />
            <Legend wrapperStyle={{ fontSize: 12 }} />

            {chartStyle === 'line' ? (
              <Line type="monotone" dataKey="close" name="Close" stroke="#F8FAFC" strokeWidth={2} dot={false} />
            ) : (
              <Bar
                dataKey="hlRange"
                name={chartStyle === 'volume_candles' ? 'Volume Candles (OHLC)' : 'Candles (OHLC)'}
                isAnimationActive={false}
                shape={<CandleShape volumeWeighted={chartStyle === 'volume_candles'} />}
              />
            )}

            <Line type="monotone" dataKey="sma10" name="10 SMA" stroke="#F472B6" strokeWidth={1.2} strokeDasharray="2 2" dot={false} />
            <Line type="monotone" dataKey="sma20" name="20 SMA" stroke="#00E5A3" strokeWidth={1.6} dot={false} />
            <Line type="monotone" dataKey="ema21" name="21 EMA" stroke="#00C2FF" strokeWidth={1.4} strokeDasharray="4 2" dot={false} />
            <Line type="monotone" dataKey="ema50" name="50 EMA" stroke="#FFB020" strokeWidth={1.4} dot={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </Box>

      {/* Color-Coded Volume Panel */}
      <Box sx={{ width: '100%', height: volumeHeight }}>
        <ResponsiveContainer>
          <ComposedChart data={enrichedData} margin={{ top: 4, right: 12, left: 4, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.08)" />
            <XAxis dataKey="date" hide />
            <YAxis
              tick={{ fill: '#94A3B8', fontSize: 10 }}
              width={60}
              orientation="right"
              tickFormatter={(v) => formatVolume(v)}
            />
            <RechartsTooltip
              formatter={(v) => formatVolume(v)}
              contentStyle={{
                backgroundColor: '#0B1222',
                border: '1px solid rgba(0, 194, 255, 0.28)',
                borderRadius: 8,
                fontSize: 12,
              }}
            />
            {avgVol30 > 0 && (
              <ReferenceLine
                y={avgVol30}
                stroke="#00C2FF"
                strokeDasharray="3 3"
                strokeOpacity={0.75}
              />
            )}
            <Bar dataKey="volume" name="Volume" isAnimationActive={false}>
              {enrichedData.map((entry, idx) => (
                <Cell
                  key={`vol-${idx}`}
                  fill={entry.isUp ? '#00E5A3' : '#FF4D6D'}
                  fillOpacity={entry.rvol >= 2 ? 0.92 : 0.6}
                />
              ))}
            </Bar>
          </ComposedChart>
        </ResponsiveContainer>
      </Box>
    </Box>
  );
}

