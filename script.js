// ═══════════════════════════════════════════════════════════════
// CONFIG
// ═══════════════════════════════════════════════════════════════
const FOLDER_ID = '1hAjQoKcETPn-s1kOEa4mhCsmVTQr3VC1';
const FOLDER_NAME = 'CARPETA_ROTACION_2024';
const EXCLUDED_FILES = new Set([]);
// Archivos con vistas especiales
const DETALLE_FILE_PATTERN = /DISPO_CENTROS_ALM_DETALLE/i;
const CENTROS_FILE_PATTERN_JS = /^DISPO_CENTROS\.XLS[XM]?$/i;

// ── Service Account credentials (embedded) ─────────────────────
const SA_CREDS = {
  client_email: "lector-sheets-api@enduring-signal-372414.iam.gserviceaccount.com",
  private_key_id: "f7c5d4030438ca5e96cf1150eac289519580d407",
  private_key: `-----BEGIN PRIVATE KEY-----
MIIEvgIBADANBgkqhkiG9w0BAQEFAASCBKgwggSkAgEAAoIBAQDJyK82oRocEhEN
iOCKSzPKoKrkLChKFkEqgqTeN3zIPWPdX/E1Wy4MCQMUPVtNeC5kM1dpVX/FqWFh
ZFVmIFRTXukCt14iaPmvcG+/0bRLl0VWJKehr47SWLVGk03Sc1Mr4qZmmnMD8awV
B78gmjHXPIZgVm9K7lBtfA5DUtdNv0dy7EhmyME+YB2S2uPWYhATuiljZzFagDYe
eFHdtq9HD6CfCJZ+6Cv+KQmnSmMhKOUwZQsN7SLZKbebQmwMx37d9NrSsd4H3m9w
gIrD6zvaA5wo4gszxkqVvr+Xa5nJCGZXdTiyx/RmsI1Po3oyW4yjwDdNcPJQ/0Fm
RkwkAws3AgMBAAECggEAFEsRi/3xwUbz3heY9W+Qut0jsqTaPHE2ho7zA8Iy03SR
GY9vk70iyWUSoTN2fjkK+VrMfLRzkC5zs7bCe+3ebTALYRGN7wn9qm41XuY5Kq0A
9SPkk/cy9uai/IEN/49Hmw9FSuZXkNr6Qncv+phnUM0uenvW34NOJWSnjo/DRXc8
dgEagDuRaUSUWOnc/0IDo2AZJesNOykZrqOdzSbRlRDRWGAj9Oni9h6s9H9TUIuI
FjJsCenYx+dRQ56NcohI/m0mD/zfoz20QtA4TA+eRUdobW/jRDpEYynzMR+P6MUW
W7p5IBu8NVtJZ7UKxTMqhOJpXgYvftngGb37Bn1JiQKBgQDt2YflF6CR5K6v+uoX
FN84DY2v/l/hk9w1WnyTl55URi9WdMVsLhr+iOiORD7/s/OBVNAXLx5F39EowGKQ
Df7p1AEXVEwN23k7XBcgAzehKuvuat1t8gQj2upxE5iYY55vgi5w28A/N0xkIADq
3+rAy9L1lkjeCHCApVnsYJIvgwKBgQDZLpjDvOskF8fQvCvDgc/KpdHghDXCbQWd
u0V8IwlfjWMDFC6RFh5573WTErXyIgTGkBgl2HFOta5tuefbpHM6eSXjYHQy5wMm
T1p/canrhAfN3qHQj6cEOO60ZEGVhbDYACnPn9e6HUWuGYRmm4CxbgKv49dFJM9E
+5HiSg0TPQKBgDgXB3wYEU62bhekBVZCHs3aLGKnizboJpMSbrRjmfvnvTwXN4Nm
cAk8ghMitvSYHEGQna4J94qk2G9SxyuPkWDVFRjKUVEnQ7Si5/UtrQ290HueCe/m
leFau9TEuUSeoXtMaOVGfVSrFsG55l19RqAGsQ4nTbHGrbk4xTcAIxk/AoGBAI4u
pFJY5vQtIWJ1Ho2S+Y9ouZsr0uojZ67YwGfBpExLCswkNUxE19TqQOX1NOp8/PVl
tnloVt25saUiNTmlUs6wK27NYaVFedll0BBpQF3whQ9xNiyNL0FjaFru28TgzmLK
0JSdx6SPr2OITxbBrSH7rISsO+2HaK53qA0mf6LdAoGBAOio6L3VNrEbj95vjxpW
YMwqlM12FLdvV81ZkNYzwNRNfirQitEUX+pNCazNfPTrbpvTMvqO10NVTwKVNDBx
COj7fhwav4qSbMZGx/vqy7z12xUSznxUd/yLQY5UcGNgdXWkFdGgMquaFwE7r/Ht
dLiJAAl/TY1qk8Bbcdi7JsHn
-----END PRIVATE KEY-----`
};

let accessToken = null;
let tokenExpiry  = 0;

let driveFiles    = [];
let fileDataCache = {};
let activeFileId  = null;

// ── JWT / Service-Account auth ─────────────────────────────────
// Encode helpers (no external libs needed)
function b64url(str) {
  return btoa(str).replace(/\+/g,'-').replace(/\//g,'_').replace(/=/g,'');
}
function b64urlFromBytes(bytes) {
  let bin = '';
  bytes.forEach(b => bin += String.fromCharCode(b));
  return b64url(bin);
}

async function importPrivateKey(pem) {
  const pemBody = pem
    .replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\n/g,'');
  const der = Uint8Array.from(atob(pemBody), c => c.charCodeAt(0));
  return crypto.subtle.importKey(
    'pkcs8', der.buffer,
    { name:'RSASSA-PKCS1-v1_5', hash:'SHA-256' },
    false, ['sign']
  );
}

async function getAccessToken() {
  const now = Math.floor(Date.now() / 1000);
  if (accessToken && now < tokenExpiry - 60) return accessToken;

  const header  = b64url(JSON.stringify({ alg:'RS256', typ:'JWT' }));
  const payload = b64url(JSON.stringify({
    iss  : SA_CREDS.client_email,
    scope: 'https://www.googleapis.com/auth/drive.readonly',
    aud  : 'https://oauth2.googleapis.com/token',
    iat  : now,
    exp  : now + 3600
  }));

  const sigInput = `${header}.${payload}`;
  const key = await importPrivateKey(SA_CREDS.private_key);
  const sigBytes = new Uint8Array(
    await crypto.subtle.sign(
      'RSASSA-PKCS1-v1_5', key,
      new TextEncoder().encode(sigInput)
    )
  );
  const jwt = `${sigInput}.${b64urlFromBytes(sigBytes)}`;

  const resp = await fetch('https://oauth2.googleapis.com/token', {
    method : 'POST',
    headers: { 'Content-Type':'application/x-www-form-urlencoded' },
    body   : `grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=${jwt}`
  });
  const json = await resp.json();
  if (!json.access_token) throw new Error('Auth fallida: ' + JSON.stringify(json));

  accessToken = json.access_token;
  tokenExpiry  = now + (json.expires_in || 3600);
  return accessToken;
}

// ── Drive API helpers ──────────────────────────────────────────
async function authFetch(url) {
  const token = await getAccessToken();
  return fetch(url, { headers: { Authorization: `Bearer ${token}` } });
}

async function fetchDriveFiles() {
  const q = encodeURIComponent(
    `'${FOLDER_ID}' in parents and trashed=false and ` +
    `(mimeType='application/vnd.ms-excel' or ` +
    `mimeType='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' or ` +
    `name contains '.xlsm' or name contains '.xlsx' or name contains '.xls')`
  );
  const url = `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,mimeType,modifiedTime,size)&orderBy=name`;
  const res  = await authFetch(url);
  const json = await res.json();
  if (json.error) throw new Error(json.error.message);
  return (json.files || []).filter(f => !EXCLUDED_FILES.has(String(f.name || '').toUpperCase()));
}

// ═══ DESCARGA Y LECTURA DEL EXCEL ═══
async function downloadAndParse(fileId) {
  // Download via Drive with Bearer token (Service Account)
  const url = `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`;
  const res = await authFetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} al descargar el archivo`);
  const buf = await res.arrayBuffer();

  // ── Routing especial por tipo de archivo ──────────────────────
  const file = driveFiles.find(f => f.id === fileId);
  const fname = file?.name || '';
  if (DETALLE_FILE_PATTERN.test(fname)) {
    const rows = parseDetalleBuffer(buf);
    return Object.assign(rows, { __detalleRaw: rows });
  }
  if (CENTROS_FILE_PATTERN_JS.test(fname)) {
    const rows = parseCentrosBuffer(buf);
    return Object.assign(rows, { __centrosRaw: rows });
  }
  // ─────────────────────────────────────────────────────────────

  const wb = XLSX.read(buf, { type: 'array', cellDates: true });
  // Find the right sheet
  const sheetName = wb.SheetNames.find(n =>
    /DISPALM|DISPO|DISP/i.test(n)
  ) || wb.SheetNames[0];

  const ws = wb.Sheets[sheetName];
  const raw = XLSX.utils.sheet_to_json(ws, { header: 1, defval: null });

  const norm = s => String(s || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toUpperCase().replace(/[^A-Z0-9]/g, '');

  const HEADER_ALIASES = {
    MEDCOD: [
      'MEDCOD','CODMED','MEDCODIGO','CODIGO','CODIGOITEM','CODIGOPRODUCTO',
      'CODIGODEPRODUCTO','CODIGOINSUMO','ITEM','CODPRODUCTO','CODSISMED'
    ],
    NOMBRE_PRODUCTO: ['NOMBREPRODUCTO','PRODUCTO','DESCRIPCION','DESCRIPCIONPRODUCTO','NOMBRE'],
    STOCK_ACTUAL: ['STOCKACTUAL','STOCK','SALDO','EXISTENCIA','STOCKDISPONIBLE'],
    STOCK_CENTROS: ['STOCKCENTROS'],
    STOCK_ALM: ['STOCKALM'],
    STOCK_TOTAL: ['STOCKTOTAL'],
    CMPA: ['CMPA','CONSUMOPROMEDIO','CONSUMOPROMEDIOMENSUAL','CONSUMOMENSUAL','CPM'],
    CPMA: ['CPMA'],
    CPMA_CENTROS: ['CPMACENTROS'],
    CMPA_ALM: ['CMPAALM'],
    MES_DISPONIBLES: ['MESDISPONIBLES','MESESDISPONIBLES','COBERTURA','MESESCOBERTURA','COBERTURAMESES'],
    DISP_CENTROS: ['DISPCENTROS'],
    DIP_ALM: ['DIPALM'],
    DISPO: ['DISPO'],
    PRECIO: ['PRECIO'],
    ESTRATEGIC: ['ESTRATEGIC','ESTRATEGICO','TIPODEESTRATEGIA'],
    TIPO: ['TIPO'],
    forma_farm: ['FORMAFARM','FORMAFARMACEUTICA','FORMA'],
    INDICADOR: ['INDICADOR','ESTADOSTOCK','ESTADO'],
    INDICADOR_CENTROS: ['INDICADORCENTROS'],
    INDICADOR_ALM: ['INDICADORALM'],
    INDICADOR_NEW: ['INDICADORNEW'],
    NIVEL_ROTACION: ['NIVELROTACION','NIVELDEROTACION','ROTACION'],
    ESTADO_CONSUMO: ['ESTADOCONSUMO','CONSUMOESTADO'],
    INTERPRETACION: ['INTERPRETACION','OBSERVACION','COMENTARIO'],
    FECHA_VENCIMIENTO_CENTRO: ['FECHAVENCIMIENTOCENTRO'],
    FECHA_VENCIMIENTO_ALMACEN: ['FECHAVENCIMIENTOALMACEN'],
    FECHA_REPORTE: ['FECHAREPORTE','FECHA']
  };

  const aliasToCanonical = {};
  Object.entries(HEADER_ALIASES).forEach(([canonical, aliases]) => {
    aliases.forEach(a => { aliasToCanonical[norm(a)] = canonical; });
  });

  const resolveHeader = (txt) => {
    const k = norm(txt);
    if (!k) return '';
    if (aliasToCanonical[k]) return aliasToCanonical[k];

    if (/MEDCOD|CODIGO?MED|CODIGOPROD|CODIGOITEM|^CODIGO$|^COD$|ITEMCODE|CODPRODUCTO|CODIGOMEDICAMENTO/.test(k)) return 'MEDCOD';
    if (/NOMBREPRODUCTO|DESCRIPCIONPRODUCTO|DESCRIPCION|PRODUCTO|NOMBREMED|NOMBREINSUMO/.test(k)) return 'NOMBRE_PRODUCTO';
    if (/STOCKACTUAL|STOCK|SALDO|EXISTENCIA|DISPONIBLE/.test(k)) return 'STOCK_ACTUAL';
    if (/CMPA|CONSUMOPROMEDIO|CONSUMOMENSUAL|CPM/.test(k)) return 'CMPA';
    if (/MES(ES)?DISPONIBLES|COBERTURA(MESES)?/.test(k)) return 'MES_DISPONIBLES';
    if (/^PRECIO$|COSTO|PUNITARIO/.test(k)) return 'PRECIO';
    if (/ESTRATEGIC|ESTRATEGICO|TIPODEESTRATEGIA/.test(k)) return 'ESTRATEGIC';
    if (/^TIPO$|TIPOPRODUCTO|CLASE/.test(k)) return 'TIPO';
    if (/FORMAFARM|FORMAFARMACEUTICA|PRESENTACION|FORMA/.test(k)) return 'forma_farm';
    if (/INDICADOR|ESTADOSTOCK|ESTADO/.test(k)) return 'INDICADOR';
    if (/NIVELROTACION|ROTACION/.test(k)) return 'NIVEL_ROTACION';
    if (/ESTADOCONSUMO|CONSUMOESTADO/.test(k)) return 'ESTADO_CONSUMO';
    if (/INTERPRETACION|OBSERVACION|COMENTARIO/.test(k)) return 'INTERPRETACION';
    if (/FECHAVENCIMIENTOCENTRO/.test(k)) return 'FECHA_VENCIMIENTO_CENTRO';
    if (/FECHAVENCIMIENTOALMACEN/.test(k)) return 'FECHA_VENCIMIENTO_ALMACEN';
    if (/FECHAREPORTE|FECHACORTE|FECHAACTUALIZACION|^FECHA$/.test(k)) return 'FECHA_REPORTE';

    return txt;
  };

  // Find best header row by alias score (tolerante a archivos con encabezados distintos)
  let headerRow = -1;
  let bestScore = -1;
  for (let i = 0; i < Math.min(80, raw.length); i++) {
    const row = raw[i] || [];
    const found = new Set();
    row.forEach(c => {
      const key = resolveHeader(c);
      if (key) found.add(key);
    });
    const score = found.size + (found.has('MEDCOD') ? 2 : 0) + (found.has('NOMBRE_PRODUCTO') ? 1 : 0);
    if (score > bestScore) {
      bestScore = score;
      headerRow = i;
    }
  }
  if (headerRow === -1 || bestScore < 2) {
    throw new Error('No se reconocieron encabezados válidos en el archivo');
  }

  const headers = raw[headerRow].map(h => {
    const txt = h ? String(h).trim() : '';
    return resolveHeader(txt);
  });

  const toNum = v => {
    if (v == null || v === '') return 0;
    if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
    const s = String(v).trim().replace(/\s+/g, '');
    if (!s) return 0;
    const n = Number(
      s.replace(/\.(?=\d{3}(?:\D|$))/g, '').replace(',', '.')
    );
    return Number.isFinite(n) ? n : 0;
  };

  const toDateText = v => {
    if (v == null || v === '') return '';
    if (v instanceof Date && !Number.isNaN(v.getTime())) return v.toISOString().split('T')[0];
    const txt = String(v).trim();
    if (!txt) return '';
    const d = new Date(txt);
    if (!Number.isNaN(d.getTime())) return d.toISOString().split('T')[0];
    return txt;
  };

  const rows = [];
  for (let i = headerRow + 1; i < raw.length; i++) {
    const row = raw[i];
    if (!row || row.every(c => c == null || String(c).trim() === '')) continue;
    const obj = {};
    headers.forEach((h, j) => {
      if (!h) return;
      const val = row[j] !== undefined && row[j] !== null ? row[j] : '';
      if (obj[h] === undefined || obj[h] === '') obj[h] = val;
    });

    if (!obj.MEDCOD) {
      const codeEntry = Object.entries(obj).find(([k, v]) => /COD|ITEM/i.test(norm(k)) && v !== '' && v != null);
      if (codeEntry) obj.MEDCOD = codeEntry[1];
    }
    if (!obj.NOMBRE_PRODUCTO) {
      const nameEntry = Object.entries(obj).find(([k, v]) => /NOMBRE|DESCRIP|PRODUCT/i.test(norm(k)) && v !== '' && v != null);
      if (nameEntry) obj.NOMBRE_PRODUCTO = nameEntry[1];
    }

    const hasCoreData = Boolean(obj.MEDCOD || obj.NOMBRE_PRODUCTO);
    if (!hasCoreData) continue;

    // Normalize
    obj.MEDCOD         = String(obj.MEDCOD || '').replace(/\.0+$/,'').trim();
    if (!obj.MEDCOD) obj.MEDCOD = String(i - headerRow).padStart(5,'0');
    else if (/^\d+$/.test(obj.MEDCOD)) obj.MEDCOD = obj.MEDCOD.padStart(5,'0');
    obj.STOCK_ACTUAL   = toNum(
      obj.STOCK_ACTUAL ?? obj.STOCK_TOTAL ?? obj.STOCK_ALM ?? obj.STOCK_CENTROS
    );
    obj.STOCK_CENTROS  = toNum(obj.STOCK_CENTROS);
    obj.STOCK_ALM      = toNum(obj.STOCK_ALM);
    obj.STOCK_TOTAL    = toNum(obj.STOCK_TOTAL);
    obj.CMPA           = toNum(
      obj.CMPA ?? obj.CMPA_ALM ?? obj.CPMA_CENTROS ?? obj.CPMA
    );
    obj.CPMA_CENTROS   = toNum(obj.CPMA_CENTROS);
    obj.CMPA_ALM       = toNum(obj.CMPA_ALM);
    obj.CPMA           = toNum(obj.CPMA);
    obj.MES_DISPONIBLES= toNum(
      obj.MES_DISPONIBLES ?? obj.DIP_ALM ?? obj.DISP_CENTROS ?? obj.DISPO
    );
    obj.DISP_CENTROS   = toNum(obj.DISP_CENTROS);
    obj.DIP_ALM        = toNum(obj.DIP_ALM);
    obj.DISPO          = toNum(obj.DISPO);
    obj.NOMBRE_PRODUCTO= String(obj.NOMBRE_PRODUCTO     || '');
    obj.TIPO           = String(obj.TIPO                || '').toUpperCase().trim();
    obj.PRECIO         = toNum(obj.PRECIO);
    obj.ESTRATEGIC     = String(obj.ESTRATEGIC          || '').trim();
    obj.forma_farm     = String(obj.forma_farm          || '');
    obj.INDICADOR_CENTROS = String(obj.INDICADOR_CENTROS || '').toUpperCase().trim();
    obj.INDICADOR_ALM     = String(obj.INDICADOR_ALM     || '').toUpperCase().trim();
    obj.INDICADOR_NEW     = String(obj.INDICADOR_NEW     || '').toUpperCase().trim();
    obj.INDICADOR      = String(
      obj.INDICADOR ?? obj.INDICADOR_ALM ?? obj.INDICADOR_CENTROS ?? obj.INDICADOR_NEW ?? ''
    ).toUpperCase().trim();
    const hasIndicadorNew = Boolean(obj.INDICADOR_NEW);
    if (hasIndicadorNew) obj.INDICADOR = obj.INDICADOR_NEW;
    obj.NIVEL_ROTACION = String(obj.NIVEL_ROTACION      || '').toUpperCase().trim();
    obj.ESTADO_CONSUMO = String(obj.ESTADO_CONSUMO      || '').toUpperCase().trim();
    obj.INTERPRETACION = String(obj.INTERPRETACION      || '');

    if (!obj.INDICADOR) {
      const m = obj.MES_DISPONIBLES;
      obj.INDICADOR = m === 0 ? 'DESABASTECIDO' : m < 1 ? 'SUBSTOCK' : m <= 3 ? 'NORMOSTOCK' : 'SOBRESTOCK';
    }
    if (!obj.NIVEL_ROTACION) {
      const c = obj.CMPA;
      obj.NIVEL_ROTACION = c <= 0 ? 'SIN ROTACION' : c >= 1000 ? 'ALTA ROTACION' : c >= 100 ? 'MEDIA ROTACION' : 'BAJA ROTACION';
    }
    if (!obj.ESTADO_CONSUMO) {
      const c = obj.CMPA;
      obj.ESTADO_CONSUMO = c <= 0 ? 'SIN DATOS' : c >= 1000 ? 'CONSUMO MUY RECIENTE' : c >= 100 ? 'CONSUMO RECIENTE' : 'CONSUMO ANTIGUO';
    }
    if (!obj.forma_farm) obj.forma_farm = '—';
    if (!obj.INTERPRETACION || (hasIndicadorNew && /^Indicador\s+/i.test(obj.INTERPRETACION))) {
      obj.INTERPRETACION = `Indicador ${obj.INDICADOR} con ${obj.MES_DISPONIBLES.toFixed(2)} meses de cobertura.`;
    }
    obj.FECHA_VENCIMIENTO_CENTRO = toDateText(obj.FECHA_VENCIMIENTO_CENTRO);
    obj.FECHA_VENCIMIENTO_ALMACEN = toDateText(obj.FECHA_VENCIMIENTO_ALMACEN);
    if (obj.FECHA_REPORTE instanceof Date) {
      obj.FECHA_REPORTE = obj.FECHA_REPORTE.toISOString().split('T')[0];
    } else { obj.FECHA_REPORTE = String(obj.FECHA_REPORTE || ''); }
    rows.push(obj);
  }
  return rows;
}

/* ============================================================
   UTILIDADES
   ============================================================ */
const $ = id => document.getElementById(id);
const IND = {
  'DESABASTECIDO':{ l:'Desabastecido', c:'desab',  d:'No queda stock' },
  'SUBSTOCK':     { l:'Substock',      c:'subst',  d:'Stock por debajo de lo necesario' },
  'NORMOSTOCK':   { l:'Normostock',    c:'normo',  d:'Stock suficiente' },
  'SOBRESTOCK':   { l:'Sobrestock',    c:'sobre',  d:'Más stock del necesario' },
  'SIN ROTACION': { l:'Sin rotación',  c:'sinrot', d:'Hay stock, pero no registra consumo' },
  'OTRO':         { l:'Sin clasificar',c:'otro',   d:'El Excel no trae un indicador conocido' }
};
const INDS = Object.keys(IND);
const indOf = x => IND[x] ? x : 'OTRO';
function IND_L(x){ return IND[indOf(x)].l; }
function TIPO_L(t){ return t === 'M' ? 'Medicamentos' : t === 'I' ? 'Insumos' : 'Sin tipo'; }
const COV = [
  { l:'0 meses', f:m => m < .01 }, { l:'Menos de 1', f:m => m >= .01 && m < 1 }, { l:'1 a 3', f:m => m >= 1 && m < 3 },
  { l:'3 a 6', f:m => m >= 3 && m < 6 }, { l:'6 a 12', f:m => m >= 6 && m < 12 }, { l:'12 a 24', f:m => m >= 12 && m < 24 }, { l:'Más de 24', f:m => m >= 24 }
];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const plano = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const n0 = n => Math.round(Number(n) || 0).toLocaleString('es-PE');
const n1 = n => (Number(n) || 0).toLocaleString('es-PE', {minimumFractionDigits:1, maximumFractionDigits:1});
const pc = (a, b) => b ? n1(a / b * 100) + '%' : '0%';
const icon = n => `<svg class="ic"><use href="#i-${n}"/></svg>`;
const tag = x => `<span class="tag ${IND[indOf(x)].c}">${IND_L(x)}</span>`;
const fdate = s => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(s || ''); return m ? `${m[3]}/${m[2]}/${m[1]}` : (s || ''); };
const meses = m => m >= 100 ? n0(m) : n1(Math.max(0, m));
const contar = rows => { const c = {}; INDS.forEach(k => c[k] = 0); rows.forEach(v => c[v.ind]++); return c; };

/* ---------- Vencimientos (hoja consolidada) ---------- */
function diasVence(r){
  const ds = [r.FECHA_VENCIMIENTO_CENTRO, r.FECHA_VENCIMIENTO_ALMACEN].filter(Boolean).map(s => new Date(s)).filter(d => !isNaN(d));
  if (!ds.length) return null;
  const hoy = new Date(); hoy.setHours(0,0,0,0);
  return Math.ceil((Math.min(...ds) - hoy) / 86400000);
}
function grupoVence(r){ const d = diasVence(r); return d === null ? 'Sin fecha' : d < 0 ? 'Vencido' : d <= 90 ? 'Hasta 90 días' : d <= 180 ? '91 a 180 días' : 'Más de 180 días'; }

/* ============================================================
   REPORTES POR PRODUCTO (los de establecimientos están en sus archivos)
   ============================================================ */
const baseProd = r => ({ cod:r.MEDCOD, nom:r.NOMBRE_PRODUCTO, tipo:r.TIPO, est:'', red:'' });
const colsUno = [ { k:'ind', l:'Situación', tag:1 }, { k:'stk', l:'Stock', num:1 }, { k:'con', l:'Consumo mensual', num:1, opt:1 }, { k:'mes', l:'Meses de stock', num:1, bar:1 } ];
const gTipo = { k:'tipo', l:'Tipo', f:v => TIPO_L(v.tipo) }, gForma = { k:'forma', l:'Forma farmacéutica', f:v => v.r.forma_farm };

REPORTES.rotacion = {
  nombre: 'Rotación del almacén',
  base: baseProd,
  lentes: [ { k:'uno', l:'Almacén', ind:r => r.INDICADOR, mes:r => r.MES_DISPONIBLES, stk:r => r.STOCK_ACTUAL, con:r => r.CMPA } ],
  prioridad: { titulo:'Atender primero', nota:'Desabastecidos de alta rotación', f:v => v.ind === 'DESABASTECIDO' && v.r.NIVEL_ROTACION === 'ALTA ROTACION' },
  especiales: { alta: { l:'Alta rotación', nota:'productos de mayor consumo', f:v => v.r.NIVEL_ROTACION === 'ALTA ROTACION' } },
  agrupar: [ { k:'rot', l:'Rotación', f:v => v.r.NIVEL_ROTACION }, gTipo, gForma, { k:'cons', l:'Estado de consumo', f:v => v.r.ESTADO_CONSUMO } ],
  columnas: [ ...colsUno, { k:'rot', l:'Rotación', opt:1, v:v => v.r.NIVEL_ROTACION }, { k:'forma', l:'Forma', opt:1, v:v => v.r.forma_farm } ],
  excel: [ ['Código', r => r.MEDCOD], ['Descripción', r => r.NOMBRE_PRODUCTO], ['Tipo', r => r.TIPO], ['Forma', r => r.forma_farm], ['Stock', r => r.STOCK_ACTUAL], ['CMPA', r => r.CMPA], ['Meses de stock', r => r.MES_DISPONIBLES],
    ['Indicador', r => r.INDICADOR], ['Nivel de rotación', r => r.NIVEL_ROTACION], ['Estado de consumo', r => r.ESTADO_CONSUMO], ['Interpretación', r => r.INTERPRETACION], ['Fecha reporte', r => r.FECHA_REPORTE] ]
};

REPORTES.centros_alm = {
  nombre: 'Almacén y total de centros',
  base: baseProd,
  lentes: [
    { k:'alm',     l:'Almacén', ind:r => r.INDICADOR_ALM || r.INDICADOR,     mes:r => r.DIP_ALM,      stk:r => r.STOCK_ALM,     con:r => r.CMPA_ALM },
    { k:'centros', l:'Centros', ind:r => r.INDICADOR_CENTROS || r.INDICADOR, mes:r => r.DISP_CENTROS, stk:r => r.STOCK_CENTROS, con:r => r.CPMA_CENTROS }
  ],
  prioridad: { titulo:'Atender primero', nota:'Desabastecidos, en substock o con menos de 1 mes', f:v => v.ind === 'DESABASTECIDO' || v.ind === 'SUBSTOCK' || (v.mes < 1 && v.con > 0) },
  especiales: {
    critica:  { l:'Cobertura crítica',  nota:'menos de 1 mes en centros o en almacén', f:v => v.r.DISP_CENTROS < 1 || v.r.DIP_ALM < 1 },
    adecuada: { l:'Cobertura adecuada', nota:'3 meses o más en ambos',                 f:v => v.r.DISP_CENTROS >= 3 && v.r.DIP_ALM >= 3 }
  },
  sumas: [ ['Stock en centros', r => r.STOCK_CENTROS], ['Stock en almacén', r => r.STOCK_ALM] ],
  agrupar: [ gTipo, gForma, { k:'indC', l:'Situación en centros', f:v => IND_L(v.r.INDICADOR_CENTROS || v.r.INDICADOR) }, { k:'indA', l:'Situación en almacén', f:v => IND_L(v.r.INDICADOR_ALM || v.r.INDICADOR) } ],
  columnas: [
    { k:'ia', l:'Situación almacén', tag:1, v:v => v.r.INDICADOR_ALM || v.r.INDICADOR }, { k:'sa', l:'Stock almacén', num:1, v:v => v.r.STOCK_ALM }, { k:'ma', l:'Meses almacén', num:1, dec:1, v:v => v.r.DIP_ALM },
    { k:'ic', l:'Situación centros', tag:1, v:v => v.r.INDICADOR_CENTROS || v.r.INDICADOR }, { k:'sc', l:'Stock centros', num:1, v:v => v.r.STOCK_CENTROS }, { k:'mc', l:'Meses centros', num:1, dec:1, v:v => v.r.DISP_CENTROS }
  ],
  excel: [ ['Código', r => r.MEDCOD], ['Descripción', r => r.NOMBRE_PRODUCTO], ['Tipo', r => r.TIPO], ['Forma', r => r.forma_farm], ['Precio', r => r.PRECIO],
    ['Stock centros', r => r.STOCK_CENTROS], ['CPMA centros', r => r.CPMA_CENTROS], ['Meses centros', r => r.DISP_CENTROS], ['Indicador centros', r => r.INDICADOR_CENTROS],
    ['Stock almacén', r => r.STOCK_ALM], ['CMPA almacén', r => r.CMPA_ALM], ['Meses almacén', r => r.DIP_ALM], ['Indicador almacén', r => r.INDICADOR_ALM], ['Interpretación', r => r.INTERPRETACION], ['Fecha reporte', r => r.FECHA_REPORTE] ]
};

REPORTES.consolidado_vf = {
  nombre: 'Consolidado y vencimientos',
  base: baseProd,
  lentes: [ { k:'uno', l:'Total', ind:r => r.INDICADOR_NEW || r.INDICADOR, mes:r => r.DISPO || r.MES_DISPONIBLES, stk:r => r.STOCK_TOTAL || r.STOCK_ACTUAL, con:r => r.CPMA || r.CMPA } ],
  prioridad: { titulo:'Atender primero', nota:'Desabastecidos, en substock o que vencen en 90 días', motivo:v => { const d = diasVence(v.r); return d !== null && d >= 0 && d <= 90 ? (d === 0 ? 'vence hoy' : d === 1 ? 'vence en 1 día' : `vence en ${d} días`) : ''; }, f:v => { if (v.ind === 'DESABASTECIDO' || v.ind === 'SUBSTOCK') return true; const d = diasVence(v.r); return d !== null && d >= 0 && d <= 90; } },
  especiales: {
    v90:     { l:'Vencen en 90 días', nota:'en centros o en almacén', f:v => { const d = diasVence(v.r); return d !== null && d >= 0 && d <= 90; } },
    vencido: { l:'Ya vencidos', nota:'según la fecha más próxima', f:v => { const d = diasVence(v.r); return d !== null && d < 0; } }
  },
  sumas: [ ['Stock en centros', r => r.STOCK_CENTROS], ['Stock en almacén', r => r.STOCK_ALM], ['Stock total', r => r.STOCK_TOTAL] ],
  agrupar: [ { k:'vence', l:'Vencimiento', f:v => grupoVence(v.r), orden:['Vencido','Hasta 90 días','91 a 180 días','Más de 180 días','Sin fecha'] }, { k:'estr', l:'Estratégico', f:v => v.r.ESTRATEGIC }, gTipo ],
  columnas: [ ...colsUno, { k:'sc', l:'En centros', num:1, opt:1, v:v => v.r.STOCK_CENTROS }, { k:'sa', l:'En almacén', num:1, opt:1, v:v => v.r.STOCK_ALM },
    { k:'vc', l:'Vence en centro', fecha:1, opt:1, v:v => v.r.FECHA_VENCIMIENTO_CENTRO }, { k:'va', l:'Vence en almacén', fecha:1, opt:1, v:v => v.r.FECHA_VENCIMIENTO_ALMACEN } ],
  excel: [ ['Código', r => r.MEDCOD], ['Descripción', r => r.NOMBRE_PRODUCTO], ['Tipo', r => r.TIPO], ['Estratégico', r => r.ESTRATEGIC], ['Precio', r => r.PRECIO],
    ['Stock centros', r => r.STOCK_CENTROS], ['Stock almacén', r => r.STOCK_ALM], ['Stock total', r => r.STOCK_TOTAL], ['CPMA', r => r.CPMA], ['Meses de stock', r => r.DISPO || r.MES_DISPONIBLES], ['Indicador', r => r.INDICADOR_NEW || r.INDICADOR],
    ['Vence en centro', r => r.FECHA_VENCIMIENTO_CENTRO], ['Vence en almacén', r => r.FECHA_VENCIMIENTO_ALMACEN], ['Interpretación', r => r.INTERPRETACION], ['Fecha reporte', r => r.FECHA_REPORTE] ]
};

const NOMBRE_ARCHIVO = [ [DETALLE_FILE_PATTERN, 'detalle'], [CENTROS_FILE_PATTERN_JS, 'centros'], [/CONSOLIDADO[_\s-]*VF/i, 'consolidado_vf'], [/CENTROS[_\s-]*ALM/i, 'centros_alm'], [/ROTACION|DISP.?ALM/i, 'rotacion'] ];
const sinExt = f => String(f.name).replace(/\.(xlsm|xlsx|xls)$/i, '');
function titulos(){
  const t = driveFiles.map(f => { const m = NOMBRE_ARCHIVO.find(([re]) => re.test(f.name)); return m ? REPORTES[m[1]].nombre : ''; });
  // si dos archivos son del mismo tipo, o no se reconoce, se usa el nombre del archivo
  return t.map((x, i) => x && t.filter(y => y === x).length === 1 ? x : sinExt(driveFiles[i]).replace(/[_-]+/g, ' '));
}
function tipoReporte(file, data){
  if (DETALLE_FILE_PATTERN.test(file.name)) return 'detalle';
  if (CENTROS_FILE_PATTERN_JS.test(file.name)) return 'centros';
  if (/CONSOLIDADO[_\s-]*VF/i.test(file.name) || data.some(d => d.FECHA_VENCIMIENTO_CENTRO || d.FECHA_VENCIMIENTO_ALMACEN || d.INDICADOR_NEW)) return 'consolidado_vf';
  if (/CENTROS[_\s-]*ALM/i.test(file.name) || data.some(d => d.INDICADOR_ALM || d.INDICADOR_CENTROS || d.DIP_ALM || d.DISP_CENTROS)) return 'centros_alm';
  return 'rotacion';
}

/* ============================================================
   ESTADO Y CÁLCULO
   ============================================================ */
const PAGE = 50, IMPRIMIR_MAX = 300;
const filtrosVacios = () => ({ q:'', ind:'', tipo:'', cov:-1, grupo:null, esp:'' });
let S = null, DATA = [], P = null, SCOPE = [], LISTA = [], CARGA = 0;

function filaVista(r, lente){
  const b = P.base(r);
  return { r, ...b, ind:indOf(lente.ind(r)), mes:Number(lente.mes(r)) || 0, stk:Number(lente.stk(r)) || 0, con:Number(lente.con(r)) || 0 };
}
const lenteActiva = () => P.lentes.find(l => l.k === S.lente) || P.lentes[0];
function calcular(){
  const lente = lenteActiva(); let rows = DATA;
  if (P.porEstablecimiento) rows = rows.filter(r => (!S.red || r.RED === S.red) && (!S.est || r.establecimiento === S.est));
  if (lente.unico && !S.est) { const seen = new Set(); rows = rows.filter(r => !seen.has(r.cod_sismed) && seen.add(r.cod_sismed)); }
  SCOPE = rows.map(r => filaVista(r, lente));
}
const unidos = () => P.porEstablecimiento && !S.est && !lenteActiva().unico;          // un registro = producto + establecimiento
const cosa = n => `${n0(n)} ${unidos() ? (n === 1 ? 'registro' : 'registros') : (n === 1 ? 'producto' : 'productos')}`;
const especial = k => k === 'prioridad' ? { l:P.prioridad.titulo, f:P.prioridad.f } : P.especiales[k];

function filtrar(rows, sin){
  const F = S.f, words = plano(F.q).split(/\s+/).filter(Boolean), g = F.grupo && P.agrupar.find(x => x.k === F.grupo.k), e = F.esp && especial(F.esp);
  return rows.filter(v => {
    if (F.ind && sin !== 'ind' && v.ind !== F.ind) return false;
    if (F.tipo && sin !== 'tipo' && v.tipo !== F.tipo) return false;
    if (F.cov >= 0 && !COV[F.cov].f(v.mes)) return false;
    if (g && (g.f(v) || 'Sin dato') !== F.grupo.v) return false;
    if (e && !e.f(v)) return false;
    if (words.length) { const t = plano(v.nom + ' ' + v.cod + ' ' + v.est); if (!words.every(w => t.includes(w))) return false; }
    return true;
  });
}

/* ============================================================
   CARGA
   ============================================================ */
function estado(html){ $('dash-content').innerHTML = `<div class="state">${html}</div>`; }
const cargando = t => estado(`<div class="loader"></div><p>${esc(t)}</p>`);

async function initApp(){
  cargando('Conectando con Google Drive…');
  try {
    driveFiles = await fetchDriveFiles();
    if (!driveFiles.length) return estado(`<h1>No hay archivos Excel</h1><p>La carpeta ${esc(FOLDER_NAME)} está vacía o no está compartida con la cuenta que usa esta página.</p><button class="btn main" onclick="initApp()">Buscar otra vez</button>`);
    abrirDesdeEnlace();
  } catch (err) {
    console.error(err);
    estado(`<h1>No se pudo conectar con Google Drive</h1><p>${esc(err.message)}</p><button class="btn main" onclick="initApp()">Reintentar</button>`);
  }
}
async function refreshFiles(){
  const b = $('refresh-btn'); b.classList.add('spin'); b.disabled = true;
  try {
    driveFiles = await fetchDriveFiles(); fileDataCache = {};
    const f = driveFiles.find(x => x.id === activeFileId) || driveFiles[0];
    if (f) await selectFile(f.id, S && f.id === activeFileId ? S : null); else await initApp();
    if (f && $('report')) toast('Datos actualizados desde Drive.');
  } catch (e) { toast('No se pudo actualizar: ' + e.message); }
  finally { b.classList.remove('spin'); b.disabled = false; }
}
function dibujarArchivos(){
  const t = titulos();
  $('file-nav').innerHTML = driveFiles.map((f, i) => {
    const d = f.modifiedTime ? new Date(f.modifiedTime).toLocaleDateString('es-PE', {day:'2-digit', month:'short'}) : '';
    return `<button data-id="${esc(f.id)}" ${f.id === activeFileId ? 'aria-current="page"' : ''} title="${esc(f.name)}"><b>${esc(t[i])}</b><span>${esc(sinExt(f))}</span><small>${d ? 'Subido el ' + d : ''}</small></button>`;
  }).join('');
  const on = $('file-nav').querySelector('[aria-current]'); if (on) on.scrollIntoView({block:'nearest', inline:'nearest'});
}
/* Cada reporte (y cada establecimiento) tiene su propio enlace: #/ARCHIVO/ESTABLECIMIENTO */
function leerEnlace(){ return location.hash.replace(/^#\/?/, '').split('/').map(x => { try { return decodeURIComponent(x); } catch (e) { return ''; } }); }
function escribirEnlace(){
  const f = driveFiles.find(x => x.id === activeFileId);
  if (f) history.replaceState(null, '', '#/' + encodeURIComponent(sinExt(f)) + (S && S.est ? '/' + encodeURIComponent(S.est) : ''));
}
function abrirDesdeEnlace(){
  const [a, est] = leerEnlace(), f = driveFiles.find(x => sinExt(x) === a) || driveFiles[0];
  selectFile(f.id, null, est);
}
window.addEventListener('hashchange', () => { if (driveFiles.length) abrirDesdeEnlace(); });

async function selectFile(id, conservar = null, est = ''){
  activeFileId = id; const turno = ++CARGA, file = driveFiles.find(f => f.id === id);
  dibujarArchivos();
  if (!fileDataCache[id]) cargando(`Abriendo ${sinExt(file)}…`);
  try {
    const data = fileDataCache[id] || (fileDataCache[id] = await downloadAndParse(id));
    if (turno !== CARGA) return;                                   // ya se eligió otro reporte
    if (!data.length) return estado('<h1>Este archivo no tiene datos</h1><p>Revisa el Excel en Drive y vuelve a actualizar.</p>');
    DATA = data; P = REPORTES[tipoReporte(file, data)];
    S = conservar || { lente:P.lentes[0].k, red:'', est:'', tab:'resumen', f:filtrosVacios(), sort:null, page:1, umbral:6, por:P.agrupar[0].k, todos:false };
    if (est && P.porEstablecimiento && data.some(r => r.establecimiento === est)) S.est = est;
    escribirEnlace();
    armar(file); pintar();
    if (!conservar) window.scrollTo(0, 0);
  } catch (e) {
    if (turno !== CARGA) return;
    console.error(e);
    estado(`<h1>No se pudo abrir ${esc(file.name)}</h1><p>${esc(e.message)}</p><button class="btn main" onclick="selectFile(activeFileId)">Reintentar</button>`);
  }
}

/* ============================================================
   PANTALLA
   ============================================================ */
function armar(file){
  const i = driveFiles.indexOf(file), fecha = fdate(DATA[0].FECHA_REPORTE), multi = P.porEstablecimiento;
  $('dash-content').innerHTML = `<div id="report">
    <header class="head">
      <div><h1>${esc(titulos()[i])}</h1><p>${fecha ? `Reporte del ${esc(fecha)}. ` : ''}<span id="alcance"></span></p></div>
      <div class="actions no-print">
        <button class="btn" id="bPrint">${icon('print')}Imprimir o guardar PDF</button>
        <div class="menu"><button class="btn main" id="bDown" aria-expanded="false" aria-controls="downMenu">${icon('down')}Descargar</button>
          <div id="downMenu" class="menu-list" hidden></div></div>
      </div>
    </header>
    <div class="bar no-print">
      <div class="tabs" role="group" aria-label="Vista"><button data-tab="resumen">Resumen</button><button data-tab="lista">Lista <b id="nLista"></b></button></div>
      <div class="find">${icon('search')}<input id="q" type="search" placeholder="Buscar producto o código" aria-label="Buscar producto o código"></div>
      ${multi ? `<select id="fRed" aria-label="Red"></select><select id="fEst" aria-label="Establecimiento"></select>` : ''}
      ${P.lentes.length > 1 ? `<div class="seg" role="group" aria-label="Stock a revisar">${P.lentes.map(l => `<button data-lente="${l.k}">${l.l}</button>`).join('')}</div>` : ''}
    </div>
    <div id="vResumen">
      <div class="status" id="status"></div>
      <section class="block shelf-block"><div class="block-head"><h2>Para cuántos meses alcanza</h2><span class="muted" id="unidad"></span></div>
        <div class="shelf" id="shelf"></div><p class="axis">Meses de stock al ritmo de consumo actual. En 0 meses están los desabastecidos y los que no registran consumo.</p></section>
      <div class="facts" id="facts"></div>
      <div class="duo">
        <section class="block"><div class="block-head"><div><h2 id="prT"></h2><p class="muted" id="prN"></p></div><button class="linkish no-print" data-esp="prioridad">Ver todos</button></div><ol class="rank" id="prL"></ol></section>
        <section class="block"><div class="block-head"><div><h2>Mayor sobrestock</h2><p class="muted" id="soN"></p></div>
          <label class="umbral no-print">Desde <input type="range" id="umbral" min="6" max="36" step="1"><output id="umbralV"></output></label></div><ol class="rank" id="soL"></ol></section>
      </div>
      <section class="block"><div class="block-head"><h2>Comparar por</h2><div class="chips no-print" id="porChips" role="group" aria-label="Comparar por"></div></div><h3 class="only-print" id="porP"></h3>
        <div class="table-scroll" id="porT"></div></section>
      <section class="block"><div class="block-head"><div><h2>Mayor consumo</h2><p class="muted">Unidades por mes, en promedio</p></div></div><ol class="rank two" id="coL"></ol></section>
    </div>
    <div id="vLista">
      <div class="filters no-print"><div class="chips" id="indChips" role="group" aria-label="Situación"></div>
        <select id="fTipo" aria-label="Tipo de producto"><option value="">Medicamentos e insumos</option><option value="M">Solo medicamentos</option><option value="I">Solo insumos</option></select></div>
      <div class="active" id="activos"></div>
      <div class="block flush"><div class="table-scroll" id="tabla"></div></div>
      <div class="pager no-print" id="pager"></div>
    </div></div>`;

  $('q').value = S.f.q; $('umbral').value = S.umbral; $('fTipo').value = S.f.tipo;
  let t; $('q').oninput = e => { clearTimeout(t); t = setTimeout(() => { S.f.q = e.target.value.trim(); S.page = 1; if (S.f.q) S.tab = 'lista'; pintarLista(); tabs(); }, 180); };
  $('fTipo').onchange = e => { S.f.tipo = e.target.value; S.page = 1; pintarLista(); };
  $('umbral').oninput = e => { S.umbral = +e.target.value; pintarSobre(); menuDescarga(); };
  $('bPrint').onclick = () => window.print();
  $('bDown').onclick = () => abrirMenu($('downMenu').hidden);
  if (multi) {
    const reds = [...new Set(DATA.map(r => r.RED).filter(Boolean))].sort();
    $('fRed').innerHTML = '<option value="">Todas las redes</option>' + reds.map(r => `<option>${esc(r)}</option>`).join('');
    $('fRed').onchange = e => { S.red = e.target.value; S.est = ''; opcionesEst(); cambiarAlcance(); };
    $('fEst').onchange = e => { S.est = e.target.value; cambiarAlcance(); };
    $('fRed').value = S.red; opcionesEst();
  }
}
function opcionesEst(){
  const g = {}; DATA.forEach(r => { if (!S.red || r.RED === S.red) (g[r.RED || 'Sin red'] = g[r.RED || 'Sin red'] || new Set()).add(r.establecimiento); });
  $('fEst').innerHTML = '<option value="">Todos los establecimientos</option>' + Object.keys(g).sort().map(k => `<optgroup label="${esc(k)}">${[...g[k]].sort((a, b) => a.localeCompare(b, 'es', {numeric:true})).map(e => `<option>${esc(e)}</option>`).join('')}</optgroup>`).join('');
  $('fEst').value = S.est;
}
function cambiarAlcance(){
  if (S.f.grupo && ['red','est'].includes(S.f.grupo.k)) S.f.grupo = null;
  S.page = 1; escribirEnlace(); pintar();
}
function elegirEst(est){ S.est = est; S.red = ''; $('fRed').value = ''; opcionesEst(); S.f = filtrosVacios(); $('q').value = ''; $('fTipo').value = ''; cambiarAlcance(); window.scrollTo(0, 0); }

function pintar(){ calcular(); pintarResumen(); pintarLista(); tabs(); menuDescarga(); }
function tabs(){
  document.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === S.tab));
  document.querySelectorAll('[data-lente]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lente === S.lente));
  $('vResumen').hidden = S.tab !== 'resumen'; $('vLista').hidden = S.tab !== 'lista';
}
// Abre la lista ya filtrada por lo que se tocó en el resumen
function irLista(cambio){ S.f = { ...filtrosVacios(), ...cambio }; $('q').value = S.f.q; $('fTipo').value = S.f.tipo; S.page = 1; S.tab = 'lista'; pintarLista(); tabs(); window.scrollTo(0, 0); }

function chipsHTML(id, opts, cur){ $(id).innerHTML = opts.map(o => `<button data-v="${esc(o.v)}" aria-pressed="${o.v === cur}">${o.dot ? `<i class="${o.dot}"></i>` : ''}${esc(o.l)}${o.n !== undefined ? ` <b>${n0(o.n)}</b>` : ''}</button>`).join(''); }
const mix = c => `<span class="mix" data-tip="${INDS.filter(k => c[k]).map(k => `${IND[k].l}: ${n0(c[k])}`).join(', ')}">${INDS.filter(k => c[k]).map(k => `<i class="${IND[k].c}" style="flex:${c[k]}"></i>`).join('')}</span>`;

/* ---------- Resumen ---------- */
function itemRank(v, i, valor, unidad, motivo = ''){
  return `<li class="${i >= 8 ? 'extra' : ''}"><button data-ficha="${esc(v.cod)}"><span class="rk"><b>${esc(v.nom)}</b><small>${esc(v.cod)}${v.est && !S.est && unidos() ? ', ' + esc(v.est) : ''}${motivo ? `, <strong>${motivo}</strong>` : ''}</small></span><span class="val"><b>${valor}</b><small>${unidad}</small></span>${tag(v.ind)}</button></li>`;
}
function pintarResumen(){
  const N = SCOPE.length, c = contar(SCOPE), lente = lenteActiva();
  const donde = !P.porEstablecimiento ? '' : lente.unico && !S.est ? 'Stock del almacén, sin repetir productos.' : S.est ? `${S.est}.` : `${S.red || 'Todas las redes'}, ${n0(new Set(SCOPE.map(v => v.est)).size)} establecimientos.`;
  $('alcance').textContent = `${cosa(N)}${donde ? '. ' + donde : '.'}`;
  $('status').innerHTML = INDS.filter(k => k !== 'OTRO' || c[k]).map(k => `<button class="${IND[k].c}" data-ind="${k}"><span><i class="${IND[k].c}"></i>${IND[k].l}</span><b>${n0(c[k])}</b><em>${pc(c[k], N)}</em><small>${IND[k].d}</small></button>`).join('');

  // estante: cada caja son "u" productos, apiladas por meses de cobertura
  const cols = COV.map(x => { const rows = SCOPE.filter(v => x.f(v.mes)); return { n:rows.length, c:contar(rows) }; });
  const max = Math.max(1, ...cols.map(x => x.n)), u = [1,2,5,10,20,50,100,200,500,1000,2000].find(x => max / x <= 90) || 5000;
  $('unidad').textContent = u === 1 ? `Cada caja es un ${unidos() ? 'registro' : 'producto'}` : `Cada caja son ${n0(u)} ${unidos() ? 'registros' : 'productos'}`;
  $('shelf').innerHTML = cols.map((x, i) => `<button data-cov="${i}" ${x.n ? '' : 'disabled'} aria-label="${COV[i].l}${i ? ' meses' : ''}: ${cosa(x.n)}"><span class="cnt"><b>${n0(x.n)}</b> ${pc(x.n, N)}</span><span class="boxes">${INDS.map(k => `<i class="${IND[k].c}"></i>`.repeat(x.c[k] ? Math.max(1, Math.round(x.c[k] / u)) : 0)).join('')}</span><span class="lbl">${COV[i].l}</span></button>`).join('');

  const esp = Object.entries(P.especiales).filter(([, e]) => !e.solo || e.solo === lente.k);
  $('facts').innerHTML = esp.map(([k, e]) => { const n = SCOPE.filter(e.f).length; return `<button data-esp="${k}"><span>${e.l}</span><b>${n0(n)}</b><small>${e.nota}</small></button>`; }).join('')
    + (P.sumas || []).map(([l, f]) => `<div><span>${l}</span><b>${n0(SCOPE.reduce((a, v) => a + f(v.r), 0))}</b><small>unidades</small></div>`).join('');
  $('facts').hidden = !$('facts').innerHTML;

  const pr = SCOPE.filter(P.prioridad.f).sort((a, b) => b.con - a.con);
  $('prT').textContent = P.prioridad.titulo; $('prN').textContent = `${P.prioridad.nota}: ${n0(pr.length)}`;
  $('prL').innerHTML = pr.slice(0, 15).map((v, i) => itemRank(v, i, n0(v.con), 'consumo al mes', P.prioridad.motivo ? P.prioridad.motivo(v) : '')).join('') || '<li class="none">Nada urgente con estos filtros.</li>';
  $('coL').innerHTML = SCOPE.filter(v => v.con > 0).sort((a, b) => b.con - a.con).slice(0, 12).map(v => itemRank(v, 0, n0(v.con), 'al mes')).join('') || '<li class="none">No hay consumo registrado.</li>';
  pintarSobre(); pintarPor();
}
const sobreRows = rows => rows.filter(v => v.ind === 'SOBRESTOCK' && v.mes >= S.umbral).sort((a, b) => b.mes - a.mes);
function pintarSobre(){
  const so = sobreRows(SCOPE);
  $('umbralV').textContent = `${S.umbral} meses`; $('soN').textContent = `Con ${S.umbral} meses o más: ${n0(so.length)}`;
  $('soL').innerHTML = so.slice(0, 15).map((v, i) => itemRank(v, i, meses(v.mes), 'meses')).join('') || '<li class="none">No hay sobrestock desde ese número de meses.</li>';
}
function pintarPor(){
  const ops = P.agrupar.filter(g => !(P.porEstablecimiento && ((S.est && ['red','est'].includes(g.k)) || (!unidos() && ['red','est'].includes(g.k)))));
  if (!ops.some(g => g.k === S.por)) S.por = ops[0].k;
  const g = ops.find(x => x.k === S.por), map = {};
  chipsHTML('porChips', ops.map(o => ({v:o.k, l:o.l})), S.por); $('porP').textContent = g.l;
  SCOPE.forEach(v => { const k = g.f(v) || 'Sin dato'; (map[k] = map[k] || []).push(v); });
  let rows = Object.entries(map).map(([k, vs]) => ({ k, n:vs.length, c:contar(vs) }));
  const malo = x => (x.c.DESABASTECIDO + x.c.SUBSTOCK) / x.n;
  rows.sort(g.orden ? (a, b) => g.orden.indexOf(a.k) - g.orden.indexOf(b.k) : ['red','est'].includes(g.k) ? (a, b) => malo(b) - malo(a) : (a, b) => b.n - a.n);
  const total = rows.length; if (!S.todos) rows = rows.slice(0, 12);
  $('porT').innerHTML = `<table><thead><tr><th>${g.l}</th><th class="opt">Composición</th><th class="num">Desabastecido</th><th class="num">Substock</th><th class="num opt">Normostock</th><th class="num opt">Sobrestock</th><th class="num opt">Sin rotación</th><th class="num">Total</th></tr></thead><tbody>${rows.map(x =>
    `<tr class="go" data-grupo="${esc(x.k)}"><td><button class="cell">${esc(x.k)}</button></td><td class="opt">${mix(x.c)}</td><td class="num"><b>${pc(x.c.DESABASTECIDO, x.n)}</b></td><td class="num">${pc(x.c.SUBSTOCK, x.n)}</td><td class="num opt">${pc(x.c.NORMOSTOCK, x.n)}</td><td class="num opt">${pc(x.c.SOBRESTOCK, x.n)}</td><td class="num opt">${pc(x.c['SIN ROTACION'], x.n)}</td><td class="num">${n0(x.n)}</td></tr>`).join('')}</tbody></table>${total > 12 ? `<button class="linkish more no-print" id="porMas">${S.todos ? 'Ver menos' : `Ver los ${n0(total)}`}</button>` : ''}`;
}

/* ---------- Lista ---------- */
function columnas(){
  const con = P.porEstablecimiento && !S.est && !lenteActiva().unico;
  let cols = P.columnas;
  if (lenteActiva().unico && !S.est) cols = cols.filter(c => /a$/.test(c.k));   // solo columnas de almacén
  // en celular se ocultan las columnas del lado que no se está revisando
  else if (P.lentes.length > 1) cols = cols.map(c => ({ ...c, opt:!c.k.endsWith(S.lente === 'alm' ? 'a' : 'c') }));
  return [ { k:'nom', l:'Producto' }, ...(con ? [{ k:'est', l:'Establecimiento' }] : []), ...cols ];
}
const valor = (c, v) => c.v ? c.v(v) : v[c.k];
function celda(c, v){
  const x = valor(c, v);
  if (c.k === 'nom') return `<button class="cell" data-ficha="${esc(v.cod)}">${esc(v.nom)}</button><small>${esc(v.cod)}, ${v.tipo === 'I' ? 'insumo' : v.tipo === 'M' ? 'medicamento' : 'sin tipo'}</small>`;
  if (c.k === 'est') return `${esc(v.est)}<small>${esc(v.red)}</small>`;
  if (c.tag) return tag(x);
  if (c.bar) return `<span class="cov"><b>${meses(x)}</b><i><u class="${IND[v.ind].c}" style="width:${Math.min(100, Math.max(0, x) / 12 * 100)}%"></u></i></span>`;
  if (c.fecha) return esc(fdate(x)) || '<span class="muted">Sin fecha</span>';
  if (c.num) return c.dec ? meses(x) : n0(x);
  return esc(x) || '<span class="muted">Sin dato</span>';
}
function ordenar(rows, cols){
  const s = S.sort, c = s && cols.find(x => x.k === s.k);
  if (!c) return [...rows].sort((a, b) => INDS.indexOf(a.ind) - INDS.indexOf(b.ind) || b.con - a.con);   // lo que falta y más se consume, primero
  const orden = v => c.tag ? INDS.indexOf(indOf(valor(c, v))) : valor(c, v);
  return [...rows].sort((a, b) => { const x = orden(a), y = orden(b); return (typeof x === 'number' ? x - y : String(x).localeCompare(String(y), 'es', {numeric:true})) * s.dir; });
}
function pintarLista(max){
  const cols = columnas(); LISTA = ordenar(filtrar(SCOPE), cols);
  const F = S.f, sinInd = contar(filtrar(SCOPE, 'ind')), pages = Math.max(1, Math.ceil(LISTA.length / PAGE));
  S.page = Math.min(S.page, pages); $('nLista').textContent = n0(LISTA.length);
  chipsHTML('indChips', [{ v:'', l:'Todos', n:Object.values(sinInd).reduce((a, b) => a + b, 0) }, ...INDS.filter(k => sinInd[k] || k === F.ind).map(k => ({ v:k, l:IND[k].l, dot:IND[k].c, n:sinInd[k] }))], F.ind);
  const act = [];
  if (F.q) act.push(['q', `Búsqueda: ${F.q}`]); if (F.cov >= 0) act.push(['cov', `Meses de stock: ${COV[F.cov].l.toLowerCase()}`]);
  if (F.grupo) act.push(['grupo', `${P.agrupar.find(g => g.k === F.grupo.k).l}: ${F.grupo.v}`]); if (F.esp) act.push(['esp', especial(F.esp).l]);
  $('activos').innerHTML = `<span role="status">${cosa(LISTA.length)}</span>` + act.map(([k, l]) => `<button data-quitar="${k}" aria-label="Quitar filtro ${esc(l)}">${esc(l)}${icon('close')}</button>`).join('') + (act.length || F.ind || F.tipo ? '<button class="linkish no-print" data-quitar="todo">Quitar filtros</button>' : '');
  const slice = max ? LISTA.slice(0, max) : LISTA.slice((S.page - 1) * PAGE, S.page * PAGE), s = S.sort || {};
  $('tabla').innerHTML = `<table><thead><tr>${cols.map(c => `<th class="${c.num ? 'num' : ''} ${c.opt ? 'opt' : ''}" ${s.k === c.k ? `aria-sort="${s.dir > 0 ? 'ascending' : 'descending'}"` : ''}><button data-sort="${c.k}">${c.l}</button></th>`).join('')}</tr></thead><tbody>${slice.map(v => `<tr class="go" data-ficha="${esc(v.cod)}">${cols.map(c => `<td class="${c.num ? 'num' : ''} ${c.opt ? 'opt' : ''}">${celda(c, v)}</td>`).join('')}</tr>`).join('') || `<tr><td class="none" colspan="${cols.length}">Ningún producto coincide. Quita un filtro o prueba otra búsqueda.</td></tr>`}</tbody></table>${max && LISTA.length > max ? `<p class="none">Se imprimen los primeros ${n0(max)} de ${n0(LISTA.length)}. La lista completa está en el Excel.</p>` : ''}`;
  $('pager').innerHTML = pages > 1 ? `<button class="btn" data-pag="-1" ${S.page <= 1 ? 'disabled' : ''}>Anterior</button><span>Página ${S.page} de ${n0(pages)}</span><button class="btn" data-pag="1" ${S.page >= pages ? 'disabled' : ''}>Siguiente</button>` : '';
  if (!max) menuDescarga();
}

/* ---------- Ficha de un producto ---------- */
function abrirFicha(cod){
  const filas = DATA.filter(r => P.base(r).cod === cod); if (!filas.length) return;
  const b = P.base(filas[0]), r = filas[0], d = $('ficha');
  const dato = (l, x) => x === '' || x === undefined || x === null || x === '—' ? '' : `<div><dt>${l}</dt><dd>${esc(x)}</dd></div>`;
  const bloque = (l, v) => `<div class="fic"><h3>${l}</h3>${tag(v.ind)}<p><b>${meses(v.mes)}</b> meses de stock</p><small>${n0(v.stk)} unidades, consumo de ${n1(v.con)} al mes</small></div>`;
  let cuerpo;
  if (P.porEstablecimiento) {
    const c0 = P.lentes[0], vs = filas.map(x => filaVista(x, c0)).sort((x, y) => INDS.indexOf(x.ind) - INDS.indexOf(y.ind) || x.mes - y.mes), c = contar(vs), alm = P.lentes.find(l => l.k === 'alm');
    cuerpo = `${alm ? `<div class="fics">${bloque('En almacén', filaVista(r, alm))}</div>` : ''}<h3>En ${n0(vs.length)} establecimientos</h3>${mix(c)}
      <table><thead><tr><th>Establecimiento</th><th>Situación</th><th class="num">Stock</th><th class="num">Meses</th></tr></thead><tbody>${vs.map(v => `<tr class="${v.est === S.est ? 'aqui' : ''}"><td><button class="cell" data-irest="${esc(v.est)}">${esc(v.est)}</button><small>${esc(v.red)}</small></td><td>${tag(v.ind)}</td><td class="num">${n0(v.stk)}</td><td class="num">${meses(v.mes)}</td></tr>`).join('')}</tbody></table>`;
  } else cuerpo = `<div class="fics">${P.lentes.map(l => bloque(P.lentes.length > 1 ? 'En ' + l.l.toLowerCase() : 'Stock', filaVista(r, l))).join('')}</div>${r.INTERPRETACION ? `<p class="interp">${esc(r.INTERPRETACION)}</p>` : ''}`;
  const conocidas = P.porEstablecimiento ? dato('Estratégico', r.estrategic) + dato('Suministro', r.SUMINISTRO)
    : dato('Forma', r.forma_farm) + dato('Estratégico', r.ESTRATEGIC) + dato('Precio', r.PRECIO ? 'S/ ' + r.PRECIO.toLocaleString('es-PE') : '') + dato('Rotación', r.NIVEL_ROTACION) + dato('Estado de consumo', r.ESTADO_CONSUMO)
      + dato('Vence en centro', fdate(r.FECHA_VENCIMIENTO_CENTRO)) + dato('Vence en almacén', fdate(r.FECHA_VENCIMIENTO_ALMACEN));
  d.innerHTML = `<header><div><h2 id="fichaTitle">${esc(b.nom)}</h2><p>Código ${esc(b.cod)}, ${b.tipo === 'I' ? 'insumo' : b.tipo === 'M' ? 'medicamento' : 'sin tipo'}</p></div><button class="icon-btn" data-cerrar aria-label="Cerrar">${icon('close')}</button></header>
    <div class="fbody">${cuerpo}<dl>${conocidas}</dl></div><footer><button class="btn main" data-fxlsx="${esc(cod)}">${icon('down')}Descargar este producto</button></footer>`;
  d.showModal(); d.querySelector('.fbody').scrollTop = 0;
}
$('ficha').addEventListener('click', e => {
  const d = $('ficha');
  if (e.target === d || e.target.closest('[data-cerrar]')) return d.close();
  const est = e.target.closest('[data-irest]'), x = e.target.closest('[data-fxlsx]');
  if (est) { d.close(); elegirEst(est.dataset.irest); }
  if (x) saveXlsx('producto_' + x.dataset.fxlsx, [['Producto', aExcel(DATA.filter(r => P.base(r).cod === x.dataset.fxlsx))]]);
});

/* ============================================================
   DESCARGAS
   ============================================================ */
function menuDescarga(){
  const m = $('downMenu'); if (!m) return;
  const op = (k, t, s) => `<button data-dl="${k}"><b>${t}</b><span>${s}</span></button>`;
  const donde = S.est || S.red;
  m.innerHTML = (LISTA.length !== SCOPE.length ? op('lista', 'Solo lo filtrado', `${cosa(LISTA.length)}, en Excel`) : '')
    + op('todo', donde ? `Reporte de ${esc(donde)}` : 'Reporte completo', `Resumen, atender primero, sobrestock y ${cosa(SCOPE.length)}`)
    + op('desab', 'Solo lo que falta', `${cosa(SCOPE.filter(v => v.ind === 'DESABASTECIDO' || v.ind === 'SUBSTOCK').length)} en desabastecido o substock`)
    + op('orig', 'Archivo original', 'El Excel tal como está en Drive');
}
function abrirMenu(v){ $('downMenu').hidden = !v; $('bDown').setAttribute('aria-expanded', v); if (v) $('downMenu').querySelector('button').focus(); }
const aExcel = rows => rows.map(r => Object.fromEntries(P.excel.map(([h, f]) => [h, f(r) ?? ''])));
const deVistas = vs => aExcel(vs.map(v => v.r));
function resumenExcel(vs){
  const c = contar(vs), N = vs.length;
  return INDS.filter(k => k !== 'OTRO' || c[k]).map(k => ({ 'Situación':IND[k].l, 'Cantidad':c[k], '%':N ? +(c[k] / N * 100).toFixed(1) : 0, 'Medicamentos':vs.filter(v => v.ind === k && v.tipo === 'M').length, 'Insumos':vs.filter(v => v.ind === k && v.tipo === 'I').length }))
    .concat([{ 'Situación':'Total', 'Cantidad':N, '%':N ? 100 : 0, 'Medicamentos':vs.filter(v => v.tipo === 'M').length, 'Insumos':vs.filter(v => v.tipo === 'I').length }]);
}
function gruposExcel(k, titulo){
  const g = {}; SCOPE.forEach(v => (g[v[k]] = g[v[k]] || []).push(v));
  return Object.entries(g).map(([n, vs]) => { const c = contar(vs); return { [titulo]:n, ...(k === 'est' ? {'Red':vs[0].red} : {}), 'Desabastecido':c.DESABASTECIDO, 'Substock':c.SUBSTOCK, 'Normostock':c.NORMOSTOCK, 'Sobrestock':c.SOBRESTOCK, 'Sin rotación':c['SIN ROTACION'], 'Total':vs.length, 'Desabastecido %':+(c.DESABASTECIDO / vs.length * 100).toFixed(1) }; }).sort((a, b) => b['Desabastecido %'] - a['Desabastecido %']);
}
function descargar(k){
  const file = driveFiles.find(f => f.id === activeFileId), base = sinExt(file) + (S.est || S.red ? '_' + (S.est || S.red) : '') + (P.lentes.length > 1 ? '_' + lenteActiva().l : '');
  if (k === 'orig') return descargarOriginal(file);
  toast('Preparando el Excel…');
  setTimeout(() => {
    if (k === 'lista') return saveXlsx(base + '_filtrado', [['Productos', deVistas(LISTA)], ['Resumen', resumenExcel(LISTA)]]);
    if (k === 'desab') return saveXlsx(base + '_lo_que_falta', [['Desabastecido', deVistas(SCOPE.filter(v => v.ind === 'DESABASTECIDO').sort((a, b) => b.con - a.con))], ['Substock', deVistas(SCOPE.filter(v => v.ind === 'SUBSTOCK').sort((a, b) => a.mes - b.mes))]]);
    saveXlsx(base, [['Resumen', resumenExcel(SCOPE)], ...(unidos() ? [['Por red', gruposExcel('red', 'Red')], ['Por establecimiento', gruposExcel('est', 'Establecimiento')]] : []),
      ['Atender primero', deVistas(SCOPE.filter(P.prioridad.f).sort((a, b) => b.con - a.con))], [`Sobrestock ${S.umbral} meses o más`, deVistas(sobreRows(SCOPE))], ['Productos', deVistas(SCOPE)]]);
  }, 30);
}
async function descargarOriginal(file){
  toast(`Descargando ${file.name}…`);
  try {
    const res = await authFetch(`https://www.googleapis.com/drive/v3/files/${file.id}?alt=media`);
    if (!res.ok) throw new Error(`Drive respondió ${res.status}`);
    const a = document.createElement('a'); a.href = URL.createObjectURL(await res.blob()); a.download = file.name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast(`Se descargó ${file.name}`);
  } catch (e) { toast('No se pudo descargar el archivo original: ' + e.message); }
}
const XL_FILL = { DESABASTECIDO:'FADFDB', SUBSTOCK:'FCEED3', NORMOSTOCK:'DDF2E6', SOBRESTOCK:'E1EBFA', 'SIN ROTACION':'F4E2F0' };
const DECIMAL = /^(CPMA|CMPA|Meses|Precio)/;
function hoja(rows){
  const ws = XLSX.utils.json_to_sheet(rows), heads = Object.keys(rows[0]);
  ws['!cols'] = heads.map(h => ({ wch:Math.min(60, Math.max(h.length + 4, ...rows.slice(0, 300).map(r => String(r[h]).length + 2))) }));
  ws['!rows'] = [{ hpt:24 }]; ws['!autofilter'] = { ref:ws['!ref'] };
  heads.forEach((h, c) => {
    ws[XLSX.utils.encode_cell({ r:0, c })].s = { font:{ bold:true, color:{ rgb:'FFFFFF' } }, fill:{ fgColor:{ rgb:'23295C' } }, alignment:{ vertical:'center' } };
    const ind = /^(Indicador|Situación)/.test(h);
    rows.forEach((row, i) => { const cell = ws[XLSX.utils.encode_cell({ r:i + 1, c })]; if (!cell) return;
      if (ind) { const f = XL_FILL[plano(row[h]).toUpperCase()]; if (f) cell.s = { fill:{ fgColor:{ rgb:f } } }; }
      if (cell.t === 'n') cell.z = DECIMAL.test(h) ? '#,##0.00' : h.endsWith('%') ? '0.0' : '#,##0'; });
  });
  return ws;
}
function saveXlsx(name, sheets){
  const ok = sheets.filter(([, r]) => r.length); if (!ok.length) return toast('No hay productos para descargar con estos filtros.');
  try {
    const wb = XLSX.utils.book_new(), d = new Date(), z = n => String(n).padStart(2, '0');
    ok.forEach(([n, r]) => XLSX.utils.book_append_sheet(wb, hoja(r), n.slice(0, 31)));
    const file = `${name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w]+/g, '_').slice(0, 90)}_${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}.xlsx`;
    XLSX.writeFile(wb, file, { compression:true }); toast(`Se descargó ${file}`);
  } catch (e) { console.error(e); toast('No se pudo crear el Excel. Actualiza la página e inténtalo otra vez.'); }
}

/* ============================================================
   EVENTOS
   ============================================================ */
document.addEventListener('click', e => {
  const q = s => e.target.closest(s); let b;
  if ($('downMenu') && !$('downMenu').hidden && !q('.menu')) abrirMenu(false);
  if ((b = q('#file-nav [data-id]'))) return selectFile(b.dataset.id);
  if (q('#refresh-btn')) return refreshFiles();
  if (!S || !$('report') || q('dialog')) return;
  if ((b = q('[data-dl]'))) { abrirMenu(false); return descargar(b.dataset.dl); }
  if ((b = q('[data-tab]'))) { S.tab = b.dataset.tab; return tabs(); }
  if ((b = q('[data-lente]'))) { S.lente = b.dataset.lente; S.sort = null; S.page = 1; if (S.f.esp || S.f.grupo) { S.f.esp = ''; S.f.grupo = null; } return pintar(); }
  if ((b = q('#status [data-ind]'))) return irLista({ ind:b.dataset.ind });
  if ((b = q('[data-cov]'))) return irLista({ cov:+b.dataset.cov });
  if ((b = q('[data-esp]'))) return irLista({ esp:b.dataset.esp });
  if ((b = q('#porChips [data-v]'))) { S.por = b.dataset.v; S.todos = false; pintarPor(); const n = $('porChips').querySelector('[aria-pressed=true]'); return n && n.focus(); }
  if (q('#porMas')) { S.todos = !S.todos; return pintarPor(); }
  if ((b = q('[data-grupo]'))) { if (S.por === 'est') return elegirEst(b.dataset.grupo); return irLista({ grupo:{ k:S.por, v:b.dataset.grupo } }); }
  if ((b = q('#indChips [data-v]'))) { S.f.ind = b.dataset.v; S.page = 1; pintarLista(); const n = $('indChips').querySelector('[aria-pressed=true]'); return n && n.focus(); }
  if ((b = q('[data-quitar]'))) { const k = b.dataset.quitar, v = filtrosVacios(); if (k === 'todo') S.f = v; else S.f[k] = v[k]; $('q').value = S.f.q; $('fTipo').value = S.f.tipo; S.page = 1; return pintarLista(); }
  if ((b = q('[data-sort]'))) { const c = columnas().find(x => x.k === b.dataset.sort), s = S.sort; S.sort = s && s.k === c.k ? { k:c.k, dir:-s.dir } : { k:c.k, dir:c.num ? -1 : 1 }; S.page = 1; pintarLista(); const n = $('tabla').querySelector(`[data-sort="${c.k}"]`); return n && n.focus(); }
  if ((b = q('[data-pag]'))) { S.page += +b.dataset.pag; pintarLista(); return window.scrollTo(0, 0); }
  if ((b = q('[data-ficha]')) && !String(getSelection())) return abrirFicha(b.dataset.ficha);
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('downMenu') && !$('downMenu').hidden) { abrirMenu(false); $('bDown').focus(); } });
window.addEventListener('beforeprint', () => { if (S && $('report')) pintarLista(IMPRIMIR_MAX); });
window.addEventListener('afterprint', () => { if (S && $('report')) pintarLista(); });

let _tt; function toast(m){ const t = $('toast'); t.textContent = m; t.hidden = false; clearTimeout(_tt); _tt = setTimeout(() => t.hidden = true, 5000); }
const tip = $('tip');
document.addEventListener('mouseover', e => {
  const t = e.target.closest && e.target.closest('[data-tip]'); if (!t) { tip.hidden = true; return; }
  tip.textContent = t.dataset.tip; tip.hidden = false; const r = t.getBoundingClientRect();
  tip.style.left = Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, r.left + r.width / 2 - tip.offsetWidth / 2)) + 'px'; tip.style.top = (r.top - tip.offsetHeight - 8) + 'px';
});
window.addEventListener('scroll', () => { tip.hidden = true; }, true);

window.onload = initApp;
