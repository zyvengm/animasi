'use strict';

const fs = require('node:fs');
const path = require('node:path');

const RANGE_FIELDS = ['kaget', 'ketakutan', 'senyum', 'cemberut', 'loncat', 'zoom', 'closeup', 'subtitle', 'pose'];
const EXPRESSIONS = new Set(['kaget', 'ketakutan', 'senyum', 'cemberut']);
const MOUTHS = new Set(['tertutup', 'a', 'i', 'o', 'u']);
const KNOWN_FIELDS = new Set(['karakter', 'latar', 'audio', 'durasi', 'outfit', 'ukuran', 'lantai', ...RANGE_FIELDS]);
const RHUBARB_MAP = Object.freeze({ A: 'tertutup', B: 'i', C: 'i', D: 'a', E: 'o', F: 'u', G: 'i', H: 'a', X: 'tertutup' });

function validateConfig(cfg, options = {}) {
  const errors = [], warnings = [];
  const add = (field, message) => errors.push({ field, message });
  if (!cfg || typeof cfg !== 'object' || Array.isArray(cfg)) return { valid: false, errors: [{ field: '$', message: 'Naskah harus berupa object JSON.' }], warnings };
  for (const key of ['karakter', 'latar', 'audio']) if (typeof cfg[key] !== 'string' || !cfg[key].trim()) add(key, 'Wajib berupa string non-kosong.');
  for (const key of Object.keys(cfg)) if (!KNOWN_FIELDS.has(key)) add(key, 'Field tidak dikenal (salah ketik?).');
  if (cfg.outfit !== undefined && (typeof cfg.outfit !== 'string' || !cfg.outfit.trim())) add('outfit', 'Harus berupa string non-kosong.');
  for (const key of ['ukuran', 'lantai']) if (cfg[key] !== undefined && (!Number.isFinite(cfg[key]) || cfg[key] <= 0)) add(key, 'Harus berupa angka lebih besar dari 0.');
  const duration = cfg.durasi;
  if (duration !== undefined && (!Number.isFinite(duration) || duration <= 0)) add('durasi', 'Harus berupa angka lebih besar dari 0.');

  for (const field of RANGE_FIELDS) {
    if (cfg[field] === undefined) continue;
    if (!Array.isArray(cfg[field])) { add(field, 'Harus berupa array.'); continue; }
    cfg[field].forEach((entry, i) => {
      const min = field === 'pose' || field === 'subtitle' ? 3 : field === 'zoom' ? 3 : 2;
      if (!Array.isArray(entry) || entry.length < min) { add(field + '[' + i + ']', 'Format rentang tidak lengkap.'); return; }
      const [start, end] = entry;
      if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end <= start) add(field + '[' + i + ']', 'Waktu mulai/akhir tidak valid.');
      if (duration && end > duration + 0.001) add(field + '[' + i + ']', 'Rentang berakhir setelah durasi naskah.');
      if (field === 'zoom' && (!Number.isFinite(entry[2]) || entry[2] < 0.1 || entry[2] > 3)) add(field + '[' + i + '][2]', 'Skala zoom harus di antara 0,1 dan 3.');
      if (field === 'pose' && (typeof entry[2] !== 'string' || !entry[2].trim())) add(field + '[' + i + '][2]', 'Nama pose wajib berupa string.');
      if (field === 'subtitle' && typeof entry[2] !== 'string') add(field + '[' + i + '][2]', 'Teks subtitle wajib berupa string.');
    });
  }
  const maxEnd = Math.max(0, ...RANGE_FIELDS.flatMap(k => Array.isArray(cfg[k]) ? cfg[k].map(x => Array.isArray(x) && Number.isFinite(x[1]) ? x[1] : 0) : []));
  if (Number.isFinite(duration) && maxEnd > duration + 0.001) add('durasi', 'Durasi lebih pendek daripada rentang adegan (' + maxEnd + ' detik).');
  if (options.checkAssets !== false) checkAssets(cfg, options.root || process.cwd(), add, warnings);
  return { valid: errors.length === 0, errors, warnings };
}

function checkAssets(cfg, root, add, warnings) {
  const exists = (...parts) => fs.existsSync(path.resolve(root, ...parts));
  for (const field of ['latar', 'audio']) {
    if (typeof cfg[field] === 'string' && cfg[field].trim() && !exists(cfg[field])) add(field, 'File tidak ditemukan: ' + cfg[field]);
  }
  if (typeof cfg.karakter !== 'string' || !cfg.karakter.trim()) return;
  const dir = path.join('karakter', cfg.karakter);
  if (!exists(dir)) { add('karakter', 'Folder karakter tidak ditemukan: ' + dir); return; }
  if (typeof cfg.outfit === 'string' && cfg.outfit.trim()) {
    const body = path.join(dir, 'hd', 'badan_' + cfg.outfit + '.png');
    if (!exists(body)) add('outfit', 'File tidak ditemukan: ' + body);
    const positionFile = path.join(dir, 'hd', 'posisi.json');
    let position;
    try { position = JSON.parse(fs.readFileSync(path.resolve(root, positionFile), 'utf8'))[cfg.outfit]; } catch { position = null; }
    if (!position || !['x', 'y', 'skala'].every(k => Number.isFinite(position[k]))) add('outfit', 'Posisi x, y, skala untuk "' + cfg.outfit + '" tidak ada di ' + positionFile);
  }
  if (!Array.isArray(cfg.pose)) return;
  cfg.pose.forEach((entry, i) => {
    const name = Array.isArray(entry) ? entry[2] : null;
    // render SD selalu memuat sprite pose, jadi pose yang hilang adalah error
    if (typeof name === 'string' && name.trim() && !exists(dir, 'pose', name + '.png'))
      add('pose[' + i + '][2]', 'Aset pose SD tidak ditemukan: ' + name + '.png');
  });
}

function mapRhubarbCue(value, mapping = RHUBARB_MAP) {
  return Object.prototype.hasOwnProperty.call(mapping, value) && MOUTHS.has(mapping[value]) ? mapping[value] : 'tertutup';
}

function selectCue(cues, time) {
  if (!Array.isArray(cues)) return null;
  return cues.find(c => c && Number.isFinite(c.start) && Number.isFinite(c.end) && time >= c.start && time < c.end) || null;
}

module.exports = { validateConfig, mapRhubarbCue, selectCue, RHUBARB_MAP };
