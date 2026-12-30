'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { validateConfig } = require('../lib/animation-engine');
const file = process.argv[2];
if (!file) {
  console.error('Pakai: npm run validate -- naskah/video-01.json');
  process.exit(2);
}
let cfg;
try { cfg = JSON.parse(fs.readFileSync(file, 'utf8')); }
catch (error) { console.error('JSON tidak dapat dibaca: ' + error.message); process.exit(1); }
const result = validateConfig(cfg, { root: process.cwd() });
for (const warning of result.warnings) console.warn('PERINGATAN ' + warning.field + ': ' + warning.message);
for (const error of result.errors) console.error('ERROR ' + error.field + ': ' + error.message);
if (!result.valid) process.exit(1);
console.log('Naskah valid: ' + file);
