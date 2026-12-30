'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { createCanvas, loadImage } = require('@napi-rs/canvas');
const { expectedCharacterAssets, auditMouthCues } = require('../lib/visual-audit');

const scriptPath = process.argv[2] || 'naskah/video-01.json';
const config = JSON.parse(fs.readFileSync(scriptPath, 'utf8'));
const root = process.cwd();
const assets = expectedCharacterAssets(config.karakter, config);
const errors = [], warnings = [], loaded = [];
const exists = file => fs.existsSync(path.resolve(root, file));

async function inspect(file, required, expectedSize) {
  if (!exists(file)) {
    (required ? errors : warnings).push((required ? 'MISSING ' : 'OPTIONAL ') + file);
    return;
  }
  try {
    const img = await loadImage(path.resolve(root, file));
    if (expectedSize && (img.width !== expectedSize[0] || img.height !== expectedSize[1])) {
      errors.push('DIMENSION ' + file + ': expected ' + expectedSize.join('x') + ', got ' + img.width + 'x' + img.height);
      return;
    }
    const canvas = createCanvas(img.width, img.height);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const pixels = ctx.getImageData(0, 0, img.width, img.height).data;
    let transparent = false;
    for (let i = 3; i < pixels.length; i += 4) if (pixels[i] < 255) { transparent = true; break; }
    if (!transparent) warnings.push('OPAQUE ' + file + ': tidak ditemukan piksel transparan');
    loaded.push({ file, image: img, width: img.width, height: img.height });
  } catch (error) {
    errors.push('INVALID ' + file + ': ' + error.message);
  }
}

(async () => {
  for (const file of [config.latar, config.audio]) {
    if (!exists(file)) errors.push('MISSING ' + file);
  }
  for (const file of assets.required) await inspect(file, true, [378, 672]);
  for (const file of assets.hdRequired) await inspect(file, true, [1254, 1254]);
  for (const file of assets.fullBodyRequired.filter(file => file.endsWith('.png'))) await inspect(file, true, [1080, 1920]);
  const positionFile = assets.fullBodyRequired.find(file => file.endsWith('posisi.json'));
  if (positionFile && exists(positionFile)) {
    try {
      const positions = JSON.parse(fs.readFileSync(positionFile, 'utf8'));
      const position = positions[config.outfit];
      if (!position || !['x', 'y', 'skala'].every(key => Number.isFinite(position[key]))) errors.push('POSITION ' + config.outfit + ' tidak memiliki x, y, skala numerik di ' + positionFile);
    } catch (error) { errors.push('POSITION ' + positionFile + ': ' + error.message); }
  }
  for (const file of assets.hdPoseOptional) await inspect(file, false, config.outfit ? [1080, 1920] : [1254, 1254]);

  const cuePath = config.audio.slice(0, config.audio.lastIndexOf('.')) + '.mulut.json';
  if (exists(cuePath)) {
    try {
      const cues = JSON.parse(fs.readFileSync(cuePath, 'utf8')).mouthCues;
      const result = auditMouthCues(cues, config.durasi);
      result.errors.forEach(message => errors.push('CUES ' + message));
      result.warnings.forEach(message => warnings.push('CUES ' + message));
    } catch (error) { errors.push('CUES ' + error.message); }
  } else warnings.push('CUE FILE tidak ditemukan: ' + cuePath + ' (renderer memakai analisis volume audio).');

  // Contact sheet is a review aid, not an automated aesthetic score.
  const hdLayers = loaded.filter(item => item.file.includes('/hd/') && !item.file.includes('/hd/pose/'));
  if (hdLayers.length) {
    const cellW = 300, cellH = 340, columns = 4;
    const rows = Math.ceil(hdLayers.length / columns);
    const sheet = createCanvas(columns * cellW, rows * cellH);
    const ctx = sheet.getContext('2d');
    ctx.fillStyle = '#202020'; ctx.fillRect(0, 0, sheet.width, sheet.height);
    ctx.font = '14px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff';
    hdLayers.forEach((item, index) => {
      const x = (index % columns) * cellW, y = Math.floor(index / columns) * cellH;
      const scale = Math.min((cellW - 24) / item.width, (cellH - 52) / item.height);
      const w = item.width * scale, h = item.height * scale;
      ctx.drawImage(item.image, x + (cellW - w) / 2, y + 8 + (cellH - 48 - h) / 2, w, h);
      ctx.fillText(path.basename(item.file), x + cellW / 2, y + cellH - 18, cellW - 12);
    });
    const outDir = path.join(root, 'hasil', 'visual-audit');
    fs.mkdirSync(outDir, { recursive: true });
    const out = path.join(outDir, config.karakter + '-hd-contact-sheet.png');
    fs.writeFileSync(out, sheet.toBuffer('image/png'));
    console.log('CONTACT SHEET ' + path.relative(root, out));
  }

  warnings.forEach(message => console.warn('WARN ' + message));
  errors.forEach(message => console.error('ERROR ' + message));
  console.log('Asset audit: ' + (assets.required.length + assets.hdRequired.length) + ' required paths; ' + loaded.length + ' valid images.');
  if (errors.length) process.exit(1);
  console.log('Asset audit passed. Contact sheet requires human visual review.');
})().catch(error => { console.error(error); process.exit(1); });
