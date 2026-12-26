import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Checkbox,
  Chip,
  Divider,
  IconButton,
  Popover,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from '@mui/material';
import ZoomInIcon from '@mui/icons-material/ZoomIn';
import ZoomOutIcon from '@mui/icons-material/ZoomOut';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import StraightenIcon from '@mui/icons-material/Straighten';
import TimelineIcon from '@mui/icons-material/Timeline';
import UndoIcon from '@mui/icons-material/Undo';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import CloseIcon from '@mui/icons-material/Close';
import TuneIcon from '@mui/icons-material/Tune';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceArea,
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
  { key: 'ema50', label: 'EMA 50', color: '#FFB020', dash: undefined },
  { key: 'ema200', label: 'EMA 200', color: '#E879F9', dash: '5 3' },
];

const INDICATOR_OPTIONS = [
  { key: 'volume', label: 'Volume', shortLabel: 'Vol', color: '#00C2FF', desc: 'Volume bars + 30D average' },
  { key: 'rsi', label: 'RSI (14)', shortLabel: 'RSI (14)', color: '#A78BFA', desc: 'Momentum oscillator (30 / 70)' },
  { key: 'roc', label: 'ROC (14)', shortLabel: 'ROC (14)', color: '#38BDF8', desc: 'Rate of Change % vs 14 bars ago' },
  { key: 'adx', label: 'ADX (14)', shortLabel: 'ADX (14)', color: '#F59E0B', desc: 'Trend strength + DI+ / DI-' },
];

const DEFAULT_INDICATORS = ['volume'];
const DEFAULT_WEIGHTS = { price: 3.1, volume: 1.0, rsi: 1.0, roc: 1.0, adx: 1.05 };
const WEIGHTS_STORAGE_KEY = 'pulsescan_chart_pane_weights_v1';

const loadSavedWeights = () => {
  try {
    const raw = localStorage.getItem(WEIGHTS_STORAGE_KEY);
    if (!raw) return DEFAULT_WEIGHTS;
    const parsed = JSON.parse(raw);
    return {
      price: Number(parsed.price) > 0.5 ? Number(parsed.price) : DEFAULT_WEIGHTS.price,
      volume: Number(parsed.volume) > 0.25 ? Number(parsed.volume) : DEFAULT_WEIGHTS.volume,
      rsi: Number(parsed.rsi) > 0.25 ? Number(parsed.rsi) : DEFAULT_WEIGHTS.rsi,
      roc: Number(parsed.roc) > 0.25 ? Number(parsed.roc) : DEFAULT_WEIGHTS.roc,
      adx: Number(parsed.adx) > 0.25 ? Number(parsed.adx) : DEFAULT_WEIGHTS.adx,
    };
  } catch {
    return DEFAULT_WEIGHTS;
  }
};

export const formatVolume = (vol) => {
  if (vol === null || vol === undefined) return '-';
  if (vol >= 10000000) return `${(vol / 10000000).toFixed(2)} Cr`;
  if (vol >= 100000) return `${(vol / 100000).toFixed(2)} L`;
  return Number(vol).toLocaleString('en-IN');
};

export const calcChartAvgVol30 = (data = []) => {
  if (!data || !data.length) return 0;
  const tail30 = data.slice(-30);
  const meanVol = tail30.reduce((acc, item) => acc + (Number(item.volume) || 0), 0) / Math.max(tail30.length, 1);
  return Math.round(meanVol);
};

// Compute RSI(14), ROC(14), and ADX(14) +DI/-DI using standard Wilder smoothing
const computeTechnicalIndicators = (bars = []) => {
  const n = bars.length;
  const rsiArr = new Array(n).fill(null);
  const rocArr = new Array(n).fill(null);
  const adxArr = new Array(n).fill(null);
  const plusDiArr = new Array(n).fill(null);
  const minusDiArr = new Array(n).fill(null);
  const period = 14;

  if (!n) {
    return { rsiArr, rocArr, adxArr, plusDiArr, minusDiArr };
  }

  const closes = bars.map((b) => Number(b.close) || 0);
  const highs = bars.map((b) => Number(b.high ?? b.close) || 0);
  const lows = bars.map((b) => Number(b.low ?? b.close) || 0);

  // ROC (14)
  for (let i = period; i < n; i++) {
    const prev = closes[i - period];
    if (prev > 0) {
      rocArr[i] = Number((((closes[i] - prev) / prev) * 100).toFixed(2));
    }
  }

  // RSI (14) — Wilder's smoothing
  if (n > period) {
    let gainSum = 0;
    let lossSum = 0;
    for (let i = 1; i <= period; i++) {
      const diff = closes[i] - closes[i - 1];
      if (diff >= 0) gainSum += diff;
      else lossSum += -diff;
    }
    let avgGain = gainSum / period;
    let avgLoss = lossSum / period;
    rsiArr[period] = avgLoss === 0 ? 100 : Number((100 - 100 / (1 + avgGain / avgLoss)).toFixed(2));

    for (let i = period + 1; i < n; i++) {
      const diff = closes[i] - closes[i - 1];
      const gain = diff >= 0 ? diff : 0;
      const loss = diff < 0 ? -diff : 0;
      avgGain = (avgGain * (period - 1) + gain) / period;
      avgLoss = (avgLoss * (period - 1) + loss) / period;
      rsiArr[i] = avgLoss === 0 ? 100 : Number((100 - 100 / (1 + avgGain / avgLoss)).toFixed(2));
    }
  }

  // ADX (14), +DI (14), -DI (14) — Wilder's smoothing
  if (n > period) {
    const tr = new Array(n).fill(0);
    const plusDm = new Array(n).fill(0);
    const minusDm = new Array(n).fill(0);

    for (let i = 1; i < n; i++) {
      const hDiff = highs[i] - highs[i - 1];
      const lDiff = lows[i - 1] - lows[i];
      plusDm[i] = hDiff > lDiff && hDiff > 0 ? hDiff : 0;
      minusDm[i] = lDiff > hDiff && lDiff > 0 ? lDiff : 0;
      tr[i] = Math.max(
        highs[i] - lows[i],
        Math.abs(highs[i] - closes[i - 1]),
        Math.abs(lows[i] - closes[i - 1])
      );
    }

    let tr14 = 0;
    let pDm14 = 0;
    let mDm14 = 0;
    for (let i = 1; i <= period; i++) {
      tr14 += tr[i];
      pDm14 += plusDm[i];
      mDm14 += minusDm[i];
    }

    const dxArr = new Array(n).fill(null);
    const calcDi = (i) => {
      const pdi = tr14 > 0 ? (100 * pDm14) / tr14 : 0;
      const mdi = tr14 > 0 ? (100 * mDm14) / tr14 : 0;
      plusDiArr[i] = Number(pdi.toFixed(2));
      minusDiArr[i] = Number(mdi.toFixed(2));
      const sum = pdi + mdi;
      dxArr[i] = sum > 0 ? (100 * Math.abs(pdi - mdi)) / sum : 0;
    };
    calcDi(period);

    for (let i = period + 1; i < n; i++) {
      tr14 = tr14 - tr14 / period + tr[i];
      pDm14 = pDm14 - pDm14 / period + plusDm[i];
      mDm14 = mDm14 - mDm14 / period + minusDm[i];
      calcDi(i);
    }

    const adxSeedEnd = period * 2 - 1;
    if (n > adxSeedEnd) {
      let dxSum = 0;
      let count = 0;
      for (let i = period; i <= adxSeedEnd; i++) {
        if (dxArr[i] !== null) {
          dxSum += dxArr[i];
          count++;
        }
      }
      if (count > 0) {
        let adx = dxSum / count;
        adxArr[adxSeedEnd] = Number(adx.toFixed(2));
        for (let i = adxSeedEnd + 1; i < n; i++) {
          if (dxArr[i] !== null) {
            adx = (adx * (period - 1) + dxArr[i]) / period;
            adxArr[i] = Number(adx.toFixed(2));
          }
        }
      }
    }
  }

  return { rsiArr, rocArr, adxArr, plusDiArr, minusDiArr };
};

const formatDateTick = (d, visibleCount) => {
  if (typeof d !== 'string') return d;
  if (d.startsWith('__spacer_')) return '';
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  if (d.length >= 10) {
    const yr = d.slice(0, 4);
    const mo = parseInt(d.slice(5, 7), 10);
    const dd = d.slice(8, 10);
    const mName = months[mo - 1] || d.slice(5, 7);
    if (d.length > 10) return `${mName} ${dd} ${d.slice(11, 16)}`;
    if (visibleCount <= 75) return `${mName} ${dd}`;
    return `${mName} '${yr.slice(2)}`;
  }
  return d;
};

const formatFullDateLabel = (dStr) => {
  if (!dStr || dStr.startsWith('__spacer_')) return '';
  if (dStr.length >= 10) {
    const dt = new Date(dStr.slice(0, 10));
    if (Number.isFinite(dt.getTime())) {
      const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      let label = `${days[dt.getDay()]} ${dt.getDate()} ${months[dt.getMonth()]} '${String(dt.getFullYear()).slice(2)}`;
      if (dStr.length > 10) label += ` ${dStr.slice(11, 16)}`;
      return label;
    }
  }
  return dStr;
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
  const color = isUp ? '#00F5B5' : '#FF4D73';
  const centerX = x + width / 2;

  const span = high - low;
  const ratio = span > 0 ? height / span : 0;
  const yOpen = span > 0 ? y + (high - open) * ratio : y;
  const yClose = span > 0 ? y + (high - close) * ratio : y;
  const bodyTop = Math.min(yOpen, yClose);
  const bodyHeight = Math.max(Math.abs(yClose - yOpen), 1.6);

  const baseWidth = Math.max(width, 3);
  let candleWidth = Math.max(2.5, baseWidth * 0.58);
  if (volumeWeighted) {
    const scale = Math.min(Math.max(0.5 + Math.min(rvol, 2.5) * 0.19, 0.5), 0.98);
    candleWidth = Math.max(2.5, baseWidth * scale);
  }

  return (
    <g>
      <line x1={centerX} y1={y} x2={centerX} y2={y + height} stroke={color} strokeWidth={1.5} />
      <rect
        x={centerX - candleWidth / 2}
        y={bodyTop}
        width={candleWidth}
        height={bodyHeight}
        fill={color}
        fillOpacity={isUp ? 0.94 : 0.96}
        stroke={color}
        strokeWidth={0.75}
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

// Memoized Price Chart SVG so crosshair motion & resizing lower panes do NOT thrash React
const PriceChartSvg = memo(function PriceChartSvg({
  enrichedData,
  yMin,
  yMax,
  showXAxis,
  visibleCount,
  chartStyle,
  showPurpleDots,
  activeMAs,
  measurement,
  measurePoints,
  onChartClick,
  onMouseMove,
  onMouseDown,
  onMouseUp,
  onMouseLeave,
}) {
  return (
    <ResponsiveContainer>
      <ComposedChart
        syncId="stockChart"
        data={enrichedData}
        onClick={onChartClick}
        onMouseMove={onMouseMove}
        onMouseDown={onMouseDown}
        onMouseUp={onMouseUp}
        onMouseLeave={onMouseLeave}
        margin={{ top: 10, right: 12, left: 4, bottom: 0 }}
      >
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.08)" />
        <XAxis
          dataKey="date"
          hide={!showXAxis}
          tick={{ fill: '#94A3B8', fontSize: 10.5 }}
          minTickGap={42}
          height={showXAxis ? 22 : 0}
          tickFormatter={(d) => formatDateTick(d, visibleCount)}
        />
        <YAxis domain={[yMin, yMax]} allowDataOverflow tick={{ fill: '#94A3B8', fontSize: 10.5 }} width={60} orientation="right" />
        <RechartsTooltip
          content={() => null}
          cursor={{ stroke: 'rgba(56, 189, 248, 0.5)', strokeDasharray: '3 3', strokeWidth: 1 }}
        />

        {measurement && (
          <ReferenceArea
            x1={measurement.first.date}
            x2={measurement.second.date}
            y1={Math.min(measurement.first.close, measurement.second.close)}
            y2={Math.max(measurement.first.close, measurement.second.close)}
            fill={measurement.pct >= 0 ? '#00E5A3' : '#FF4D6D'}
            fillOpacity={0.14}
            stroke={measurement.pct >= 0 ? '#00E5A3' : '#FF4D6D'}
            strokeOpacity={0.5}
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
            strokeOpacity={0.75}
          />
        ))}

        {chartStyle === 'line' ? (
          <Line
            type="monotone"
            dataKey="close"
            name="Close"
            stroke="#F8FAFC"
            strokeWidth={1.8}
            dot={false}
            activeDot={false}
            isAnimationActive={false}
          />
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
  );
});

// Memoized Indicator Chart SVG (Volume / RSI / ROC / ADX) — isolated GPU-composited pane
const IndicatorChartSvg = memo(function IndicatorChartSvg({
  indKey,
  enrichedData,
  avgVol30,
  rocDomain,
  adxMax,
  isBottomPane,
  visibleCount,
  onMouseMove,
  onMouseLeave,
}) {
  return (
    <ResponsiveContainer>
      <ComposedChart
        syncId="stockChart"
        data={enrichedData}
        margin={{ top: 20, right: 12, left: 4, bottom: isBottomPane ? 2 : 0 }}
        onMouseMove={onMouseMove}
        onMouseLeave={onMouseLeave}
      >
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.07)" />
        <XAxis
          dataKey="date"
          hide={!isBottomPane}
          tick={{ fill: '#94A3B8', fontSize: 10 }}
          minTickGap={42}
          height={isBottomPane ? 21 : 0}
          tickFormatter={(d) => formatDateTick(d, visibleCount)}
        />
        <RechartsTooltip
          content={() => null}
          cursor={{ stroke: 'rgba(56, 189, 248, 0.5)', strokeDasharray: '3 3', strokeWidth: 1 }}
        />

        {indKey === 'volume' && (
          <>
            <YAxis
              tick={{ fill: '#94A3B8', fontSize: 9.5 }}
              width={60}
              orientation="right"
              tickFormatter={(v) => formatVolume(v)}
            />
            {avgVol30 > 0 && (
              <ReferenceLine y={avgVol30} stroke="#00C2FF" strokeDasharray="3 3" strokeOpacity={0.75} />
            )}
            <Bar dataKey="volume" name="Volume" isAnimationActive={false} minPointSize={3}>
              {enrichedData.map((entry, idx) => (
                <Cell
                  key={`vol-${idx}`}
                  fill={entry.isSpacer ? 'transparent' : entry.isUp ? '#00F5B5' : '#FF4D73'}
                  fillOpacity={entry.isSpacer ? 0 : entry.rvol >= 2 ? 0.9 : 0.58}
                />
              ))}
            </Bar>
          </>
        )}

        {indKey === 'rsi' && (
          <>
            <YAxis
              domain={[0, 100]}
              ticks={[30, 50, 70]}
              tick={{ fill: '#94A3B8', fontSize: 9.5 }}
              width={60}
              orientation="right"
            />
            <ReferenceArea y1={30} y2={70} fill="#A78BFA" fillOpacity={0.09} />
            <ReferenceLine y={70} stroke="#FF4D73" strokeDasharray="3 3" strokeOpacity={0.72} />
            <ReferenceLine y={50} stroke="#64748B" strokeDasharray="2 3" strokeOpacity={0.45} />
            <ReferenceLine y={30} stroke="#00F5B5" strokeDasharray="3 3" strokeOpacity={0.72} />
            <Line
              type="monotone"
              dataKey="rsi"
              name="RSI (14)"
              stroke="#A78BFA"
              strokeWidth={1.5}
              dot={false}
              activeDot={{ r: 3, fill: '#C4B5FD', stroke: '#0B1120', strokeWidth: 1 }}
              connectNulls={false}
              isAnimationActive={false}
            />
          </>
        )}

        {indKey === 'roc' && (
          <>
            <YAxis
              domain={rocDomain}
              tick={{ fill: '#94A3B8', fontSize: 9.5 }}
              width={60}
              orientation="right"
              tickFormatter={(v) => `${Number(v).toFixed(0)}%`}
            />
            <ReferenceLine y={0} stroke="#94A3B8" strokeDasharray="3 3" strokeOpacity={0.72} />
            <Line
              type="monotone"
              dataKey="roc"
              name="ROC (14)"
              stroke="#38BDF8"
              strokeWidth={1.5}
              dot={false}
              activeDot={{ r: 3, fill: '#7DD3FC', stroke: '#0B1120', strokeWidth: 1 }}
              connectNulls={false}
              isAnimationActive={false}
            />
          </>
        )}

        {indKey === 'adx' && (
          <>
            <YAxis
              domain={[0, adxMax]}
              ticks={[20, 25, 40]}
              tick={{ fill: '#94A3B8', fontSize: 9.5 }}
              width={60}
              orientation="right"
            />
            <ReferenceLine y={25} stroke="#FBBF24" strokeDasharray="3 3" strokeOpacity={0.82} />
            <ReferenceLine y={20} stroke="#64748B" strokeDasharray="2 3" strokeOpacity={0.42} />
            <Line
              type="monotone"
              dataKey="plusDi"
              name="+DI"
              stroke="#00F5B5"
              strokeWidth={1.15}
              dot={false}
              activeDot={{ r: 2.6, fill: '#00F5B5' }}
              connectNulls={false}
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="minusDi"
              name="-DI"
              stroke="#FF4D73"
              strokeWidth={1.15}
              dot={false}
              activeDot={{ r: 2.6, fill: '#FF4D73' }}
              connectNulls={false}
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="adx"
              name="ADX (14)"
              stroke="#F59E0B"
              strokeWidth={1.55}
              dot={false}
              activeDot={{ r: 3, fill: '#FBBF24', stroke: '#0B1120', strokeWidth: 1 }}
              connectNulls={false}
              isAnimationActive={false}
            />
          </>
        )}
      </ComposedChart>
    </ResponsiveContainer>
  );
});

export function VolumeCandleChart({
  data = [],
  priceHeight = 320,
  volumeHeight = 120,
  interval = '1d',
  onIntervalChange = null,
}) {
  const [chartStyle, setChartStyle] = useState('candles');
  const [activeMAs, setActiveMAs] = useState(['sma10', 'sma20']);
  const [showPurpleDots, setShowPurpleDots] = useState(true);

  // Groww-style multi-select lower indicators (Volume selected by default)
  const [selectedIndicators, setSelectedIndicators] = useState(DEFAULT_INDICATORS);
  const [hiddenIndicators, setHiddenIndicators] = useState([]);
  const [indicatorMenuAnchor, setIndicatorMenuAnchor] = useState(null);

  // Draggable pane height weights (persisted in localStorage)
  const [paneWeights, setPaneWeights] = useState(loadSavedWeights);
  const [activeSplitter, setActiveSplitter] = useState(null);

  // Zoom & Pan state
  const DEFAULT_VISIBLE = 88;
  const DEFAULT_END_OFFSET = -15;
  const getInitialOffset = (len) => (len > 20 ? DEFAULT_END_OFFSET : 0);
  const [visibleCount, setVisibleCount] = useState(Math.min(DEFAULT_VISIBLE, data.length || DEFAULT_VISIBLE));
  const [endOffset, setEndOffset] = useState(getInitialOffset(data.length));

  // Measure & Draw Line tool state
  const [measureMode, setMeasureMode] = useState(false);
  const [measurePoints, setMeasurePoints] = useState([]);
  const [drawMode, setDrawMode] = useState(false);
  const [drawnLines, setDrawnLines] = useState([]);
  const [draftPoint, setDraftPoint] = useState(null);
  const [drawHoverPt, setDrawHoverPt] = useState(null);
  const [plotResizeTick, setPlotResizeTick] = useState(0);
  const [hoveredCandle, setHoveredCandle] = useState(null);
  const [yOffset, setYOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  // Direct DOM refs for ZERO-lag 60/120fps crosshair & floating volume count (0 React re-renders!)
  const chartContainerRef = useRef(null);
  const crosshairHRef = useRef(null);
  const crosshairPriceBadgeRef = useRef(null);
  const crosshairDateBadgeRef = useRef(null);
  const crosshairDateBottomRef = useRef(null);
  const volFloatRef = useRef(null);
  const lastClientYRef = useRef(null);
  const lastHoveredDateRef = useRef(null);
  const crosshairStateRef = useRef({ x: null, y: null, price: null, dateLabel: '' });
  const rafCrosshairRef = useRef(null);
  const rafPanRef = useRef(null);
  const dragRef = useRef({ active: false, startX: 0, startY: 0, startOffset: 0, startYOffset: 0 });
  const measureDragEdgeRef = useRef(null);
  const plotBoxCacheRef = useRef(null);
  const splitterDragRef = useRef(null);
  const paneWeightsRef = useRef(paneWeights);
  paneWeightsRef.current = paneWeights;

  const totalChartHeight = Math.max(300, Number(priceHeight) + Number(volumeHeight) + 52);
  const collapsedHeaderH = 26;
  const splitterH = 6;

  // Ordered panes
  const orderedSelectedIndicators = useMemo(
    () => INDICATOR_OPTIONS.map((o) => o.key).filter((k) => selectedIndicators.includes(k)),
    [selectedIndicators]
  );
  const visibleIndicatorKeys = useMemo(
    () => orderedSelectedIndicators.filter((k) => !hiddenIndicators.includes(k)),
    [orderedSelectedIndicators, hiddenIndicators]
  );
  const hiddenCount = orderedSelectedIndicators.length - visibleIndicatorKeys.length;
  const splitterCount = visibleIndicatorKeys.length; // 1 splitter between price & 1st visible, plus between adjacent visible panes
  const availablePlotH = Math.max(180, totalChartHeight - hiddenCount * collapsedHeaderH - splitterCount * splitterH);

  // Compute exact pixel heights from draggable pane weights (locked strictly inside totalChartHeight!)
  const { effectivePriceHeight, indicatorHeights } = useMemo(() => {
    const heights = {};
    if (!visibleIndicatorKeys.length) {
      return { effectivePriceHeight: availablePlotH, indicatorHeights: heights };
    }
    const keys = ['price', ...visibleIndicatorKeys];
    const totalWeight = keys.reduce((sum, k) => sum + (paneWeights[k] || 1), 0);
    const minPrice = Math.min(130, availablePlotH * 0.42);
    const minInd = 52;

    let priceH = Math.max(minPrice, Math.round((availablePlotH * (paneWeights.price || 3)) / totalWeight));
    let remaining = availablePlotH - priceH;
    const minTotalInd = visibleIndicatorKeys.length * minInd;
    if (remaining < minTotalInd) {
      remaining = minTotalInd;
      priceH = Math.max(minPrice, availablePlotH - remaining);
    }

    const indWeightSum = visibleIndicatorKeys.reduce((sum, k) => sum + (paneWeights[k] || 1), 0);
    let used = 0;
    visibleIndicatorKeys.forEach((k, idx) => {
      if (idx === visibleIndicatorKeys.length - 1) {
        heights[k] = Math.max(minInd, availablePlotH - priceH - used);
      } else {
        const h = Math.max(minInd, Math.round((remaining * (paneWeights[k] || 1)) / indWeightSum));
        heights[k] = h;
        used += h;
      }
    });

    // Final exact balance so sum === availablePlotH
    const indSum = visibleIndicatorKeys.reduce((s, k) => s + heights[k], 0);
    const finalPriceH = Math.max(minPrice, availablePlotH - indSum);
    return { effectivePriceHeight: finalPriceH, indicatorHeights: heights };
  }, [visibleIndicatorKeys, paneWeights, availablePlotH]);

  const lastVisibleIndicatorKey = visibleIndicatorKeys.length
    ? visibleIndicatorKeys[visibleIndicatorKeys.length - 1]
    : null;
  const showXAxisOnPrice = visibleIndicatorKeys.length === 0;

  // Save weights cleanly
  const commitWeights = useCallback((next) => {
    setPaneWeights(next);
    try {
      localStorage.setItem(WEIGHTS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  }, []);

  // Measure plot box safely & cache on resize / pane height change
  const measurePlotBox = useCallback(() => {
    const container = chartContainerRef.current;
    if (!container) return null;
    const containerRect = container.getBoundingClientRect();
    const gridEl = container.querySelector('.recharts-cartesian-grid');
    const yAxisEl = container.querySelector('.recharts-yAxis .recharts-cartesian-axis-line');
    const gridRect = gridEl ? gridEl.getBoundingClientRect() : null;
    const yRect = yAxisEl ? yAxisEl.getBoundingClientRect() : null;
    const top =
      yRect && yRect.height > 10
        ? yRect.top
        : gridRect && gridRect.height > 10
          ? gridRect.top
          : containerRect.top + 10;
    const height =
      yRect && yRect.height > 10
        ? yRect.height
        : gridRect && gridRect.height > 10
          ? gridRect.height
          : Math.max(1, containerRect.height - 32);
    const left = gridRect && gridRect.width > 10 ? gridRect.left : containerRect.left + 4;
    const width = gridRect && gridRect.width > 10 ? gridRect.width : Math.max(1, containerRect.width - 76);
    const box = {
      clientLeft: left,
      clientTop: top,
      relLeft: left - containerRect.left,
      relTop: top - containerRect.top,
      width,
      height,
      containerWidth: containerRect.width,
      containerHeight: containerRect.height,
    };
    plotBoxCacheRef.current = box;
    return box;
  }, []);

  // Always read live plot box geometry so cursor & horizontal line stay pixel-accurate (0px gap!)
  const getPlotBox = useCallback(() => measurePlotBox(), [measurePlotBox]);

  // Clear cached plot box whenever geometry changes
  useEffect(() => {
    plotBoxCacheRef.current = null;
    const raf = requestAnimationFrame(() => measurePlotBox());
    return () => cancelAnimationFrame(raf);
  }, [effectivePriceHeight, visibleIndicatorKeys, plotResizeTick, measurePlotBox]);

  // Update DOM crosshair elements directly inside rAF — ZERO React re-renders!
  const flushCrosshairDom = useCallback(() => {
    rafCrosshairRef.current = null;
    const cs = crosshairStateRef.current;
    const show = cs.y != null && cs.price != null;

    if (crosshairHRef.current) {
      if (show) {
        crosshairHRef.current.style.opacity = '1';
        crosshairHRef.current.style.transform = `translateY(${cs.y}px)`;
      } else {
        crosshairHRef.current.style.opacity = '0';
      }
    }
    if (crosshairPriceBadgeRef.current) {
      if (show) {
        crosshairPriceBadgeRef.current.style.opacity = '1';
        crosshairPriceBadgeRef.current.style.transform = `translateY(${cs.y - 10}px)`;
        crosshairPriceBadgeRef.current.textContent = Number(cs.price).toFixed(2);
      } else {
        crosshairPriceBadgeRef.current.style.opacity = '0';
      }
    }
    const dateEl = showXAxisOnPrice ? crosshairDateBadgeRef.current : crosshairDateBottomRef.current;
    const hideEl = showXAxisOnPrice ? crosshairDateBottomRef.current : crosshairDateBadgeRef.current;
    if (hideEl) hideEl.style.opacity = '0';
    if (dateEl) {
      if (cs.x != null && cs.dateLabel) {
        dateEl.style.opacity = '1';
        dateEl.style.transform = `translateX(${Math.max(8, cs.x - 48)}px)`;
        dateEl.textContent = cs.dateLabel;
      } else {
        dateEl.style.opacity = '0';
      }
    }
    if (volFloatRef.current) {
      if (cs.x != null && cs.volText) {
        volFloatRef.current.style.opacity = '1';
        volFloatRef.current.style.transform = `translateX(${Math.max(12, cs.x)}px) translateX(-50%)`;
        volFloatRef.current.textContent = cs.volText;
      } else {
        volFloatRef.current.style.opacity = '0';
      }
    }
  }, [showXAxisOnPrice]);

  const scheduleCrosshairDom = useCallback(() => {
    if (rafCrosshairRef.current == null) {
      rafCrosshairRef.current = requestAnimationFrame(flushCrosshairDom);
    }
  }, [flushCrosshairDom]);

  const hideCrosshairDom = useCallback(() => {
    crosshairStateRef.current = { x: null, y: null, price: null, dateLabel: '', volText: '' };
    scheduleCrosshairDom();
  }, [scheduleCrosshairDom]);

  // Precompute RSI(14), ROC(14), ADX(14) +DI/-DI once per dataset
  const indicatorsFull = useMemo(() => computeTechnicalIndicators(data), [data]);

  const { enrichedData, leftSpacerCount, avgVol30, yMin, yMax, visStartIdx, rocDomain, adxMax } = useMemo(() => {
    if (!data || !data.length) {
      return {
        enrichedData: [],
        leftSpacerCount: 0,
        avgVol30: 0,
        yMin: 'auto',
        yMax: 'auto',
        visStartIdx: 0,
        rocDomain: [-10, 10],
        adxMax: 60,
      };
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
    let minRoc = Infinity;
    let maxRoc = -Infinity;
    let maxAdxVal = 0;

    const mapped = sliced.map((d, relIdx) => {
      const gIdx = startIdx + relIdx;
      const lo = Number(d.low ?? d.close);
      const hi = Number(d.high ?? d.close);
      if (lo < minPrice) minPrice = lo;
      if (hi > maxPrice) maxPrice = hi;
      const vol = Number(d.volume) || 0;
      const rvol = meanVol > 0 ? vol / meanVol : 1;
      const isUp = Number(d.close) >= Number(d.open ?? d.close);
      const rsi = indicatorsFull.rsiArr[gIdx];
      const roc = indicatorsFull.rocArr[gIdx];
      const adx = indicatorsFull.adxArr[gIdx];
      const plusDi = indicatorsFull.plusDiArr[gIdx];
      const minusDi = indicatorsFull.minusDiArr[gIdx];
      if (roc !== null && Number.isFinite(roc)) {
        if (roc < minRoc) minRoc = roc;
        if (roc > maxRoc) maxRoc = roc;
      }
      if (adx !== null && adx > maxAdxVal) maxAdxVal = adx;
      if (plusDi !== null && plusDi > maxAdxVal) maxAdxVal = plusDi;
      if (minusDi !== null && minusDi > maxAdxVal) maxAdxVal = minusDi;
      return {
        ...d,
        hlRange: [lo, hi],
        rvol,
        isUp,
        rsi,
        roc,
        adx,
        plusDi,
        minusDi,
      };
    });

    for (let s = 0; s < rightSpacers; s++) {
      mapped.push({ date: `__spacer_r_${s}`, isSpacer: true });
    }
    const missingLeft = safeVisible - mapped.length;
    for (let s = 0; s < missingLeft; s++) {
      mapped.unshift({ date: `__spacer_l_${s}`, isSpacer: true });
    }

    const pad = Number.isFinite(maxPrice - minPrice) ? (maxPrice - minPrice) * 0.06 : 0;
    const baseMin = Number.isFinite(minPrice) ? Math.floor((minPrice - pad) * 100) / 100 : 'auto';
    const baseMax = Number.isFinite(maxPrice) ? Math.ceil((maxPrice + pad) * 100) / 100 : 'auto';
    const rocAbsMax = Number.isFinite(minRoc) && Number.isFinite(maxRoc)
      ? Math.max(5, Math.ceil(Math.max(Math.abs(minRoc), Math.abs(maxRoc)) * 1.15))
      : 10;
    return {
      enrichedData: mapped,
      leftSpacerCount: missingLeft,
      avgVol30: Math.round(meanVol),
      yMin: typeof baseMin === 'number' ? Math.round((baseMin + yOffset) * 100) / 100 : baseMin,
      yMax: typeof baseMax === 'number' ? Math.round((baseMax + yOffset) * 100) / 100 : baseMax,
      visStartIdx: startIdx,
      rocDomain: [
        Number.isFinite(minRoc) ? Math.floor(Math.min(minRoc, -1) * 1.15) : -rocAbsMax,
        Number.isFinite(maxRoc) ? Math.ceil(Math.max(maxRoc, 1) * 1.15) : rocAbsMax,
      ],
      adxMax: Math.max(50, Math.min(100, Math.ceil((maxAdxVal + 5) / 10) * 10)),
    };
  }, [data, visibleCount, endOffset, yOffset, indicatorsFull]);

  const getExactPriceFromClientY = useCallback(
    (clientY) => {
      const box = getPlotBox();
      if (!box || clientY == null || !Number.isFinite(yMin) || !Number.isFinite(yMax) || yMax <= yMin) {
        return null;
      }
      const clampedClientY = Math.max(box.clientTop, Math.min(box.clientTop + box.height, clientY));
      const ratio = (clampedClientY - box.clientTop) / box.height;
      const price = yMax - ratio * (yMax - yMin);
      const relY = clampedClientY - box.clientTop + box.relTop;
      return { price, relY };
    },
    [getPlotBox, yMin, yMax]
  );

  const globalStartIdx = visStartIdx - leftSpacerCount;
  const totalVisibleSlots = enrichedData.length;

  const clientToWorld = useCallback(
    (clientX, clientY) => {
      const box = getPlotBox();
      if (!box || !Number.isFinite(yMin) || !Number.isFinite(yMax) || yMax <= yMin || !totalVisibleSlots) return null;
      const clampedX = Math.max(box.clientLeft, Math.min(box.clientLeft + box.width, clientX));
      const clampedY = Math.max(box.clientTop, Math.min(box.clientTop + box.height, clientY));
      const xRatio = (clampedX - box.clientLeft) / box.width;
      const yRatio = (clampedY - box.clientTop) / box.height;
      const gIdx = globalStartIdx + xRatio * totalVisibleSlots - 0.5;
      const price = yMax - yRatio * (yMax - yMin);
      return {
        gIdx,
        price,
        relX: clampedX - box.clientLeft + box.relLeft,
        relY: clampedY - box.clientTop + box.relTop,
      };
    },
    [getPlotBox, yMin, yMax, globalStartIdx, totalVisibleSlots]
  );

  const worldToRel = useCallback(
    (pt, box) => {
      if (!pt || !box || !Number.isFinite(yMin) || !Number.isFinite(yMax) || yMax <= yMin || !totalVisibleSlots) return null;
      const x = box.relLeft + ((pt.gIdx - globalStartIdx + 0.5) / totalVisibleSlots) * box.width;
      const y = box.relTop + ((yMax - pt.price) / (yMax - yMin)) * box.height;
      return { x, y };
    },
    [yMin, yMax, globalStartIdx, totalVisibleSlots]
  );

  // Draggable horizontal pane splitter handlers (window-level mouse & touch listeners)
  const startSplitterDrag = useCallback(
    (upperKey, lowerKey, clientY) => {
      const upperH = upperKey === 'price' ? effectivePriceHeight : indicatorHeights[upperKey] || 80;
      const lowerH = indicatorHeights[lowerKey] || 80;
      const totalPairH = upperH + lowerH;
      const w = paneWeightsRef.current;
      const totalPairWeight = (w[upperKey] || 1) + (w[lowerKey] || 1);
      splitterDragRef.current = {
        upperKey,
        lowerKey,
        startY: clientY,
        startUpperH: upperH,
        totalPairH,
        totalPairWeight,
      };
      setActiveSplitter(`${upperKey}-${lowerKey}`);
    },
    [effectivePriceHeight, indicatorHeights]
  );

  useEffect(() => {
    if (!activeSplitter) return;
    let rafId = null;
    let pendingY = null;

    const applyResize = () => {
      rafId = null;
      const s = splitterDragRef.current;
      if (!s || pendingY == null) return;
      const dy = pendingY - s.startY;
      const minUpper = s.upperKey === 'price' ? 120 : 52;
      const minLower = 52;
      const nextUpperH = Math.max(minUpper, Math.min(s.totalPairH - minLower, s.startUpperH + dy));
      const ratio = nextUpperH / Math.max(1, s.totalPairH);
      const nextUpperW = Number((s.totalPairWeight * ratio).toFixed(4));
      const nextLowerW = Number((s.totalPairWeight * (1 - ratio)).toFixed(4));
      setPaneWeights((prev) => {
        const next = { ...prev, [s.upperKey]: nextUpperW, [s.lowerKey]: nextLowerW };
        paneWeightsRef.current = next;
        return next;
      });
    };

    const onMove = (e) => {
      const clientY = e.touches ? e.touches[0]?.clientY : e.clientY;
      if (clientY == null) return;
      if (e.cancelable) e.preventDefault();
      pendingY = clientY;
      if (rafId == null) rafId = requestAnimationFrame(applyResize);
    };

    const onUp = () => {
      if (rafId != null) cancelAnimationFrame(rafId);
      splitterDragRef.current = null;
      setActiveSplitter(null);
      try {
        localStorage.setItem(WEIGHTS_STORAGE_KEY, JSON.stringify(paneWeightsRef.current));
      } catch {
        // ignore
      }
      setPlotResizeTick((t) => t + 1);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    window.addEventListener('touchmove', onMove, { passive: false });
    window.addEventListener('touchend', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onUp);
      if (rafId != null) cancelAnimationFrame(rafId);
    };
  }, [activeSplitter]);

  useEffect(() => {
    setVisibleCount(Math.min(DEFAULT_VISIBLE, data.length || DEFAULT_VISIBLE));
    setEndOffset(getInitialOffset(data.length));
    setYOffset(0);
    setMeasurePoints([]);
    setDrawnLines([]);
    setDraftPoint(null);
    setDrawHoverPt(null);
    lastHoveredDateRef.current = null;
    setHoveredCandle(null);
  }, [data]);

  useEffect(() => {
    const el = chartContainerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      plotBoxCacheRef.current = null;
      setPlotResizeTick((t) => t + 1);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => () => {
    if (rafCrosshairRef.current != null) cancelAnimationFrame(rafCrosshairRef.current);
    if (rafPanRef.current != null) cancelAnimationFrame(rafPanRef.current);
  }, []);

  const toggleMA = (key) => {
    setActiveMAs((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const toggleIndicatorSelect = (key) => {
    setSelectedIndicators((prev) => {
      if (prev.includes(key)) {
        setHiddenIndicators((h) => h.filter((k) => k !== key));
        return prev.filter((k) => k !== key);
      }
      return [...prev, key];
    });
  };

  const toggleIndicatorVisibility = (key) => {
    setHiddenIndicators((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const removeIndicator = (key) => {
    setSelectedIndicators((prev) => prev.filter((k) => k !== key));
    setHiddenIndicators((prev) => prev.filter((k) => k !== key));
  };

  const minPanOffset = -Math.floor(visibleCount * 0.85);
  const maxPanOffset = Math.max(0, data.length - 5);

  const handleZoomIn = () => setVisibleCount((prev) => Math.max(15, Math.round(prev * 0.72)));
  const handleZoomOut = () => setVisibleCount((prev) => Math.min(data.length || 120, Math.round(prev * 1.38)));
  const handlePanLeft = () => setEndOffset((prev) => Math.min(maxPanOffset, prev + Math.max(5, Math.round(visibleCount * 0.25))));
  const handlePanRight = () => setEndOffset((prev) => Math.max(minPanOffset, prev - Math.max(5, Math.round(visibleCount * 0.25))));
  const handleResetZoom = () => {
    setVisibleCount(Math.min(DEFAULT_VISIBLE, data.length || DEFAULT_VISIBLE));
    setEndOffset(getInitialOffset(data.length));
    setYOffset(0);
    commitWeights(DEFAULT_WEIGHTS);
  };

  const handleChartClick = useCallback(
    (state) => {
      if (!measureMode) return;
      const clicked = state?.activePayload?.[0]?.payload;
      if (!clicked || clicked.isSpacer) return;
      const idx = data.findIndex((item) => item.date === clicked.date);
      if (idx === -1) return;
      const mapped = getExactPriceFromClientY(lastClientYRef.current);
      const exactPrice = mapped
        ? mapped.price
        : crosshairStateRef.current.price != null
          ? Number(crosshairStateRef.current.price)
          : Number(clicked.close);
      const point = { date: clicked.date, close: exactPrice, index: idx };
      setMeasurePoints((prev) => (prev.length === 0 || prev.length >= 2 ? [point] : [prev[0], point]));
    },
    [measureMode, data, getExactPriceFromClientY]
  );

  // Zero-lag mouse move handler for Price pane (updates refs + rAF, only triggers React if candle date changed!)
  const handlePriceMouseMove = useCallback(
    (state) => {
      const pt = state?.activePayload?.[0]?.payload;
      if (!pt) return;
      if (!pt.isSpacer && lastHoveredDateRef.current !== pt.date) {
        lastHoveredDateRef.current = pt.date;
        setHoveredCandle(pt);
      }
      const coord = state?.activeCoordinate;
      const mapped = getExactPriceFromClientY(lastClientYRef.current);
      if (coord && Number.isFinite(coord.x) && mapped) {
        crosshairStateRef.current = {
          x: coord.x,
          y: mapped.relY,
          price: mapped.price,
          dateLabel: pt.isSpacer ? '' : formatFullDateLabel(String(pt.date || '')),
          volText: pt.isSpacer ? '' : Number(pt.volume || 0).toLocaleString('en-IN'),
        };
        scheduleCrosshairDom();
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
    },
    [getExactPriceFromClientY, scheduleCrosshairDom, measureMode, measurePoints.length, data]
  );

  const handlePriceMouseDown = useCallback(
    (state) => {
      if (!measureMode || measurePoints.length !== 2) return;
      const pt = state?.activePayload?.[0]?.payload;
      if (!pt) return;
      const idx = data.findIndex((item) => item.date === pt.date);
      if (idx === -1) return;
      const dist0 = Math.abs(idx - measurePoints[0].index);
      const dist1 = Math.abs(idx - measurePoints[1].index);
      measureDragEdgeRef.current = dist0 <= dist1 ? 0 : 1;
    },
    [measureMode, measurePoints, data]
  );

  const handlePriceMouseUp = useCallback(() => {
    measureDragEdgeRef.current = null;
  }, []);

  const handlePaneMouseLeave = useCallback(() => {
    lastHoveredDateRef.current = null;
    setHoveredCandle(null);
    hideCrosshairDom();
  }, [hideCrosshairDom]);

  const handleIndMouseMove = useCallback(
    (state) => {
      const pt = state?.activePayload?.[0]?.payload;
      if (!pt) return;
      if (!pt.isSpacer && lastHoveredDateRef.current !== pt.date) {
        lastHoveredDateRef.current = pt.date;
        setHoveredCandle(pt);
      }
      const cx = state?.activeCoordinate?.x;
      if (Number.isFinite(cx)) {
        crosshairStateRef.current = {
          ...crosshairStateRef.current,
          x: cx,
          dateLabel: pt.isSpacer ? '' : formatFullDateLabel(String(pt.date || '')),
          volText: pt.isSpacer ? '' : Number(pt.volume || 0).toLocaleString('en-IN'),
        };
        scheduleCrosshairDom();
      }
    },
    [scheduleCrosshairDom]
  );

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

  const renderSplitter = (upperKey, lowerKey) => {
    const id = `${upperKey}-${lowerKey}`;
    const isActive = activeSplitter === id;
    return (
      <Box
        key={`split-${id}`}
        onMouseDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          startSplitterDrag(upperKey, lowerKey, e.clientY);
        }}
        onTouchStart={(e) => {
          if (e.touches.length !== 1) return;
          e.stopPropagation();
          startSplitterDrag(upperKey, lowerKey, e.touches[0].clientY);
        }}
        onDoubleClick={() => commitWeights(DEFAULT_WEIGHTS)}
        title="Drag up/down to resize • Double-click to reset"
        sx={{
          height: splitterH,
          width: '100%',
          cursor: 'ns-resize',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          position: 'relative',
          zIndex: 8,
          bgcolor: isActive ? 'rgba(0, 229, 163, 0.14)' : 'rgba(15, 23, 42, 0.55)',
          borderTop: isActive ? '1px solid rgba(0, 229, 163, 0.65)' : '1px solid rgba(56, 189, 248, 0.12)',
          borderBottom: isActive ? '1px solid rgba(56, 189, 248, 0.55)' : '1px solid rgba(15, 23, 42, 0.8)',
          transition: isActive ? 'none' : 'background-color 0.15s ease, border-color 0.15s ease',
          touchAction: 'none',
          '&:hover': {
            bgcolor: 'rgba(56, 189, 248, 0.12)',
            borderTopColor: 'rgba(0, 229, 163, 0.5)',
            '& .splitter-grip': {
              width: 58,
              bgcolor: '#00E5A3',
              boxShadow: '0 0 10px rgba(0, 229, 163, 0.9), 0 0 20px rgba(56, 189, 248, 0.65)',
            },
          },
        }}
      >
        <Box
          className="splitter-grip"
          sx={{
            width: isActive ? 68 : 34,
            height: 2.5,
            borderRadius: 2,
            bgcolor: isActive ? '#00E5A3' : 'rgba(148, 163, 184, 0.32)',
            boxShadow: isActive ? '0 0 12px rgba(0, 229, 163, 0.95), 0 0 22px rgba(56, 189, 248, 0.7)' : 'none',
            transition: isActive ? 'none' : 'all 0.16s ease',
          }}
        />
      </Box>
    );
  };

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: 0.35,
        userSelect: activeSplitter ? 'none' : 'auto',
      }}
    >
      {/* Row 1 (Ultra-Compact): Chart Mode + Timeframes + Overlays + Glowing Indicators Dropdown */}
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 0.5,
          px: 0.75,
          py: 0.25,
          borderRadius: 1.25,
          bgcolor: 'rgba(10, 16, 30, 0.88)',
          border: '1px solid rgba(56, 189, 248, 0.18)',
          boxShadow: '0 0 14px rgba(0, 194, 255, 0.05), inset 0 1px 0 rgba(255,255,255,0.04)',
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.65, flexWrap: 'wrap' }}>
          <ToggleButtonGroup
            size="small"
            exclusive
            value={chartStyle}
            onChange={(_, val) => {
              if (val) setChartStyle(val);
            }}
            sx={{
              '& .MuiToggleButton-root': {
                px: 0.9,
                py: 0.16,
                fontSize: '0.69rem',
                lineHeight: 1.2,
                textTransform: 'none',
                color: '#94A3B8',
                borderColor: 'rgba(56, 189, 248, 0.2)',
                '&.Mui-selected': {
                  bgcolor: 'rgba(0, 229, 163, 0.18)',
                  color: '#00F5B5',
                  fontWeight: 700,
                  boxShadow: 'inset 0 0 12px rgba(0, 229, 163, 0.2)',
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
                  px: 0.78,
                  py: 0.16,
                  fontSize: '0.69rem',
                  lineHeight: 1.2,
                  textTransform: 'none',
                  color: '#94A3B8',
                  borderColor: 'rgba(56, 189, 248, 0.2)',
                  '&.Mui-selected': {
                    bgcolor: 'rgba(0, 194, 255, 0.2)',
                    color: '#38BDF8',
                    fontWeight: 700,
                    boxShadow: 'inset 0 0 12px rgba(56, 189, 248, 0.25)',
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

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.45, flexWrap: 'wrap', ml: { xs: 0, md: 0.5 } }}>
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
                    fontSize: '0.68rem',
                    fontWeight: active ? 700 : 500,
                    bgcolor: active ? `${ma.color}22` : 'rgba(15,23,42,0.6)',
                    color: active ? ma.color : '#64748B',
                    border: active ? `1px solid ${ma.color}99` : '1px solid rgba(148,163,184,0.16)',
                    boxShadow: active ? `0 0 10px ${ma.color}33` : 'none',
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
                  fontSize: '0.68rem',
                  fontWeight: showPurpleDots ? 700 : 500,
                  bgcolor: showPurpleDots ? 'rgba(192, 132, 252, 0.18)' : 'rgba(15,23,42,0.6)',
                  color: showPurpleDots ? '#D8B4FE' : '#64748B',
                  border: showPurpleDots ? '1px solid rgba(192, 132, 252, 0.6)' : '1px solid rgba(148,163,184,0.16)',
                  boxShadow: showPurpleDots ? '0 0 10px rgba(192, 132, 252, 0.28)' : 'none',
                }}
              />
            </Tooltip>

            {/* Groww-style Multi-Select Indicators Dropdown */}
            <Chip
              clickable
              size="small"
              icon={<TuneIcon sx={{ fontSize: '14px !important', color: orderedSelectedIndicators.length ? '#00F5B5 !important' : '#94A3B8 !important' }} />}
              deleteIcon={<KeyboardArrowDownIcon sx={{ fontSize: '16px !important', color: '#94A3B8 !important' }} />}
              onDelete={(e) => setIndicatorMenuAnchor(e.currentTarget.closest('.MuiChip-root') || e.currentTarget)}
              label={`Indicators${orderedSelectedIndicators.length ? ` (${orderedSelectedIndicators.length})` : ''}`}
              onClick={(e) => setIndicatorMenuAnchor(e.currentTarget)}
              sx={{
                height: 22,
                ml: 0.35,
                fontSize: '0.69rem',
                fontWeight: 700,
                bgcolor: orderedSelectedIndicators.length ? 'rgba(0, 229, 163, 0.16)' : 'rgba(15,23,42,0.75)',
                color: orderedSelectedIndicators.length ? '#00F5B5' : '#CBD5E1',
                border: orderedSelectedIndicators.length
                  ? '1px solid rgba(0, 245, 181, 0.55)'
                  : '1px solid rgba(148,163,184,0.22)',
                boxShadow: orderedSelectedIndicators.length ? '0 0 12px rgba(0, 229, 163, 0.26)' : 'none',
                '&:hover': { bgcolor: 'rgba(0, 229, 163, 0.24)' },
              }}
            />

            <Popover
              open={Boolean(indicatorMenuAnchor)}
              anchorEl={indicatorMenuAnchor}
              onClose={() => setIndicatorMenuAnchor(null)}
              anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
              transformOrigin={{ vertical: 'top', horizontal: 'left' }}
              slotProps={{
                paper: {
                  sx: {
                    mt: 0.75,
                    width: 290,
                    bgcolor: 'rgba(8, 14, 28, 0.98)',
                    border: '1px solid rgba(0, 229, 163, 0.38)',
                    borderRadius: 1.75,
                    boxShadow: '0 0 24px rgba(0,229,163,0.14), 0 16px 40px rgba(0,0,0,0.75)',
                    backdropFilter: 'blur(14px)',
                    overflow: 'hidden',
                  },
                },
              }}
            >
              <Box sx={{ px: 1.5, py: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Typography sx={{ fontSize: '0.78rem', fontWeight: 800, color: '#F8FAFC' }}>
                  Indicators (Multi-Select)
                </Typography>
                <Typography
                  onClick={() => {
                    setSelectedIndicators(DEFAULT_INDICATORS);
                    setHiddenIndicators([]);
                    commitWeights(DEFAULT_WEIGHTS);
                  }}
                  sx={{
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    color: '#38BDF8',
                    cursor: 'pointer',
                    '&:hover': { textDecoration: 'underline' },
                  }}
                >
                  Reset
                </Typography>
              </Box>
              <Divider sx={{ borderColor: 'rgba(148,163,184,0.14)' }} />
              <Box sx={{ py: 0.4 }}>
                {INDICATOR_OPTIONS.map((opt) => {
                  const isSelected = selectedIndicators.includes(opt.key);
                  const isHidden = hiddenIndicators.includes(opt.key);
                  return (
                    <Box
                      key={opt.key}
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        px: 1,
                        py: 0.45,
                        cursor: 'pointer',
                        bgcolor: isSelected ? 'rgba(0, 229, 163, 0.07)' : 'transparent',
                        '&:hover': { bgcolor: 'rgba(56, 189, 248, 0.1)' },
                      }}
                      onClick={() => toggleIndicatorSelect(opt.key)}
                    >
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, minWidth: 0 }}>
                        <Checkbox
                          size="small"
                          checked={isSelected}
                          sx={{ p: 0.4, color: '#475569', '&.Mui-checked': { color: opt.color } }}
                        />
                        <Box
                          sx={{
                            width: 8,
                            height: 8,
                            borderRadius: '50%',
                            bgcolor: opt.color,
                            boxShadow: isSelected ? `0 0 8px ${opt.color}` : 'none',
                            flexShrink: 0,
                            mr: 0.4,
                          }}
                        />
                        <Box sx={{ minWidth: 0 }}>
                          <Typography sx={{ fontSize: '0.76rem', fontWeight: 700, color: isSelected ? '#F8FAFC' : '#CBD5E1', lineHeight: 1.2 }}>
                            {opt.label}
                          </Typography>
                          <Typography sx={{ fontSize: '0.64rem', color: '#64748B', lineHeight: 1.2 }} noWrap>
                            {opt.desc}
                          </Typography>
                        </Box>
                      </Box>
                      {isSelected && (
                        <Tooltip title={isHidden ? `Show ${opt.label}` : `Hide ${opt.label}`}>
                          <IconButton
                            size="small"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleIndicatorVisibility(opt.key);
                            }}
                            sx={{ color: isHidden ? '#64748B' : '#CBD5E1', p: 0.4 }}
                          >
                            {isHidden ? <VisibilityOffIcon sx={{ fontSize: 16 }} /> : <VisibilityIcon sx={{ fontSize: 16 }} />}
                          </IconButton>
                        </Tooltip>
                      )}
                    </Box>
                  );
                })}
              </Box>
            </Popover>
          </Box>
        </Box>
      </Box>

      {/* Row 2 (Ultra-Compact): Live Candle OHLCV Metrics (Left) + Tools (Right) */}
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 0.5,
          px: 0.75,
          py: 0.18,
          borderRadius: 1.1,
          bgcolor: 'rgba(8, 14, 28, 0.88)',
          border: '1px solid rgba(148, 163, 184, 0.14)',
        }}
      >
        {activeCandle ? (
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: { xs: 0.75, sm: 1.2 },
              fontSize: { xs: '0.66rem', sm: '0.73rem' },
            }}
          >
            <span style={{ color: '#94A3B8', fontWeight: 600 }}>{activeCandle.date}</span>
            <span style={{ color: '#CBD5E1' }}>O <strong style={{ color: '#F8FAFC' }}>₹{Number(activeCandle.open).toFixed(2)}</strong></span>
            <span style={{ color: '#CBD5E1' }}>H <strong style={{ color: '#F8FAFC' }}>₹{Number(activeCandle.high).toFixed(2)}</strong></span>
            <span style={{ color: '#CBD5E1' }}>L <strong style={{ color: '#F8FAFC' }}>₹{Number(activeCandle.low).toFixed(2)}</strong></span>
            <span style={{ color: '#CBD5E1' }}>C <strong style={{ color: '#F8FAFC' }}>₹{Number(activeCandle.close).toFixed(2)}</strong></span>
            <strong style={{ color: activePct >= 0 ? '#00F5B5' : '#FF4D73', textShadow: activePct >= 0 ? '0 0 10px rgba(0,245,181,0.35)' : '0 0 10px rgba(255,77,115,0.35)' }}>
              {activePct >= 0 ? '+' : ''}{activePct.toFixed(2)}%
            </strong>
            <span style={{ color: '#CBD5E1' }}>
              Vol <strong style={{ color: '#38BDF8' }}>{formatVolume(activeCandle.volume)}</strong>{' '}
              <span style={{ color: '#94A3B8' }}>
                ({Number(activeCandle.volume || 0).toLocaleString('en-IN')} •{' '}
                <strong style={{ color: (activeCandle.rvol || 0) >= 1.5 ? '#00F5B5' : (activeCandle.rvol || 0) >= 1 ? '#FBBF24' : '#94A3B8' }}>
                  {Math.round((Number(activeCandle.rvol) || 0) * 100)}%
                </strong>{' '}
                / {Number(activeCandle.rvol || 1).toFixed(2)}x)
              </span>
            </span>
          </Box>
        ) : (
          <Box />
        )}

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flexWrap: 'wrap', ml: 'auto' }}>
          <Tooltip title="Measure % between 2 candles">
            <Chip
              clickable
              size="small"
              icon={<StraightenIcon sx={{ fontSize: '15px !important' }} />}
              label={measureMode ? 'Measuring (2 pts)' : '% Measure'}
              onClick={() => {
                setMeasureMode((m) => !m);
                setDrawMode(false);
                setDraftPoint(null);
                setMeasurePoints([]);
              }}
              sx={{
                height: 25,
                fontSize: '0.71rem',
                fontWeight: 700,
                bgcolor: measureMode ? 'rgba(0, 229, 163, 0.22)' : 'rgba(15,23,42,0.75)',
                color: measureMode ? '#00F5B5' : '#CBD5E1',
                border: measureMode ? '1px solid rgba(0, 245, 181, 0.65)' : '1px solid rgba(148,163,184,0.22)',
                boxShadow: measureMode ? '0 0 12px rgba(0,229,163,0.3)' : 'none',
              }}
            />
          </Tooltip>

          <Tooltip title="Draw Support, Resistance, or Trendline">
            <Chip
              clickable
              size="small"
              icon={<TimelineIcon sx={{ fontSize: '15px !important' }} />}
              label={drawMode ? (draftPoint ? 'Click 2nd pt' : 'Drawing (2 pts)') : `Draw Line${drawnLines.length ? ` (${drawnLines.length})` : ''}`}
              onClick={() => {
                setDrawMode((d) => !d);
                setMeasureMode(false);
                setDraftPoint(null);
              }}
              sx={{
                height: 25,
                fontSize: '0.71rem',
                fontWeight: 700,
                bgcolor: drawMode ? 'rgba(245, 158, 11, 0.22)' : 'rgba(15,23,42,0.75)',
                color: drawMode ? '#FBBF24' : '#CBD5E1',
                border: drawMode ? '1px solid rgba(251, 191, 36, 0.65)' : '1px solid rgba(148,163,184,0.22)',
                boxShadow: drawMode ? '0 0 12px rgba(245,158,11,0.3)' : 'none',
              }}
            />
          </Tooltip>

          {drawnLines.length > 0 && (
            <>
              <Tooltip title="Undo last drawn line">
                <IconButton size="small" onClick={() => setDrawnLines((prev) => prev.slice(0, -1))} sx={{ color: '#FBBF24' }}>
                  <UndoIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              <Tooltip title="Clear all drawn lines">
                <IconButton size="small" onClick={() => { setDrawnLines([]); setDraftPoint(null); }} sx={{ color: '#F87171' }}>
                  <DeleteOutlineIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            </>
          )}

          <Tooltip title="Pan Left"><span><IconButton size="small" onClick={handlePanLeft} disabled={endOffset >= maxPanOffset} sx={{ color: '#CBD5E1' }}><ChevronLeftIcon fontSize="small" /></IconButton></span></Tooltip>
          <Tooltip title="Zoom In"><span><IconButton size="small" onClick={handleZoomIn} disabled={visibleCount <= 15} sx={{ color: '#38BDF8' }}><ZoomInIcon fontSize="small" /></IconButton></span></Tooltip>
          <Tooltip title="Zoom Out"><span><IconButton size="small" onClick={handleZoomOut} disabled={visibleCount >= data.length} sx={{ color: '#38BDF8' }}><ZoomOutIcon fontSize="small" /></IconButton></span></Tooltip>
          <Tooltip title="Pan Right"><span><IconButton size="small" onClick={handlePanRight} disabled={endOffset <= minPanOffset} sx={{ color: '#CBD5E1' }}><ChevronRightIcon fontSize="small" /></IconButton></span></Tooltip>
          <Tooltip title="Reset Zoom & Pane Sizes"><IconButton size="small" onClick={handleResetZoom} sx={{ color: '#94A3B8' }}><RestartAltIcon fontSize="small" /></IconButton></Tooltip>
        </Box>
      </Box>

      {/* UNIFIED GLOWING SINGLE-SECTION CHART (Drag splitters between any pane!) */}
      <Box
        sx={{
          position: 'relative',
          width: '100%',
          background: 'linear-gradient(180deg, rgba(6, 12, 24, 0.94) 0%, rgba(4, 9, 19, 0.97) 100%)',
          border: '1px solid rgba(56, 189, 248, 0.24)',
          borderRadius: 1.75,
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 0 0 1px rgba(0, 229, 163, 0.06), 0 0 32px rgba(0, 194, 255, 0.08), 0 16px 42px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255,255,255,0.05)',
        }}
      >
        {/* PRICE PANE */}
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
                  if (el.__lastZoomTs && now - el.__lastZoomTs < 75) return;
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
          onClick={(e) => {
            if (!drawMode) return;
            const pt = clientToWorld(e.clientX, e.clientY);
            if (!pt) return;
            if (!draftPoint) {
              setDraftPoint({ gIdx: pt.gIdx, price: pt.price });
              setDrawHoverPt(pt);
            } else {
              setDrawnLines((prev) => [
                ...prev,
                { id: Date.now() + Math.random(), p1: draftPoint, p2: { gIdx: pt.gIdx, price: pt.price } },
              ]);
              setDraftPoint(null);
              setDrawHoverPt(null);
            }
          }}
          onMouseDown={(e) => {
            lastClientYRef.current = e.clientY;
            if (e.button !== 0 || measureMode || drawMode) return;
            dragRef.current = { active: true, startX: e.clientX, startY: e.clientY, startOffset: endOffset, startYOffset: yOffset };
            setIsDragging(true);
          }}
          onMouseMove={(e) => {
            lastClientYRef.current = e.clientY;
            if (drawMode) {
              const wpt = clientToWorld(e.clientX, e.clientY);
              if (wpt) {
                setDrawHoverPt(wpt);
                crosshairStateRef.current = {
                  ...crosshairStateRef.current,
                  x: wpt.relX,
                  y: wpt.relY,
                  price: wpt.price,
                };
                scheduleCrosshairDom();
              }
            } else {
              const mapped = getExactPriceFromClientY(e.clientY);
              if (mapped) {
                crosshairStateRef.current = {
                  ...crosshairStateRef.current,
                  y: mapped.relY,
                  price: mapped.price,
                };
                scheduleCrosshairDom();
              }
            }
            if (!dragRef.current.active) return;
            const width = e.currentTarget.clientWidth || 800;
            const dx = e.clientX - dragRef.current.startX;
            const dy = e.clientY - dragRef.current.startY;
            const startOffset = dragRef.current.startOffset;
            const startYOffset = dragRef.current.startYOffset;
            if (rafPanRef.current != null) return;
            rafPanRef.current = requestAnimationFrame(() => {
              rafPanRef.current = null;
              const barsDelta = Math.round((dx / width) * visibleCount);
              setEndOffset(Math.max(minPanOffset, Math.min(maxPanOffset, startOffset + barsDelta)));
              if (typeof yMin === 'number' && typeof yMax === 'number' && yMax > yMin) {
                const priceSpan = yMax - yMin;
                const priceDelta = (dy / Math.max(1, effectivePriceHeight - 40)) * priceSpan;
                setYOffset(startYOffset + priceDelta);
              }
            });
          }}
          onMouseUp={() => {
            dragRef.current.active = false;
            setIsDragging(false);
          }}
          onMouseLeave={() => {
            dragRef.current.active = false;
            setIsDragging(false);
            setDrawHoverPt(null);
            hideCrosshairDom();
          }}
          onTouchStart={(e) => {
            if (e.touches.length !== 1) return;
            const t = e.touches[0];
            lastClientYRef.current = t.clientY;
            if (measureMode || drawMode) return;
            dragRef.current = { active: true, startX: t.clientX, startY: t.clientY, startOffset: endOffset, startYOffset: yOffset };
            setIsDragging(true);
          }}
          onTouchMove={(e) => {
            if (e.touches.length !== 1) return;
            const t = e.touches[0];
            lastClientYRef.current = t.clientY;
            if (drawMode) {
              const wpt = clientToWorld(t.clientX, t.clientY);
              if (wpt) setDrawHoverPt(wpt);
            }
            if (!dragRef.current.active) return;
            const width = e.currentTarget.clientWidth || 360;
            const dx = t.clientX - dragRef.current.startX;
            const dy = t.clientY - dragRef.current.startY;
            const startOffset = dragRef.current.startOffset;
            const startYOffset = dragRef.current.startYOffset;
            if (rafPanRef.current != null) return;
            rafPanRef.current = requestAnimationFrame(() => {
              rafPanRef.current = null;
              const barsDelta = Math.round((dx / width) * visibleCount);
              setEndOffset(Math.max(minPanOffset, Math.min(maxPanOffset, startOffset + barsDelta)));
              if (typeof yMin === 'number' && typeof yMax === 'number' && yMax > yMin) {
                const priceSpan = yMax - yMin;
                const priceDelta = (dy / Math.max(1, effectivePriceHeight - 40)) * priceSpan;
                setYOffset(startYOffset + priceDelta);
              }
            });
          }}
          onTouchEnd={() => {
            dragRef.current.active = false;
            setIsDragging(false);
          }}
          sx={{
            position: 'relative',
            width: '100%',
            height: effectivePriceHeight,
            userSelect: 'none',
            touchAction: 'none',
            contain: 'layout paint style',
            cursor: measureMode || drawMode ? 'crosshair' : isDragging ? 'grabbing' : 'grab',
          }}
        >
          <PriceChartSvg
            enrichedData={enrichedData}
            yMin={yMin}
            yMax={yMax}
            showXAxis={showXAxisOnPrice}
            visibleCount={visibleCount}
            chartStyle={chartStyle}
            showPurpleDots={showPurpleDots}
            activeMAs={activeMAs}
            measurement={measurement}
            measurePoints={measurePoints}
            onChartClick={handleChartClick}
            onMouseMove={handlePriceMouseMove}
            onMouseDown={handlePriceMouseDown}
            onMouseUp={handlePriceMouseUp}
            onMouseLeave={handlePaneMouseLeave}
          />

          {/* Zero-Shift Floating Hint Pill for Measure / Draw Line (steals 0px chart height!) */}
          {(measureMode || drawMode) && (
            <Box
              data-measure-banner={measureMode ? 'true' : undefined}
              sx={{
                position: 'absolute',
                top: 6,
                left: 8,
                zIndex: 7,
                px: 1.1,
                py: 0.35,
                borderRadius: 1,
                bgcolor: 'rgba(8, 14, 28, 0.88)',
                border: measureMode
                  ? '1px solid rgba(0, 245, 181, 0.45)'
                  : '1px solid rgba(251, 191, 36, 0.45)',
                backdropFilter: 'blur(6px)',
                display: 'flex',
                alignItems: 'center',
                gap: 0.85,
                pointerEvents: 'auto',
                boxShadow: '0 4px 14px rgba(0,0,0,0.45)',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              {measureMode && (
                <>
                  {measurePoints.length === 0 && (
                    <Typography sx={{ fontSize: '0.68rem', color: '#CBD5E1' }}>
                      Click <strong>1st point</strong> to measure
                    </Typography>
                  )}
                  {measurePoints.length === 1 && (
                    <Typography sx={{ fontSize: '0.68rem', color: '#38BDF8' }}>
                      Start: <strong>₹{measurePoints[0].close.toFixed(2)}</strong> — click <strong>2nd point</strong>
                    </Typography>
                  )}
                  {measurement && (
                    <Typography sx={{ fontSize: '0.69rem', color: '#F8FAFC' }}>
                      <strong style={{ color: measurement.pct >= 0 ? '#00F5B5' : '#FF4D73' }}>
                        {measurement.pct >= 0 ? '+' : ''}{measurement.pct.toFixed(2)}% ({measurement.diff >= 0 ? '+' : ''}₹{measurement.diff.toFixed(2)})
                      </strong>{' '}
                      • {measurement.bars} bars • {measurement.days}d
                    </Typography>
                  )}
                  {measurePoints.length > 0 && (
                    <Chip
                      size="small"
                      label="Clear"
                      onClick={() => setMeasurePoints([])}
                      sx={{ height: 18, fontSize: '0.64rem', color: '#CBD5E1' }}
                    />
                  )}
                </>
              )}
              {drawMode && (
                <>
                  <Typography sx={{ fontSize: '0.68rem', color: draftPoint ? '#FBBF24' : '#CBD5E1' }}>
                    {draftPoint ? (
                      <>Start: <strong>₹{draftPoint.price.toFixed(2)}</strong> — click <strong>2nd point</strong></>
                    ) : (
                      <>Draw Line: click <strong>start point</strong> anywhere</>
                    )}
                  </Typography>
                  {draftPoint && (
                    <Chip
                      size="small"
                      label="Cancel"
                      onClick={() => { setDraftPoint(null); setDrawHoverPt(null); }}
                      sx={{ height: 18, fontSize: '0.64rem', color: '#CBD5E1' }}
                    />
                  )}
                </>
              )}
            </Box>
          )}

          {/* Free-Anywhere SVG Overlay for Drawn Trendlines */}
          {(drawnLines.length > 0 || (drawMode && draftPoint)) && (() => {
            void plotResizeTick;
            const box = getPlotBox();
            if (!box) return null;
            return (
              <svg
                width={box.containerWidth}
                height={box.containerHeight}
                style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 5, overflow: 'hidden' }}
              >
                <defs>
                  <clipPath id="chart-plot-clip">
                    <rect x={box.relLeft} y={box.relTop} width={box.width} height={box.height} />
                  </clipPath>
                </defs>
                <g clipPath="url(#chart-plot-clip)">
                  {drawnLines.map((ln) => {
                    const p1 = worldToRel(ln.p1, box);
                    const p2 = worldToRel(ln.p2, box);
                    if (!p1 || !p2) return null;
                    return (
                      <g key={ln.id}>
                        <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke="#FBBF24" strokeWidth={2} strokeLinecap="round" />
                        <circle cx={p1.x} cy={p1.y} r={3.5} fill="#FDE68A" stroke="#0B1120" strokeWidth={1.4} />
                        <circle cx={p2.x} cy={p2.y} r={3.5} fill="#FDE68A" stroke="#0B1120" strokeWidth={1.4} />
                      </g>
                    );
                  })}
                  {drawMode && draftPoint && (() => {
                    const p1 = worldToRel(draftPoint, box);
                    const p2 = drawHoverPt ? worldToRel(drawHoverPt, box) : null;
                    if (!p1) return null;
                    return (
                      <g>
                        {p2 && (
                          <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke="#FBBF24" strokeWidth={1.8} strokeDasharray="5 4" strokeLinecap="round" />
                        )}
                        <circle cx={p1.x} cy={p1.y} r={4} fill="#FDE68A" stroke="#0B1120" strokeWidth={1.4} />
                      </g>
                    );
                  })()}
                </g>
              </svg>
            );
          })()}

          {/* GPU-Accelerated Crosshair DOM Refs (0 React re-renders!) */}
          <Box
            ref={crosshairHRef}
            sx={{
              position: 'absolute',
              left: 4,
              right: 72,
              top: 0,
              borderTop: '1px dashed rgba(56, 189, 248, 0.5)',
              opacity: 0,
              willChange: 'transform',
              pointerEvents: 'none',
              zIndex: 4,
            }}
          />
          <Box
            ref={crosshairPriceBadgeRef}
            sx={{
              position: 'absolute',
              right: 6,
              top: 0,
              px: 0.75,
              py: 0.15,
              borderRadius: 0.75,
              bgcolor: '#0B1324',
              border: '1px solid rgba(56, 189, 248, 0.65)',
              boxShadow: '0 0 10px rgba(56,189,248,0.28)',
              color: '#F8FAFC',
              fontSize: '0.69rem',
              fontWeight: 700,
              opacity: 0,
              willChange: 'transform',
              pointerEvents: 'none',
              zIndex: 6,
            }}
          />
          <Box
            ref={crosshairDateBadgeRef}
            sx={{
              position: 'absolute',
              left: 0,
              bottom: 3,
              px: 0.85,
              py: 0.18,
              borderRadius: 0.75,
              bgcolor: '#0B1324',
              border: '1px solid rgba(56, 189, 248, 0.65)',
              color: '#F8FAFC',
              fontSize: '0.69rem',
              fontWeight: 700,
              whiteSpace: 'nowrap',
              opacity: 0,
              willChange: 'transform',
              pointerEvents: 'none',
              zIndex: 6,
            }}
          />
        </Box>

        {/* STACKED DRAGGABLE INDICATOR PANES */}
        {(() => {
          let prevVisibleKey = 'price';
          return orderedSelectedIndicators.map((indKey) => {
            const meta = INDICATOR_OPTIONS.find((o) => o.key === indKey);
            if (!meta) return null;
            const isHidden = hiddenIndicators.includes(indKey);
            const isBottomPane = indKey === lastVisibleIndicatorKey;
            const curH = isHidden ? collapsedHeaderH : indicatorHeights[indKey] || 80;
            const upperKeyForSplitter = !isHidden ? prevVisibleKey : null;
            if (!isHidden) prevVisibleKey = indKey;

            const curValRsi = activeCandle?.rsi;
            const curValRoc = activeCandle?.roc;
            const curValAdx = activeCandle?.adx;
            const curValPlusDi = activeCandle?.plusDi;
            const curValMinusDi = activeCandle?.minusDi;

            return (
              <React.Fragment key={`ind-wrap-${indKey}`}>
                {!isHidden && upperKeyForSplitter && renderSplitter(upperKeyForSplitter, indKey)}
                <Box
                  sx={{
                    position: 'relative',
                    width: '100%',
                    height: curH,
                    borderTop: isHidden ? '1px solid rgba(56, 189, 248, 0.14)' : 'none',
                    bgcolor: isHidden ? 'rgba(15, 23, 42, 0.48)' : 'transparent',
                    contain: 'layout paint style',
                    overflow: 'hidden',
                  }}
                >
                  {/* Pane Header Overlay: Name + Live Value + Eye Hide/Show + Remove × */}
                  <Box
                    sx={{
                      position: 'absolute',
                      top: isHidden ? 0 : 2,
                      left: 8,
                      right: isHidden ? 8 : 72,
                      height: isHidden ? '100%' : 20,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 0.65,
                      zIndex: 6,
                      pointerEvents: 'none',
                    }}
                  >
                    <Box
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 0.6,
                        pointerEvents: 'auto',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                      }}
                    >
                      <Box
                        sx={{
                          width: 7,
                          height: 7,
                          borderRadius: '50%',
                          bgcolor: isHidden ? '#475569' : meta.color,
                          flexShrink: 0,
                        }}
                      />
                      <Typography
                        component="span"
                        sx={{
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          color: isHidden ? '#64748B' : '#E2E8F0',
                          textDecoration: isHidden ? 'line-through' : 'none',
                        }}
                      >
                        {meta.label}
                      </Typography>

                      {!isHidden && indKey === 'volume' && activeCandle && !activeCandle.isSpacer && (
                        <Typography component="span" sx={{ fontSize: '0.7rem', fontWeight: 700, color: '#FFFFFF', textShadow: '0 1px 4px rgba(0,0,0,0.9)' }}>
                          {Number(activeCandle.volume || 0).toLocaleString('en-IN')}{' '}
                          <span style={{ color: '#38BDF8' }}>({formatVolume(activeCandle.volume)})</span>
                        </Typography>
                      )}
                      {!isHidden && indKey === 'rsi' && (
                        <Typography
                          component="span"
                          sx={{
                            fontSize: '0.7rem',
                            fontWeight: 700,
                            color: curValRsi >= 70 ? '#FF4D73' : curValRsi <= 30 ? '#00E5A3' : '#A78BFA',
                          }}
                        >
                          {curValRsi != null ? Number(curValRsi).toFixed(2) : '—'}
                        </Typography>
                      )}
                      {!isHidden && indKey === 'roc' && (
                        <Typography
                          component="span"
                          sx={{
                            fontSize: '0.7rem',
                            fontWeight: 700,
                            color: curValRoc == null ? '#94A3B8' : curValRoc >= 0 ? '#00E5A3' : '#FF4D73',
                          }}
                        >
                          {curValRoc != null ? `${curValRoc >= 0 ? '+' : ''}${Number(curValRoc).toFixed(2)}%` : '—'}
                        </Typography>
                      )}
                      {!isHidden && indKey === 'adx' && (
                        <Box component="span" sx={{ display: 'inline-flex', gap: 0.75, fontSize: '0.69rem', fontWeight: 700 }}>
                          <span style={{ color: '#F59E0B' }}>
                            ADX {curValAdx != null ? Number(curValAdx).toFixed(1) : '—'}
                          </span>
                          <span style={{ color: '#00E5A3' }}>+DI {curValPlusDi != null ? Number(curValPlusDi).toFixed(1) : '—'}</span>
                          <span style={{ color: '#FF4D73' }}>-DI {curValMinusDi != null ? Number(curValMinusDi).toFixed(1) : '—'}</span>
                        </Box>
                      )}
                      {isHidden && (
                        <Typography component="span" sx={{ fontSize: '0.63rem', color: '#475569', fontStyle: 'italic' }}>
                          hidden
                        </Typography>
                      )}

                      <Tooltip title={isHidden ? `Show ${meta.label}` : `Hide ${meta.label}`}>
                        <IconButton
                          size="small"
                          onClick={() => toggleIndicatorVisibility(indKey)}
                          sx={{ p: 0.25, ml: 0.2, color: isHidden ? '#64748B' : '#94A3B8', '&:hover': { color: '#F8FAFC', bgcolor: 'rgba(148,163,184,0.16)' } }}
                        >
                          {isHidden ? <VisibilityOffIcon sx={{ fontSize: 14 }} /> : <VisibilityIcon sx={{ fontSize: 14 }} />}
                        </IconButton>
                      </Tooltip>
                      <Tooltip title={`Remove ${meta.label}`}>
                        <IconButton
                          size="small"
                          onClick={() => removeIndicator(indKey)}
                          sx={{ p: 0.2, color: '#64748B', '&:hover': { color: '#FF4D73', bgcolor: 'rgba(255,77,115,0.16)' } }}
                        >
                          <CloseIcon sx={{ fontSize: 13 }} />
                        </IconButton>
                      </Tooltip>
                    </Box>
                  </Box>

                  {/* Zero-rerender floating volume number tracking crosshair */}
                  {!isHidden && indKey === 'volume' && (
                    <Box
                      ref={volFloatRef}
                      sx={{
                        position: 'absolute',
                        top: 15,
                        left: 0,
                        opacity: 0,
                        willChange: 'transform',
                        zIndex: 5,
                        pointerEvents: 'none',
                        fontSize: '0.68rem',
                        color: '#FFFFFF',
                        fontWeight: 800,
                        whiteSpace: 'nowrap',
                        textShadow: '0 0 8px rgba(56,189,248,0.55), 0 1px 4px rgba(0, 0, 0, 0.95)',
                      }}
                    />
                  )}

                  {!isHidden && (
                    <IndicatorChartSvg
                      indKey={indKey}
                      enrichedData={enrichedData}
                      avgVol30={avgVol30}
                      rocDomain={rocDomain}
                      adxMax={adxMax}
                      isBottomPane={isBottomPane}
                      visibleCount={visibleCount}
                      onMouseMove={handleIndMouseMove}
                      onMouseLeave={handlePaneMouseLeave}
                    />
                  )}

                  {isBottomPane && (
                    <Box
                      ref={crosshairDateBottomRef}
                      sx={{
                        position: 'absolute',
                        left: 0,
                        bottom: 2,
                        px: 0.85,
                        py: 0.15,
                        borderRadius: 0.75,
                        bgcolor: '#0B1324',
                        border: '1px solid rgba(56, 189, 248, 0.65)',
                        color: '#F8FAFC',
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        whiteSpace: 'nowrap',
                        opacity: 0,
                        willChange: 'transform',
                        pointerEvents: 'none',
                        zIndex: 7,
                      }}
                    />
                  )}
                </Box>
              </React.Fragment>
            );
          });
        })()}
      </Box>
    </Box>
  );
}
