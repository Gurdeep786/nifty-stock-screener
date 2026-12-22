import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Box, Chip, IconButton, ToggleButton, ToggleButtonGroup, Tooltip, Typography } from '@mui/material';
import ZoomInIcon from '@mui/icons-material/ZoomIn';
import ZoomOutIcon from '@mui/icons-material/ZoomOut';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import StraightenIcon from '@mui/icons-material/Straighten';
import TimelineIcon from '@mui/icons-material/Timeline';
import UndoIcon from '@mui/icons-material/Undo';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  ReferenceArea,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';

const TIMEFRAMES = [
  { key: '1m', label: '1m' },
  { key: '5m', label: '5m' },
  { key: '15m', label: '15m' },
  { key: '1h', label: '1H' },
  { key: '1d', label: '1D' },
  { key: '1wk', label: '1W' },
  { key: '1mo', label: '1M' },
];

const MA_OVERLAYS = [
  { key: 'sma10', label: 'SMA 10', color: '#F472B6', dash: '2 2' },
  { key: 'sma20', label: 'SMA 20', color: '#00E5A3', dash: undefined },
  { key: 'sma50', label: 'SMA 50', color: '#38BDF8', dash: undefined },
  { key: 'sma200', label: 'SMA 200', color: '#A855F7', dash: undefined },
  { key: 'ema10', label: 'EMA 10', color: '#FB7185', dash: '4 2' },
  { key: 'ema20', label: 'EMA 20', color: '#2DD4BF', dash: '4 2' },
  { key: 'ema21', label: 'EMA 21', color: '#00C2FF', dash: '4 2' },
  { key: 'ema50', label: 'EMA 50', color: '#FFB020', dash: undefined },
  { key: 'ema200', label: 'EMA 200', color: '#E879F9', dash: '5 3' },
];

const formatVolume = (vol) => {
  if (vol === null || vol === undefined) return '-';
  if (vol >= 10000000) return `${(vol / 10000000).toFixed(2)} Cr`;
  if (vol >= 100000) return `${(vol / 100000).toFixed(2)} L`;
  return Number(vol).toLocaleString('en-IN');
};

function CandleShape(props) {
  const { x, y, width, height, payload, volumeWeighted, showPurpleDots } = props;
  if (!payload || payload.isSpacer || x === undefined || y === undefined || width === undefined || height === undefined) {
    return null;
  }
  const { open, high, low, close, rvol = 1, purple_dot: purpleDot, isUp: rowIsUp, day_change_pct: dayChg } = payload;
  if (high === undefined || low === undefined || open === undefined || close === undefined) {
    return null;
  }

  const isUp = rowIsUp !== undefined ? rowIsUp : (dayChg !== undefined ? Number(dayChg) >= 0 : close >= open);
  const color = isUp ? '#00E5A3' : '#FF4D6D';
  const centerX = x + width / 2;

  const span = high - low;
  const ratio = span > 0 ? height / span : 0;
  const yOpen = span > 0 ? y + (high - open) * ratio : y;
  const yClose = span > 0 ? y + (high - close) * ratio : y;
  const bodyTop = Math.min(yOpen, yClose);
  const bodyHeight = Math.max(Math.abs(yClose - yOpen), 1.6);

  const baseWidth = Math.max(width, 3);
  let candleWidth = Math.max(2.5, baseWidth * 0.78);
  if (volumeWeighted) {
    // Scale thickness visibly with relative volume (0.50x – 0.98x slot width) without overlapping neighbors
    const scale = Math.min(Math.max(0.50 + Math.min(rvol, 2.5) * 0.19, 0.50), 0.98);
    candleWidth = Math.max(2.5, baseWidth * scale);
  }

  return (
    <g>
      <line x1={centerX} y1={y} x2={centerX} y2={y + height} stroke={color} strokeWidth={1.55} />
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
      {showPurpleDots && purpleDot && (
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
  const pct = d.day_change_pct ?? (d.open > 0 ? ((d.close - d.open) / d.open) * 100 : 0);
  const isUp = Number(pct) >= 0;

  return (
    <Box
      sx={{
        bgcolor: 'rgba(11, 18, 34, 0.96)',
        border: '1px solid rgba(0, 194, 255, 0.3)',
        borderRadius: 1.5,
        p: 1.25,
        minWidth: 205,
        boxShadow: '0 8px 24px rgba(0,0,0,0.65)',
      }}
    >
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.6 }}>
        <Typography variant="caption" sx={{ fontWeight: 700, color: '#F8FAFC' }}>
          {d.date}
        </Typography>
        <Typography variant="caption" sx={{ fontWeight: 700, color: isUp ? '#00E5A3' : '#FF4D6D' }}>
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
        {d.purple_dot && (
          <div style={{ color: '#C084FC', fontWeight: 700, marginTop: 2 }}>
            ● High-Momentum (&gt;=5% &amp; &gt;=5L Vol)
          </div>
        )}
      </Box>

      {/* Bottom Volume Bars: shown ONLY in standard Candles mode */}
      {chartStyle === 'candles' && (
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
                <ReferenceLine y={avgVol30} stroke="#00C2FF" strokeDasharray="3 3" strokeOpacity={0.75} />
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
      )}
    </Box>
  );
}

export function VolumeCandleChart({
  data = [],
  priceHeight = 320,
  volumeHeight = 120,
  interval = '1d',
  onIntervalChange = null,
}) {
  const [chartStyle, setChartStyle] = useState('volume_candles');
  const [activeMAs, setActiveMAs] = useState(['sma10', 'sma20']);
  const [showPurpleDots, setShowPurpleDots] = useState(true);

  // Zoom & Pan state
  const DEFAULT_VISIBLE = 48;
  const [visibleCount, setVisibleCount] = useState(Math.min(DEFAULT_VISIBLE, data.length || DEFAULT_VISIBLE));
  const [endOffset, setEndOffset] = useState(0);

  // 2-Point Percentage Measurement Tool state
  const [measureMode, setMeasureMode] = useState(false);
  const [measurePoints, setMeasurePoints] = useState([]); // [ { date, close, index }, ... ]
  // Support/Resistance / Trendline Drawing Tool state
  const [drawMode, setDrawMode] = useState(false);
  const [drawnLines, setDrawnLines] = useState([]); // [ { id, p1: { date, price, index }, p2: { date, price, index } } ]
  const [draftPoint, setDraftPoint] = useState(null);
  const [hoveredCandle, setHoveredCandle] = useState(null);
  const [crosshair, setCrosshair] = useState(null); // { x, y, dateLabel, price }
  const [yOffset, setYOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef({ active: false, startX: 0, startY: 0, startOffset: 0, startYOffset: 0 });
  const measureDragEdgeRef = useRef(null);
  const chartContainerRef = useRef(null);
  const lastClientYRef = useRef(null);

  const getExactPriceFromClientY = (clientY) => {
    const container = chartContainerRef.current;
    if (!container || clientY == null || !Number.isFinite(yMin) || !Number.isFinite(yMax) || yMax <= yMin) {
      return null;
    }
    const containerRect = container.getBoundingClientRect();
    const axisLine =
      container.querySelector('.recharts-yAxis .recharts-cartesian-axis-line') ||
      container.querySelector('.recharts-cartesian-grid');
    const plotRect = axisLine ? axisLine.getBoundingClientRect() : null;
    const top = plotRect && plotRect.height > 10 ? plotRect.top : containerRect.top + 34;
    const height = plotRect && plotRect.height > 10 ? plotRect.height : Math.max(1, containerRect.height - 88);
    const clampedClientY = Math.max(top, Math.min(top + height, clientY));
    const ratio = (clampedClientY - top) / height;
    const price = yMax - ratio * (yMax - yMin);
    const relY = clampedClientY - containerRect.top;
    return { price, relY };
  };

  useEffect(() => {
    setVisibleCount(Math.min(DEFAULT_VISIBLE, data.length || DEFAULT_VISIBLE));
    setEndOffset(0);
    setYOffset(0);
    setMeasurePoints([]);
    setDrawnLines([]);
    setDraftPoint(null);
  }, [data]);

  const toggleMA = (key) => {
    setActiveMAs((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const handleZoomIn = () => {
    setVisibleCount((prev) => Math.max(15, Math.round(prev * 0.72)));
  };

  const handleZoomOut = () => {
    setVisibleCount((prev) => Math.min(data.length || 120, Math.round(prev * 1.38)));
  };

  const minPanOffset = -Math.floor(visibleCount * 0.85);
  const maxPanOffset = Math.max(0, data.length - 5);

  const handlePanLeft = () => {
    const step = Math.max(5, Math.round(visibleCount * 0.25));
    setEndOffset((prev) => Math.min(maxPanOffset, prev + step));
  };

  const handlePanRight = () => {
    const step = Math.max(5, Math.round(visibleCount * 0.25));
    setEndOffset((prev) => Math.max(minPanOffset, prev - step));
  };

  const handleResetZoom = () => {
    setVisibleCount(Math.min(DEFAULT_VISIBLE, data.length || DEFAULT_VISIBLE));
    setEndOffset(0);
    setYOffset(0);
  };

  const handleChartClick = (state) => {
    if (!measureMode && !drawMode) return;
    const clicked = state?.activePayload?.[0]?.payload;
    if (!clicked || clicked.isSpacer) return;
    const idx = data.findIndex((item) => item.date === clicked.date);
    if (idx === -1) return;
    const mapped = getExactPriceFromClientY(lastClientYRef.current);
    const exactPrice = mapped ? mapped.price : crosshair?.price != null ? Number(crosshair.price) : Number(clicked.close);

    if (drawMode) {
      const pt = { date: clicked.date, price: exactPrice, index: idx };
      if (!draftPoint) {
        setDraftPoint(pt);
      } else {
        setDrawnLines((prev) => [...prev, { id: Date.now() + Math.random(), p1: draftPoint, p2: pt }]);
        setDraftPoint(null);
      }
      return;
    }

    const point = { date: clicked.date, close: exactPrice, index: idx };
    setMeasurePoints((prev) => {
      if (prev.length === 0 || prev.length >= 2) return [point];
      return [prev[0], point];
    });
  };

  const measurement = useMemo(() => {
    if (measurePoints.length !== 2) return null;
    const [a, b] = measurePoints;
    const first = a.index <= b.index ? a : b;
    const second = a.index <= b.index ? b : a;
    const diff = second.close - first.close;
    const pct = first.close > 0 ? (diff / first.close) * 100 : 0;
    const bars = Math.abs(second.index - first.index);
    const d1 = new Date(String(first.date).slice(0, 10));
    const d2 = new Date(String(second.date).slice(0, 10));
    const days =
      Number.isFinite(d1.getTime()) && Number.isFinite(d2.getTime())
        ? Math.max(0, Math.round((d2 - d1) / 86400000))
        : bars;
    return { first, second, diff, pct, bars, days };
  }, [measurePoints]);

  const { enrichedData, realBarCount, avgVol30, yMin, yMax, visStartIdx } = useMemo(() => {
    if (!data || !data.length) {
      return { enrichedData: [], realBarCount: 0, avgVol30: 0, yMin: 'auto', yMax: 'auto', visStartIdx: 0 };
    }
    const total = data.length;
    const safeVisible = Math.max(10, Math.min(visibleCount, total));
    const rightSpacers = endOffset < 0 ? Math.min(safeVisible - 3, Math.abs(endOffset)) : 0;
    const realSlots = Math.max(3, safeVisible - rightSpacers);
    const endIdx = Math.max(1, Math.min(total, total - Math.max(0, endOffset)));
    const startIdx = Math.max(0, endIdx - realSlots);
    const sliced = data.slice(startIdx, endIdx);

    const tail30 = data.slice(-30);
    const meanVol =
      tail30.reduce((acc, item) => acc + (Number(item.volume) || 0), 0) / Math.max(tail30.length, 1);

    let minPrice = Infinity;
    let maxPrice = -Infinity;

    const mapped = sliced.map((d) => {
      const lo = Number(d.low ?? d.close);
      const hi = Number(d.high ?? d.close);
      if (lo < minPrice) minPrice = lo;
      if (hi > maxPrice) maxPrice = hi;
      const vol = Number(d.volume) || 0;
      const rvol = meanVol > 0 ? vol / meanVol : 1;
      const isUp = Number(d.close) >= Number(d.open ?? d.close);
      return {
        ...d,
        hlRange: [lo, hi],
        rvol,
        isUp,
      };
    });

    // Pad empty right-side bars when panned past latest bar (Groww-style breathing space)
    for (let s = 0; s < rightSpacers; s++) {
      mapped.push({ date: `__spacer_r_${s}`, isSpacer: true });
    }
    // Pad empty left-side bars if scrolled past beginning of history
    const missingLeft = safeVisible - mapped.length;
    for (let s = 0; s < missingLeft; s++) {
      mapped.unshift({ date: `__spacer_l_${s}`, isSpacer: true });
    }

    const pad = Number.isFinite(maxPrice - minPrice) ? (maxPrice - minPrice) * 0.06 : 0;
    const baseMin = Number.isFinite(minPrice) ? Math.floor((minPrice - pad) * 100) / 100 : 'auto';
    const baseMax = Number.isFinite(maxPrice) ? Math.ceil((maxPrice + pad) * 100) / 100 : 'auto';
    return {
      enrichedData: mapped,
      realBarCount: sliced.length,
      avgVol30: Math.round(meanVol),
      yMin: typeof baseMin === 'number' ? Math.round((baseMin + yOffset) * 100) / 100 : baseMin,
      yMax: typeof baseMax === 'number' ? Math.round((baseMax + yOffset) * 100) / 100 : baseMax,
      visStartIdx: startIdx,
    };
  }, [data, visibleCount, endOffset, yOffset]);

  const clipLineToVisible = (p1, p2) => {
    if (!p1 || !p2 || !realBarCount) return null;
    const minI = visStartIdx;
    const maxI = visStartIdx + realBarCount - 1;
    const a = p1.index <= p2.index ? p1 : p2;
    const b = p1.index <= p2.index ? p2 : p1;
    if (b.index < minI || a.index > maxI) return null;
    const c1Idx = Math.max(minI, a.index);
    const c2Idx = Math.min(maxI, b.index);
    let y1 = a.price;
    let y2 = b.price;
    if (a.index !== b.index) {
      const t1 = (c1Idx - a.index) / (b.index - a.index);
      const t2 = (c2Idx - a.index) / (b.index - a.index);
      y1 = a.price + t1 * (b.price - a.price);
      y2 = a.price + t2 * (b.price - a.price);
    }
    return [
      { x: data[c1Idx].date, y: y1 },
      { x: data[c2Idx].date, y: y2 },
    ];
  };

  const lastRealCandle = useMemo(() => {
    for (let i = enrichedData.length - 1; i >= 0; i--) {
      if (!enrichedData[i].isSpacer) return enrichedData[i];
    }
    return null;
  }, [enrichedData]);

  if (!enrichedData.length || !lastRealCandle) return null;

  const activeCandle = (hoveredCandle && !hoveredCandle.isSpacer ? hoveredCandle : lastRealCandle) || enrichedData[0];
  const activePct =
    activeCandle?.day_change_pct !== undefined && activeCandle?.day_change_pct !== null
      ? Number(activeCandle.day_change_pct)
      : Number(activeCandle?.open) > 0
        ? ((Number(activeCandle.close) - Number(activeCandle.open)) / Number(activeCandle.open)) * 100
        : 0;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.65 }}>
      {/* Row 1: Chart Mode + Timeframes + Zoom/Pan + % Measure */}
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 0.75,
          px: 1,
          py: 0.5,
          borderRadius: 1.25,
          bgcolor: 'rgba(15, 23, 42, 0.55)',
          border: '1px solid rgba(148, 163, 184, 0.12)',
        }}
      >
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
                px: 1.1,
                py: 0.35,
                fontSize: '0.73rem',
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

          {onIntervalChange && (
            <ToggleButtonGroup
              size="small"
              exclusive
              value={interval}
              onChange={(_, val) => {
                if (val) onIntervalChange(val);
              }}
              sx={{
                '& .MuiToggleButton-root': {
                  px: 0.95,
                  py: 0.35,
                  fontSize: '0.72rem',
                  textTransform: 'none',
                  color: '#94A3B8',
                  borderColor: 'rgba(0, 194, 255, 0.2)',
                  '&.Mui-selected': {
                    bgcolor: 'rgba(0, 194, 255, 0.18)',
                    color: '#00C2FF',
                    fontWeight: 700,
                  },
                },
              }}
            >
              {TIMEFRAMES.map((tf) => (
                <ToggleButton key={tf.key} value={tf.key}>
                  {tf.label}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
          )}
        </Box>

        {/* Zoom / Pan / % Measure Controls */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flexWrap: 'wrap' }}>
          <Tooltip title="Measure % between 2 candles (click start & end candle)">
            <Chip
              clickable
              size="small"
              icon={<StraightenIcon sx={{ fontSize: '15px !important' }} />}
              label={measureMode ? 'Measuring (Click 2 pts)' : '% Measure'}
              onClick={() => {
                setMeasureMode((m) => !m);
                setDrawMode(false);
                setDraftPoint(null);
                setMeasurePoints([]);
              }}
              sx={{
                height: 26,
                fontSize: '0.72rem',
                fontWeight: 700,
                bgcolor: measureMode ? 'rgba(0, 229, 163, 0.2)' : 'rgba(15,23,42,0.75)',
                color: measureMode ? '#00E5A3' : '#CBD5E1',
                border: measureMode ? '1px solid rgba(0, 229, 163, 0.6)' : '1px solid rgba(148,163,184,0.22)',
              }}
            />
          </Tooltip>

          <Tooltip title="Draw Support, Resistance, or Trendline (click 2 points)">
            <Chip
              clickable
              size="small"
              icon={<TimelineIcon sx={{ fontSize: '15px !important' }} />}
              label={drawMode ? (draftPoint ? 'Click 2nd pt' : 'Drawing (Click 2 pts)') : `Draw Line${drawnLines.length ? ` (${drawnLines.length})` : ''}`}
              onClick={() => {
                setDrawMode((d) => !d);
                setMeasureMode(false);
                setDraftPoint(null);
              }}
              sx={{
                height: 26,
                fontSize: '0.72rem',
                fontWeight: 700,
                bgcolor: drawMode ? 'rgba(245, 158, 11, 0.2)' : 'rgba(15,23,42,0.75)',
                color: drawMode ? '#FBBF24' : '#CBD5E1',
                border: drawMode ? '1px solid rgba(245, 158, 11, 0.6)' : '1px solid rgba(148,163,184,0.22)',
              }}
            />
          </Tooltip>

          {drawnLines.length > 0 && (
            <>
              <Tooltip title="Undo last drawn line">
                <IconButton
                  size="small"
                  onClick={() => setDrawnLines((prev) => prev.slice(0, -1))}
                  sx={{ color: '#FBBF24' }}
                >
                  <UndoIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              <Tooltip title="Clear all drawn lines">
                <IconButton
                  size="small"
                  onClick={() => {
                    setDrawnLines([]);
                    setDraftPoint(null);
                  }}
                  sx={{ color: '#F87171' }}
                >
                  <DeleteOutlineIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            </>
          )}

          <Tooltip title="Pan Left (Earlier)">
            <span>
              <IconButton size="small" onClick={handlePanLeft} disabled={endOffset >= maxPanOffset} sx={{ color: '#CBD5E1' }}>
                <ChevronLeftIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title="Zoom In (Fewer, Larger Candles)">
            <span>
              <IconButton size="small" onClick={handleZoomIn} disabled={visibleCount <= 15} sx={{ color: '#00C2FF' }}>
                <ZoomInIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title="Zoom Out (More History)">
            <span>
              <IconButton size="small" onClick={handleZoomOut} disabled={visibleCount >= data.length} sx={{ color: '#00C2FF' }}>
                <ZoomOutIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title="Pan Right (Latest)">
            <span>
              <IconButton size="small" onClick={handlePanRight} disabled={endOffset <= minPanOffset} sx={{ color: '#CBD5E1' }}>
                <ChevronRightIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title="Reset Zoom">
            <IconButton size="small" onClick={handleResetZoom} sx={{ color: '#94A3B8' }}>
              <RestartAltIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>
      </Box>

      {/* Row 2: Customizable SMA / EMA & Purple Dot Toggles */}
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 0.75,
          px: 1,
          py: 0.4,
          borderRadius: 1.25,
          bgcolor: 'rgba(15, 23, 42, 0.35)',
          border: '1px solid rgba(148, 163, 184, 0.08)',
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.6, flexWrap: 'wrap' }}>
          <Typography variant="caption" sx={{ color: '#64748B', fontWeight: 700, mr: 0.3 }}>
            OVERLAYS:
          </Typography>
          {MA_OVERLAYS.map((ma) => {
            const active = activeMAs.includes(ma.key);
            return (
              <Chip
                key={ma.key}
                clickable
                size="small"
                data-active={active ? 'true' : 'false'}
                label={ma.label}
                onClick={() => toggleMA(ma.key)}
                sx={{
                  height: 22,
                  fontSize: '0.7rem',
                  fontWeight: active ? 700 : 500,
                  bgcolor: active ? `${ma.color}22` : 'rgba(15,23,42,0.6)',
                  color: active ? ma.color : '#64748B',
                  border: active ? `1px solid ${ma.color}88` : '1px solid rgba(148,163,184,0.16)',
                }}
              />
            );
          })}

          <Tooltip title="High-Momentum Day: >= 5% daily gain & >= 5L volume (institutional footprint)">
            <Chip
              clickable
              size="small"
              data-active={showPurpleDots ? 'true' : 'false'}
              label="● Purple Dots"
              onClick={() => setShowPurpleDots((v) => !v)}
              sx={{
                height: 22,
                fontSize: '0.7rem',
                fontWeight: showPurpleDots ? 700 : 500,
                bgcolor: showPurpleDots ? 'rgba(192, 132, 252, 0.16)' : 'rgba(15,23,42,0.6)',
                color: showPurpleDots ? '#C084FC' : '#64748B',
                border: showPurpleDots ? '1px solid rgba(192, 132, 252, 0.5)' : '1px solid rgba(148,163,184,0.16)',
              }}
            />
          </Tooltip>
        </Box>

        <Typography variant="caption" sx={{ color: '#94A3B8' }}>
          Avg Vol: <strong style={{ color: '#00C2FF' }}>{formatVolume(avgVol30)}</strong> • {realBarCount}/{data.length} bars
        </Typography>
      </Box>

      {/* 2-Point Percentage Measurement Result Strip */}
      {measureMode && (
        <Box
          data-measure-banner="true"
          sx={{
            px: 1.5,
            py: 0.7,
            borderRadius: 1.5,
            bgcolor: 'rgba(11, 18, 34, 0.9)',
            border: '1px solid rgba(0, 194, 255, 0.3)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 1,
          }}
        >
          {measurePoints.length === 0 && (
            <Typography variant="caption" sx={{ color: '#94A3B8' }}>
              Click any <strong>first candle</strong> on the price chart to start measuring...
            </Typography>
          )}
          {measurePoints.length === 1 && (
            <Typography variant="caption" sx={{ color: '#00C2FF' }}>
              Start: <strong>{measurePoints[0].date}</strong> (₹{measurePoints[0].close.toFixed(2)}) — now click a <strong>second candle</strong>.
            </Typography>
          )}
          {measurement && (
            <Typography variant="caption" sx={{ color: '#F8FAFC' }}>
              <strong>{measurement.first.date}</strong> (₹{measurement.first.close.toFixed(2)}) →{' '}
              <strong>{measurement.second.date}</strong> (₹{measurement.second.close.toFixed(2)}):{' '}
              <strong style={{ color: measurement.pct >= 0 ? '#00E5A3' : '#FF4D6D', fontSize: '0.82rem' }}>
                {measurement.pct >= 0 ? '+' : ''}
                {measurement.pct.toFixed(2)}% ({measurement.diff >= 0 ? '+' : ''}₹{measurement.diff.toFixed(2)})
              </strong>{' '}
              • {measurement.bars} bars • {measurement.days}d
            </Typography>
          )}
          {measurePoints.length > 0 && (
            <Chip
              size="small"
              label="Clear"
              onClick={() => setMeasurePoints([])}
              sx={{ height: 20, fontSize: '0.68rem', color: '#CBD5E1' }}
            />
          )}
        </Box>
      )}

      {/* Draw Line Helper Strip */}
      {drawMode && (
        <Box
          sx={{
            px: 1.5,
            py: 0.6,
            borderRadius: 1.5,
            bgcolor: 'rgba(11, 18, 34, 0.9)',
            border: '1px solid rgba(245, 158, 11, 0.35)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 1,
          }}
        >
          <Typography variant="caption" sx={{ color: draftPoint ? '#FBBF24' : '#94A3B8' }}>
            {draftPoint ? (
              <>
                Start: <strong>{draftPoint.date}</strong> (₹{draftPoint.price.toFixed(2)}) — move cursor &amp; click <strong>second point</strong> to place line.
              </>
            ) : (
              <>Click any <strong>first point</strong> on the chart to draw a support, resistance, or trendline...</>
            )}
          </Typography>
          {draftPoint && (
            <Chip
              size="small"
              label="Cancel"
              onClick={() => setDraftPoint(null)}
              sx={{ height: 20, fontSize: '0.68rem', color: '#CBD5E1' }}
            />
          )}
        </Box>
      )}

      {/* Price + Moving Averages + Volume Candlestick Chart (Single Screen, No Bottom Volume Bars) */}
      <Box
        ref={(el) => {
          chartContainerRef.current = el;
          if (el && !el.__wheelBound) {
            el.__wheelBound = true;
            el.addEventListener(
              'wheel',
              (e) => {
                e.preventDefault();
                e.stopPropagation();
                const now = Date.now();
                if (el.__lastZoomTs && now - el.__lastZoomTs < 90) return;
                el.__lastZoomTs = now;
                if (e.deltaY < 0) handleZoomIn();
                else if (e.deltaY > 0) handleZoomOut();
              },
              { passive: false }
            );
          }
        }}
        onClickCapture={(e) => {
          lastClientYRef.current = e.clientY;
        }}
        onMouseDown={(e) => {
          lastClientYRef.current = e.clientY;
          if (e.button !== 0 || measureMode || drawMode) return;
          dragRef.current = { active: true, startX: e.clientX, startY: e.clientY, startOffset: endOffset, startYOffset: yOffset };
          setIsDragging(true);
        }}
        onMouseMove={(e) => {
          lastClientYRef.current = e.clientY;
          const mapped = getExactPriceFromClientY(e.clientY);
          if (mapped) {
            setCrosshair((prev) => (prev ? { ...prev, y: mapped.relY, price: mapped.price } : prev));
          }
          if (!dragRef.current.active) return;
          const width = e.currentTarget.clientWidth || 800;
          const dx = e.clientX - dragRef.current.startX;
          const barsDelta = Math.round((dx / width) * visibleCount);
          const nextOffset = Math.max(minPanOffset, Math.min(maxPanOffset, dragRef.current.startOffset + barsDelta));
          setEndOffset(nextOffset);

          if (typeof yMin === 'number' && typeof yMax === 'number' && yMax > yMin) {
            const dy = e.clientY - dragRef.current.startY;
            const priceSpan = yMax - yMin;
            const priceDelta = (dy / Math.max(1, priceHeight - 60)) * priceSpan;
            setYOffset(dragRef.current.startYOffset + priceDelta);
          }
        }}
        onMouseUp={() => {
          dragRef.current.active = false;
          setIsDragging(false);
        }}
        onMouseLeave={() => {
          dragRef.current.active = false;
          setIsDragging(false);
        }}
        sx={{
          position: 'relative',
          width: '100%',
          height: priceHeight,
          userSelect: 'none',
          cursor: measureMode || drawMode ? 'crosshair' : isDragging ? 'grabbing' : 'grab',
        }}
      >
        {/* Groww-style Top-Left OHLCV HUD */}
        {activeCandle && (
          <Box
            sx={{
              position: 'absolute',
              top: 6,
              left: 10,
              zIndex: 5,
              pointerEvents: 'none',
              display: 'flex',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 1.25,
              px: 1.2,
              py: 0.45,
              borderRadius: 1,
              bgcolor: 'rgba(11, 18, 34, 0.78)',
              border: '1px solid rgba(148, 163, 184, 0.16)',
              backdropFilter: 'blur(4px)',
              fontSize: '0.73rem',
            }}
          >
            <span style={{ color: '#94A3B8', fontWeight: 600 }}>{activeCandle.date}</span>
            <span style={{ color: '#CBD5E1' }}>O <strong style={{ color: '#F8FAFC' }}>₹{Number(activeCandle.open).toFixed(2)}</strong></span>
            <span style={{ color: '#CBD5E1' }}>H <strong style={{ color: '#F8FAFC' }}>₹{Number(activeCandle.high).toFixed(2)}</strong></span>
            <span style={{ color: '#CBD5E1' }}>L <strong style={{ color: '#F8FAFC' }}>₹{Number(activeCandle.low).toFixed(2)}</strong></span>
            <span style={{ color: '#CBD5E1' }}>C <strong style={{ color: '#F8FAFC' }}>₹{Number(activeCandle.close).toFixed(2)}</strong></span>
            <strong style={{ color: activePct >= 0 ? '#00E5A3' : '#FF4D6D' }}>
              {activePct >= 0 ? '+' : ''}{activePct.toFixed(2)}%
            </strong>
            <span style={{ color: '#CBD5E1' }}>
              Vol <strong style={{ color: '#00C2FF' }}>{formatVolume(activeCandle.volume)}</strong>{' '}
              <span style={{ color: '#64748B' }}>({Number(activeCandle.rvol || 1).toFixed(2)}x)</span>
            </span>
          </Box>
        )}

        <ResponsiveContainer>
          <ComposedChart
            data={enrichedData}
            onClick={handleChartClick}
            onMouseMove={(state) => {
              const pt = state?.activePayload?.[0]?.payload;
              if (pt) {
                if (!pt.isSpacer) setHoveredCandle(pt);
                const coord = state?.activeCoordinate;
                const mapped = getExactPriceFromClientY(lastClientYRef.current);
                if (coord && Number.isFinite(coord.x) && mapped) {
                  const dStr = pt.isSpacer ? '' : String(pt.date || '');
                  let dateLabel = dStr;
                  if (dStr.length >= 10) {
                    const dt = new Date(dStr.slice(0, 10));
                    if (Number.isFinite(dt.getTime())) {
                      const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
                      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
                      dateLabel = `${days[dt.getDay()]} ${dt.getDate()} ${months[dt.getMonth()]} '${String(dt.getFullYear()).slice(2)}`;
                      if (dStr.length > 10) dateLabel += ` ${dStr.slice(11, 16)}`;
                    }
                  }
                  setCrosshair({ x: coord.x, y: mapped.relY, dateLabel, price: mapped.price });
                }
                if (measureMode && measureDragEdgeRef.current !== null && measurePoints.length === 2) {
                  const idx = data.findIndex((item) => item.date === pt.date);
                  if (idx !== -1) {
                    const exactPrice = mapped ? mapped.price : Number(pt.close);
                    const updated = { date: pt.date, close: exactPrice, index: idx };
                    setMeasurePoints((prev) => {
                      if (prev.length !== 2) return prev;
                      return measureDragEdgeRef.current === 0 ? [updated, prev[1]] : [prev[0], updated];
                    });
                  }
                }
              }
            }}
            onMouseDown={(state) => {
              if (!measureMode || measurePoints.length !== 2) return;
              const pt = state?.activePayload?.[0]?.payload;
              if (!pt) return;
              const idx = data.findIndex((item) => item.date === pt.date);
              if (idx === -1) return;
              const dist0 = Math.abs(idx - measurePoints[0].index);
              const dist1 = Math.abs(idx - measurePoints[1].index);
              measureDragEdgeRef.current = dist0 <= dist1 ? 0 : 1;
            }}
            onMouseUp={() => {
              measureDragEdgeRef.current = null;
            }}
            onMouseLeave={() => {
              setHoveredCandle(null);
              setCrosshair(null);
            }}
            margin={{ top: 34, right: 12, left: 4, bottom: 0 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
            <XAxis
              dataKey="date"
              tick={{ fill: '#94A3B8', fontSize: 11 }}
              minTickGap={42}
              tickFormatter={(d) => {
                if (typeof d !== 'string') return d;
                if (d.startsWith('__spacer_')) return '';
                const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
                if (d.length >= 10) {
                  const yr = d.slice(0, 4);
                  const mo = parseInt(d.slice(5, 7), 10);
                  const dd = d.slice(8, 10);
                  const mName = months[mo - 1] || d.slice(5, 7);
                  if (d.length > 10) {
                    return `${mName} ${dd} ${d.slice(11, 16)}`;
                  }
                  // Adaptive Groww-style axis: day-level when zoomed in, month+year when zoomed out
                  if (visibleCount <= 75) {
                    return `${mName} ${dd}`;
                  }
                  return `${mName} '${yr.slice(2)}`;
                }
                return d;
              }}
            />
            <YAxis domain={[yMin, yMax]} allowDataOverflow tick={{ fill: '#94A3B8', fontSize: 11 }} width={60} orientation="right" />
            <RechartsTooltip
              content={() => null}
              cursor={{ stroke: 'rgba(148, 163, 184, 0.45)', strokeDasharray: '3 3' }}
            />
            <Legend wrapperStyle={{ fontSize: 11, paddingTop: 2 }} />

            {measurement && (
              <ReferenceArea
                x1={measurement.first.date}
                x2={measurement.second.date}
                y1={Math.min(measurement.first.close, measurement.second.close)}
                y2={Math.max(measurement.first.close, measurement.second.close)}
                fill={measurement.pct >= 0 ? '#00E5A3' : '#FF4D6D'}
                fillOpacity={0.14}
                stroke={measurement.pct >= 0 ? '#00E5A3' : '#FF4D6D'}
                strokeOpacity={0.45}
                label={{
                  value: `${measurement.pct >= 0 ? '+' : ''}${measurement.pct.toFixed(2)}%  (${measurement.diff >= 0 ? '+' : ''}₹${measurement.diff.toFixed(2)})  •  ${measurement.bars} bars • ${measurement.days}d`,
                  position: 'insideTop',
                  fill: '#F8FAFC',
                  fontSize: 12,
                  fontWeight: 700,
                }}
              />
            )}
            {measurePoints.map((pt, i) => (
              <ReferenceLine
                key={`mp-${i}`}
                y={pt.close}
                stroke="#00C2FF"
                strokeDasharray="3 3"
                strokeOpacity={0.7}
              />
            ))}

            {/* User-drawn Support / Resistance / Trendlines */}
            {drawnLines.map((ln) => {
              const seg = clipLineToVisible(ln.p1, ln.p2);
              if (!seg) return null;
              const visMaxIdx = visStartIdx + realBarCount - 1;
              return (
                <React.Fragment key={ln.id}>
                  <ReferenceLine
                    segment={seg}
                    stroke="#F59E0B"
                    strokeWidth={2}
                    ifOverflow="extendDomain"
                  />
                  {ln.p1.index >= visStartIdx && ln.p1.index <= visMaxIdx && (
                    <ReferenceDot x={ln.p1.date} y={ln.p1.price} r={3.5} fill="#FBBF24" stroke="#0B1120" strokeWidth={1.5} />
                  )}
                  {ln.p2.index >= visStartIdx && ln.p2.index <= visMaxIdx && (
                    <ReferenceDot x={ln.p2.date} y={ln.p2.price} r={3.5} fill="#FBBF24" stroke="#0B1120" strokeWidth={1.5} />
                  )}
                </React.Fragment>
              );
            })}

            {/* Live Preview Line while placing 2nd point */}
            {drawMode && draftPoint && hoveredCandle && crosshair?.price != null && (() => {
              const hIdx = data.findIndex((item) => item.date === hoveredCandle.date);
              if (hIdx === -1) return null;
              const seg = clipLineToVisible(draftPoint, { date: hoveredCandle.date, price: crosshair.price, index: hIdx });
              if (!seg) return null;
              return (
                <>
                  <ReferenceLine
                    segment={seg}
                    stroke="#FBBF24"
                    strokeWidth={1.75}
                    strokeDasharray="4 4"
                    ifOverflow="extendDomain"
                  />
                  <ReferenceDot x={draftPoint.date} y={draftPoint.price} r={4} fill="#FBBF24" stroke="#0B1120" strokeWidth={1.5} />
                </>
              );
            })()}

            {chartStyle === 'line' ? (
              <Line type="monotone" dataKey="close" name="Close" stroke="#F8FAFC" strokeWidth={2} dot={false} activeDot={false} isAnimationActive={false} />
            ) : (
              <Bar
                dataKey="hlRange"
                name={chartStyle === 'volume_candles' ? 'Volume Candles (OHLC)' : 'Candles (OHLC)'}
                isAnimationActive={false}
                shape={<CandleShape volumeWeighted={chartStyle === 'volume_candles'} showPurpleDots={showPurpleDots} />}
              />
            )}

            {MA_OVERLAYS.filter((ma) => activeMAs.includes(ma.key)).map((ma) => (
              <Line
                key={ma.key}
                type="monotone"
                dataKey={ma.key}
                name={ma.label}
                stroke={ma.color}
                strokeWidth={1.5}
                strokeDasharray={ma.dash}
                dot={false}
                activeDot={false}
                isAnimationActive={false}
              />
            ))}
          </ComposedChart>
        </ResponsiveContainer>

        {/* Groww-style Crosshair Horizontal Line + Axis Pill Badges */}
        {crosshair && (
          <>
            <Box
              sx={{
                position: 'absolute',
                left: 4,
                right: 72,
                top: crosshair.y,
                borderTop: '1px dashed rgba(148, 163, 184, 0.45)',
                pointerEvents: 'none',
                zIndex: 4,
              }}
            />
            <Box
              sx={{
                position: 'absolute',
                right: 6,
                top: crosshair.y - 10,
                px: 0.75,
                py: 0.15,
                borderRadius: 0.75,
                bgcolor: '#0F172A',
                border: '1px solid rgba(148, 163, 184, 0.45)',
                color: '#F8FAFC',
                fontSize: '0.7rem',
                fontWeight: 700,
                pointerEvents: 'none',
                zIndex: 6,
              }}
            >
              {crosshair.price.toFixed(2)}
            </Box>
            {crosshair.dateLabel && (
              <Box
                sx={{
                  position: 'absolute',
                  left: Math.max(8, crosshair.x - 46),
                  bottom: 22,
                  px: 0.85,
                  py: 0.2,
                  borderRadius: 0.75,
                  bgcolor: '#0F172A',
                  border: '1px solid rgba(148, 163, 184, 0.45)',
                  color: '#F8FAFC',
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  whiteSpace: 'nowrap',
                  pointerEvents: 'none',
                  zIndex: 6,
                }}
              >
                {crosshair.dateLabel}
              </Box>
            )}
          </>
        )}
      </Box>

      {/* Bottom Volume Bars: shown ONLY in standard Candles mode */}
      {chartStyle === 'candles' && (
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
                <ReferenceLine y={avgVol30} stroke="#00C2FF" strokeDasharray="3 3" strokeOpacity={0.75} />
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
      )}
    </Box>
  );
}
