'use strict';

const fs = require('node:fs');
const path = require('node:path');

const RANGE_FIELDS = ['kaget', 'ketakutan', 'senyum', 'cemberut', 'loncat', 'zoom', 'closeup', 'subtitle', 'pose'];
const EXPRESSIONS = new Set(['kaget', 'ketakutan', 'senyum', 'cemberut']);
const MOUTHS = new Set(['tertutup', 'a', 'i', 'o', 'u']);
const RHUBARB_MAP = Object.freeze({ A: 'tertutup', B: 'i', C: 'i', D: 'a', E: 'o', F: 'u', G: 'i', H: 'a', X: 'tertutup' });

function validateConfig(cfg, options = {}) {
  const errors = [], warnings = [];
  const add = (field, message) => errors.push({ field, message });
  if (!cfg || typeof cfg !== 'object' || Array.isArray(cfg)) return { valid: false, errors: [{ field: '$', message: 'Naskah harus berupa object JSON.' }], warnings };
  for (const key of ['karakter', 'latar', 'audio']) if (typeof cfg[key] !== 'string' || !cfg[key].trim()) add(key, 'Wajib berupa string non-kosong.');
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
  if (cfg.karakter && options.checkAssets !== false) {
    const root = options.root || process.cwd();
    for (const [field, value] of [['latar', cfg.latar], ['audio', cfg.audio]]) {
      if (typeof value === 'string' && !fs.existsSync(path.resolve(root, value))) add(field, 'File tidak ditemukan: ' + value);
    }
    if (cfg.pose && cfg.pose.length) {
      const poseDir = path.resolve(root, 'karakter', cfg.karakter, 'pose');
      for (const [, , name] of cfg.pose) if (typeof name === 'string' && !fs.existsSync(path.join(poseDir, name + '.png')))
        warnings.push({ field: 'pose', message: 'Aset pose SD tidak ditemukan: ' + name + '.png' });
    }
  }
  return { valid: errors.length === 0, errors, warnings };
}

function mapRhubarbCue(value, mapping = RHUBARB_MAP) {
  return Object.prototype.hasOwnProperty.call(mapping, value) && MOUTHS.has(mapping[value]) ? mapping[value] : 'tertutup';
}

function selectCue(cues, time) {
  if (!Array.isArray(cues)) return null;
  return cues.find(c => c && Number.isFinite(c.start) && Number.isFinite(c.end) && time >= c.start && time < c.end) || null;
}

module.exports = { validateConfig, mapRhubarbCue, selectCue, RHUBARB_MAP };
