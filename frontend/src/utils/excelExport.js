import ExcelJS from 'exceljs';

/**
 * Exports screened stock rows to a dark-themed .xlsx workbook styled to match
 * the Enterprise Tactical Screener UI (obsidian surface, cyber-emerald/cyan
 * headers, conditional green/crimson/gold status cells, frozen header, auto-filter).
 */
export async function exportScreenerToExcel(rows, marketEnv = null, presetLabel = 'Custom Scan') {
  if (!rows || !rows.length) return;

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'NIFTY 500 Discovery Engine';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('Equity Screener', {
    views: [{ state: 'frozen', xSplit: 1, ySplit: 3 }],
  });

  const headers = [
    'Symbol',
    'Company Name',
    'Close (₹)',
    'Turnover (Cr)',
    '1D Chg %',
    'Volume',
    '30D Avg Vol',
    'RVOL (x)',
    '1M Return %',
    '3M Return %',
    '4M Rally %',
    'Pullback %',
    'Dist 52W High %',
    'Up 52W Low %',
    'RS Rank',
    'Trend & VCP',
    'Active Patterns',
    'SL %',
    'Alloc % (1% Risk)',
  ];

  const colCount = headers.length;
  const thinBorder = {
    top: { style: 'thin', color: { argb: 'FF1E293B' } },
    bottom: { style: 'thin', color: { argb: 'FF1E293B' } },
    left: { style: 'thin', color: { argb: 'FF1E293B' } },
    right: { style: 'thin', color: { argb: 'FF1E293B' } },
  };

  // Row 1: Title Banner
  sheet.mergeCells(1, 1, 1, colCount);
  const titleCell = sheet.getCell(1, 1);
  titleCell.value = `NIFTY 500 EQUITY SCREENER  •  ${presetLabel.toUpperCase()}  •  ${rows.length} MATCHES`;
  titleCell.font = { name: 'Segoe UI', size: 13, bold: true, color: { argb: 'FF00E5A3' } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF060913' } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  sheet.getRow(1).height = 28;

  // Row 2: Market Breadth Subtitle
  sheet.mergeCells(2, 1, 2, colCount);
  const subCell = sheet.getCell(2, 1);
  if (marketEnv) {
    const idxStatus = marketEnv.index_above_20_sma ? 'RISK-ON' : 'CAUTION';
    subCell.value = `Market Breadth (${marketEnv.index_name}): ${marketEnv.index_close ?? '-'} vs 20 SMA (${marketEnv.index_sma_20 ?? '-'}) [${idxStatus}]   |   >20 SMA: ${marketEnv.pct_above_20_sma}%   |   >200 EMA: ${marketEnv.pct_above_200_ema}%   |   As of ${marketEnv.as_of_date}`;
  } else {
    subCell.value = `Generated ${new Date().toLocaleString('en-IN')}`;
  }
  subCell.font = { name: 'Segoe UI', size: 9.5, italic: false, color: { argb: 'FF94A3B8' } };
  subCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF090E1C' } };
  subCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  sheet.getRow(2).height = 20;

  // Row 3: Column Headers
  const headerRow = sheet.getRow(3);
  headerRow.height = 26;
  headers.forEach((h, idx) => {
    const c = headerRow.getCell(idx + 1);
    c.value = h;
    c.font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FF00C2FF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0B132B' } };
    c.alignment = {
      vertical: 'middle',
      horizontal: idx <= 1 || idx === 15 || idx === 16 ? 'left' : idx === 14 ? 'center' : 'right',
    };
    c.border = {
      ...thinBorder,
      bottom: { style: 'medium', color: { argb: 'FF00C2FF' } },
    };
  });

  // Auto-filter on Row 3
  sheet.autoFilter = {
    from: { row: 3, column: 1 },
    to: { row: 3, column: colCount },
  };

  // Data Rows
  rows.forEach((r, rowIdx) => {
    const zebraFill = rowIdx % 2 === 0 ? 'FF0C1222' : 'FF11192E';
    const trendTags = [
      r.above_20_sma ? '20S✓' : '20S×',
      r.above_21_ema ? '21E✓' : '21E×',
      r.above_200_ema ? '200E✓' : '200E×',
      r.purple_dots_4m > 0 ? `${r.purple_dots_4m} HV` : null,
      r.vcp_contracting ? 'VCP' : null,
    ]
      .filter(Boolean)
      .join('  ');

    const signalsText = (r.entry_signals || []).length
      ? r.entry_signals.map((s) => s.replace(/_/g, ' ')).join(', ')
      : '—';

    const rowValues = [
      r.symbol,
      r.company_name || r.symbol,
      Number(r.close),
      Number(r.turnover_cr),
      Number(r.day_change_pct) / 100.0,
      Number(r.volume),
      Number(r.avg_vol_30d),
      Number(r.rvol_30d),
      Number(r.perf_1m_pct) / 100.0,
      Number(r.perf_3m_pct) / 100.0,
      Number(r.rally_4m_pct) / 100.0,
      -Number(r.pullback_pct) / 100.0,
      -Number(r.dist_from_52w_high_pct ?? 0) / 100.0,
      Number(r.pct_above_52w_low ?? 0) / 100.0,
      Math.round(Number(r.rs_score)),
      trendTags,
      signalsText,
      Number(r.suggested_sl_pct) / 100.0,
      Number(r.pos_size_1pct_risk) / 100.0,
    ];

    const excelRow = sheet.addRow(rowValues);
    excelRow.height = 22;

    excelRow.eachCell((cell, colNumber) => {
      cell.border = thinBorder;
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: zebraFill } };
      cell.font = { name: 'Segoe UI', size: 10, color: { argb: 'FFE2E8F0' } };
      cell.alignment = {
        vertical: 'middle',
        horizontal:
          colNumber <= 2 || colNumber === 16 || colNumber === 17
            ? 'left'
            : colNumber === 15
            ? 'center'
            : 'right',
      };

      // Column-specific formatting matching screen badges
      if (colNumber === 1) {
        cell.font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FFF8FAFC' } };
      } else if (colNumber === 2) {
        cell.font = { name: 'Segoe UI', size: 9.5, color: { argb: 'FF94A3B8' } };
      } else if (colNumber === 3) {
        cell.numFmt = '₹#,##0.00';
        cell.font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FFF8FAFC' } };
      } else if (colNumber === 4) {
        cell.numFmt = '#,##0.00';
        cell.font = { name: 'Segoe UI', size: 9.5, color: { argb: 'FF94A3B8' } };
      } else if (colNumber === 5) {
        cell.numFmt = '+0.00%;-0.00%;0.00%';
        const pos = r.day_change_pct >= 0;
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: pos ? 'FF0D3329' : 'FF3A1220' } };
        cell.font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: pos ? 'FF00E5A3' : 'FFFF4D6D' } };
      } else if (colNumber === 6 || colNumber === 7) {
        cell.numFmt = '#,##0';
      } else if (colNumber === 8) {
        cell.numFmt = '0.00"x"';
        cell.font = {
          name: 'Segoe UI',
          size: 10,
          bold: r.rvol_30d >= 3,
          color: { argb: r.rvol_30d >= 3 ? 'FF00E5A3' : 'FFE2E8F0' },
        };
      } else if (colNumber === 9) {
        cell.numFmt = '+0.0%;-0.0%;0.0%';
        cell.font = {
          name: 'Segoe UI',
          size: 10,
          bold: r.perf_1m_pct >= 10,
          color: { argb: r.perf_1m_pct >= 10 ? 'FF00E5A3' : r.perf_1m_pct >= 0 ? 'FFCBD5E1' : 'FFFF4D6D' },
        };
      } else if (colNumber === 10) {
        cell.numFmt = '+0.0%;-0.0%;0.0%';
        cell.font = {
          name: 'Segoe UI',
          size: 10,
          bold: r.perf_3m_pct >= 30,
          color: { argb: r.perf_3m_pct >= 30 ? 'FF00C2FF' : r.perf_3m_pct >= 0 ? 'FFCBD5E1' : 'FFFF4D6D' },
        };
      } else if (colNumber === 11) {
        cell.numFmt = '+0.0%;-0.0%;0.0%';
        cell.font = {
          name: 'Segoe UI',
          size: 10,
          bold: r.rally_4m_pct >= 30,
          color: { argb: r.rally_4m_pct >= 30 ? 'FF00C2FF' : 'FFE2E8F0' },
        };
      } else if (colNumber === 12) {
        cell.numFmt = '0.0%;-0.0%;0.0%';
        cell.font = {
          name: 'Segoe UI',
          size: 10,
          color: { argb: r.pullback_pct <= 25 ? 'FF94A3B8' : 'FFFFB020' },
        };
      } else if (colNumber === 13) {
        cell.numFmt = '0.0%;-0.0%;0.0%';
        cell.font = {
          name: 'Segoe UI',
          size: 10,
          bold: (r.dist_from_52w_high_pct ?? 99) <= 25,
          color: { argb: (r.dist_from_52w_high_pct ?? 99) <= 25 ? 'FF00E5A3' : 'FF94A3B8' },
        };
      } else if (colNumber === 14) {
        cell.numFmt = '+0.0%;-0.0%;0.0%';
        cell.font = {
          name: 'Segoe UI',
          size: 10,
          bold: (r.pct_above_52w_low ?? 0) >= 50,
          color: { argb: (r.pct_above_52w_low ?? 0) >= 50 ? 'FF00C2FF' : 'FF94A3B8' },
        };
      } else if (colNumber === 15) {
        cell.numFmt = '0';
        const bg = r.rs_score >= 80 ? 'FF0D3329' : r.rs_score >= 60 ? 'FF0E2C42' : zebraFill;
        const fg = r.rs_score >= 80 ? 'FF00E5A3' : r.rs_score >= 60 ? 'FF00C2FF' : 'FFCBD5E1';
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
        cell.font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: fg } };
      } else if (colNumber === 16) {
        cell.font = {
          name: 'Segoe UI',
          size: 9.5,
          bold: Boolean(r.vcp_contracting),
          color: { argb: r.vcp_contracting ? 'FFFFB020' : 'FF38BDF8' },
        };
      } else if (colNumber === 17) {
        if ((r.entry_signals || []).length) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF191D3A' } };
          cell.font = { name: 'Segoe UI', size: 9.5, bold: true, color: { argb: 'FF52F7C7' } };
        } else {
          cell.font = { name: 'Segoe UI', size: 9.5, color: { argb: 'FF64748B' } };
        }
      } else if (colNumber === 18) {
        cell.numFmt = '0.0%';
        cell.font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FFFFB020' } };
      } else if (colNumber === 19) {
        cell.numFmt = '0.0%';
        cell.font = { name: 'Segoe UI', size: 10, color: { argb: 'FF94A3B8' } };
      }
    });
  });

  // Set clean column widths
  const widths = [15, 28, 13, 14, 11, 14, 14, 11, 12, 12, 12, 12, 15, 14, 10, 26, 30, 9, 16];
  widths.forEach((w, idx) => {
    sheet.getColumn(idx + 1).width = w;
  });

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `nse_screener_${new Date().toISOString().slice(0, 10)}.xlsx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

