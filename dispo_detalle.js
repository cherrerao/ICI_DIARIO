// ═══════════════════════════════════════════════════════════════
// DISPO_CENTROS_ALM_DETALLE — stock de cada establecimiento junto al del almacén
// Aquí se lee el Excel y se define qué muestra este reporte. Las pantallas están en script.js
// ═══════════════════════════════════════════════════════════════
var REPORTES = window.REPORTES || {};

function parseDetalleBuffer(buf) {
  const wb = XLSX.read(buf, { type: 'array', cellDates: true });
  const sheetName = wb.SheetNames.find(n => /DISP.*CENTROS|SINC/i.test(n)) || wb.SheetNames[0];
  const ws  = wb.Sheets[sheetName];
  const raw = XLSX.utils.sheet_to_json(ws, { header: 1, defval: null });

  // Encontrar fila de encabezado
  let headerRow = -1;
  for (let i = 0; i < Math.min(30, raw.length); i++) {
    const cols = (raw[i] || []).filter(Boolean).map(c => String(c).toLowerCase());
    if (cols.some(c => c.includes('establecimiento') || c.includes('indicador'))) {
      headerRow = i; break;
    }
  }
  if (headerRow === -1) throw new Error('No se encontró encabezado en DISPO_CENTROS_ALM_DETALLE');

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
    const r = raw[i] || [];
    const est = String(r[colIdx['establecimiento']] || '').trim();
    if (!est) continue;

    const obj = {
      codigo_pre       : String(r[colIdx['codigo_pre']]        || '').trim(),
      establecimiento  : est,
      RED              : String(r[colIdx['RED']]               || '').trim(),
      cod_sismed       : String(r[colIdx['cod_sismed']]        || '').trim(),
      descripcion      : String(r[colIdx['descripcion']]       || '').trim(),
      TIPO             : String(r[colIdx['TIPO']]              || '').trim().toUpperCase(),
      estrategic       : String(r[colIdx['estrategic']]        || '').trim(),
      SUMINISTRO       : String(r[colIdx['SUMINISTRO']]        || '').trim(),
      // Centros
      STOCK_CENTROS    : toNum(r[colIdx['STOCK_CENTROS']]),
      CPMA_CENTROS     : toNum(r[colIdx['CPMA_CENTROS']]),
      DISP_CENTROS     : toNum(r[colIdx['DISP_CENTROS']]),
      INDICADOR_CENTROS: String(r[colIdx['INDICADOR_CENTROS']] || '').trim().toUpperCase(),
      // Almacén
      STOCK_ALM        : toNum(r[colIdx['STOCK_ALM']]),
      CMPA_ALM         : toNum(r[colIdx['CMPA_ALM']]),
      DIP_ALM          : toNum(r[colIdx['DIP_ALM']]),
      INDICADOR_ALM    : String(r[colIdx['INDICADOR_ALM']]     || '').trim().toUpperCase(),
      // Fecha
      FECHA_REPORTE    : r[colIdx['FECHA_REPORTE']] instanceof Date
        ? r[colIdx['FECHA_REPORTE']].toISOString().split('T')[0]
        : String(r[colIdx['FECHA_REPORTE']] || ''),
    };
    rows.push(obj);
  }
  return rows;
}

REPORTES.detalle = {
  nombre: 'Establecimientos y almacén',
  porEstablecimiento: true,
  base: r => ({ cod:r.cod_sismed, nom:r.descripcion, tipo:r.TIPO, est:r.establecimiento, red:r.RED, codEst:r.codigo_pre }),
  // En "almacén" cada producto se cuenta una sola vez: el Excel repite su stock en cada establecimiento
  lentes: [
    { k:'centros', l:'Centros', ind:r => r.INDICADOR_CENTROS, mes:r => r.DISP_CENTROS, stk:r => r.STOCK_CENTROS, con:r => r.CPMA_CENTROS },
    { k:'alm',     l:'Almacén', unico:true, ind:r => r.INDICADOR_ALM,  mes:r => r.DIP_ALM,      stk:r => r.STOCK_ALM,     con:r => r.CMPA_ALM }
  ],
  prioridad: { titulo:'Atender primero', nota:'Desabastecidos con mayor consumo', f:v => v.ind === 'DESABASTECIDO' },
  especiales: {
    reponer: { l:'Falta aquí y hay en almacén', nota:'desabastecidos o en substock, con stock en almacén', solo:'centros', f:v => (v.ind === 'DESABASTECIDO' || v.ind === 'SUBSTOCK') && v.r.STOCK_ALM > 0 },
    ninguno: { l:'No hay aquí ni en almacén', nota:'sin stock en ninguno de los dos', solo:'centros', f:v => v.r.STOCK_CENTROS <= 0 && v.r.STOCK_ALM <= 0 }
  },
  agrupar: [
    { k:'red', l:'Red', f:v => v.red }, { k:'est', l:'Establecimiento', f:v => v.est },
    { k:'tipo', l:'Tipo', f:v => TIPO_L(v.tipo) }, { k:'estr', l:'Estratégico', f:v => v.r.estrategic },
    { k:'indAlm', l:'Situación en almacén', f:v => IND_L(v.r.INDICADOR_ALM) }
  ],
  columnas: [
    { k:'ic', l:'Situación centro', tag:1, v:v => v.r.INDICADOR_CENTROS }, { k:'sc', l:'Stock centro', num:1, v:v => v.r.STOCK_CENTROS }, { k:'mc', l:'Meses centro', num:1, dec:1, v:v => v.r.DISP_CENTROS },
    { k:'ia', l:'Situación almacén', tag:1, v:v => v.r.INDICADOR_ALM }, { k:'sa', l:'Stock almacén', num:1, v:v => v.r.STOCK_ALM }, { k:'ma', l:'Meses almacén', num:1, dec:1, v:v => v.r.DIP_ALM }
  ],
  excel: [
    ['Código', r => r.cod_sismed], ['Descripción', r => r.descripcion], ['Tipo', r => r.TIPO], ['Establecimiento', r => r.establecimiento], ['Red', r => r.RED],
    ['Estratégico', r => r.estrategic], ['Suministro', r => r.SUMINISTRO],
    ['Stock centro', r => r.STOCK_CENTROS], ['CPMA centro', r => r.CPMA_CENTROS], ['Meses centro', r => r.DISP_CENTROS], ['Indicador centro', r => r.INDICADOR_CENTROS],
    ['Stock almacén', r => r.STOCK_ALM], ['CMPA almacén', r => r.CMPA_ALM], ['Meses almacén', r => r.DIP_ALM], ['Indicador almacén', r => r.INDICADOR_ALM], ['Fecha reporte', r => r.FECHA_REPORTE]
  ]
};
