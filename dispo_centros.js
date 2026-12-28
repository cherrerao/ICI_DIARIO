// ═══════════════════════════════════════════════════════════════
// DISPO_CENTROS — stock de cada establecimiento
// Aquí se lee el Excel y se define qué muestra este reporte. Las pantallas están en script.js
// ═══════════════════════════════════════════════════════════════
var REPORTES = window.REPORTES || {};

function parseCentrosBuffer(buf) {
  const wb = XLSX.read(buf, { type:'array', cellDates:true });
  const sheetName = wb.SheetNames.find(n => /DISP.*CENTROS|SINC/i.test(n)) || wb.SheetNames[0];
  const ws  = wb.Sheets[sheetName];
  const raw = XLSX.utils.sheet_to_json(ws, { header:1, defval:null });

  let headerRow = -1;
  for (let i = 0; i < Math.min(30, raw.length); i++) {
    const cols = (raw[i] || []).filter(Boolean).map(c => String(c).toLowerCase());
    if (cols.some(c => c.includes('establecimiento') || c.includes('indicador'))) {
      headerRow = i; break;
    }
  }
  if (headerRow === -1) throw new Error('No se encontró encabezado en DISPO_CENTROS');

  const headers = (raw[headerRow] || []).map(h => String(h || '').trim());
  const colIdx  = {};
  headers.forEach((h, i) => { colIdx[h] = i; });

  const toNum = v => {
    if (v == null || v === '') return 0;
    if (typeof v === 'number') return isFinite(v) ? v : 0;
    const n = parseFloat(String(v).replace(/,/g, '.'));
    return isNaN(n) ? 0 : n;
  };

  const rows = [];
  for (let i = headerRow + 1; i < raw.length; i++) {
    const r   = raw[i] || [];
    const est = String(r[colIdx['establecimiento']] || '').trim();
    if (!est) continue;
    rows.push({
      codigo_pre        : String(r[colIdx['codigo_pre']]          || '').trim(),
      establecimiento   : est,
      RED               : String(r[colIdx['RED']]                 || '').trim(),
      cod_sismed        : String(r[colIdx['cod_sismed']]          || '').trim(),
      descripcion       : String(r[colIdx['descripcion']]         || '').trim(),
      TIPO              : String(r[colIdx['TIPO']]                || '').trim().toUpperCase(),
      estrategic        : String(r[colIdx['estrategic']]          || '').trim(),
      TIPO_ESTRATEGIA   : String(r[colIdx['TIPO DE ESTRATEGIA']]  || '').trim(),
      SUMINISTRO        : String(r[colIdx['SUMINISTRO']]          || '').trim(),
      STOCK_CENTROS     : toNum(r[colIdx['STOCK_CENTROS']]),
      CPMA_CENTROS      : toNum(r[colIdx['CPMA_CENTROS']]),
      DISP_CENTROS      : toNum(r[colIdx['DISP_CENTROS']]),
      INDICADOR_CENTROS : String(r[colIdx['INDICADOR_CENTROS']]   || '').trim().toUpperCase(),
      FECHA_REPORTE     : r[colIdx['FECHA_REPORTE']] instanceof Date
        ? r[colIdx['FECHA_REPORTE']].toISOString().split('T')[0]
        : String(r[colIdx['FECHA_REPORTE']] || ''),
    });
  }
  return rows;
}

REPORTES.centros = {
  nombre: 'Establecimientos',
  porEstablecimiento: true,
  base: r => ({ cod:r.cod_sismed, nom:r.descripcion, tipo:r.TIPO, est:r.establecimiento, red:r.RED, codEst:r.codigo_pre }),
  lentes: [
    { k:'centros', l:'Establecimientos', ind:r => r.INDICADOR_CENTROS, mes:r => r.DISP_CENTROS, stk:r => r.STOCK_CENTROS, con:r => r.CPMA_CENTROS }
  ],
  prioridad: { titulo:'Atender primero', nota:'Desabastecidos con mayor consumo', f:v => v.ind === 'DESABASTECIDO' },
  especiales: {},
  agrupar: [
    { k:'red', l:'Red', f:v => v.red }, { k:'est', l:'Establecimiento', f:v => v.est },
    { k:'tipo', l:'Tipo', f:v => TIPO_L(v.tipo) }, { k:'estr', l:'Estratégico', f:v => v.r.estrategic },
    { k:'sum', l:'Suministro', f:v => v.r.SUMINISTRO }
  ],
  columnas: [ { k:'ind', l:'Situación', tag:1 }, { k:'stk', l:'Stock', num:1 }, { k:'con', l:'Consumo mensual', num:1, dec:1, opt:1 }, { k:'mes', l:'Meses de stock', num:1, bar:1 }, { k:'estr', l:'Estratégico', opt:1, v:v => v.r.estrategic } ],
  excel: [
    ['Código', r => r.cod_sismed], ['Descripción', r => r.descripcion], ['Tipo', r => r.TIPO], ['Establecimiento', r => r.establecimiento], ['Red', r => r.RED],
    ['Estratégico', r => r.estrategic], ['Tipo de estrategia', r => r.TIPO_ESTRATEGIA], ['Suministro', r => r.SUMINISTRO],
    ['Stock', r => r.STOCK_CENTROS], ['CPMA', r => r.CPMA_CENTROS], ['Meses de stock', r => r.DISP_CENTROS], ['Indicador', r => r.INDICADOR_CENTROS], ['Fecha reporte', r => r.FECHA_REPORTE]
  ]
};
