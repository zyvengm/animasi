'use strict';

const RHUBARB_VALUES = new Set(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'X']);

function auditMouthCues(cues, duration) {
  const errors = [];
  const warnings = [];
  if (!Array.isArray(cues)) return { valid: false, errors: ['mouthCues harus berupa array.'], warnings };
  let previousStart = -Infinity;
  let previousEnd = -Infinity;
  cues.forEach((cue, index) => {
    if (!cue || typeof cue !== 'object' || !Number.isFinite(cue.start) || !Number.isFinite(cue.end)) {
      errors.push('Cue ' + index + ': start/end harus berupa angka.');
      return;
    }
    if (cue.start < 0 || cue.end <= cue.start) errors.push('Cue ' + index + ': rentang waktu tidak valid.');
    if (cue.start < previousStart) errors.push('Cue ' + index + ': urutan start tidak kronologis.');
    if (cue.start < previousEnd - 0.001) errors.push('Cue ' + index + ': bertumpang tindih dengan cue sebelumnya.');
    if (Number.isFinite(duration) && cue.end > duration + 0.05) errors.push('Cue ' + index + ': melewati durasi audio/naskah.');
    if (!RHUBARB_VALUES.has(cue.value)) warnings.push('Cue ' + index + ': bentuk Rhubarb tidak dikenal (' + String(cue.value) + '), renderer akan menutup mulut.');
    if (cue.start - previousEnd > 0.25 && index > 0) warnings.push('Ada jeda cue ' + (index - 1) + ' ke ' + index + ' sepanjang ' + (cue.start - previousEnd).toFixed(2) + ' detik.');
    previousStart = cue.start;
    previousEnd = Math.max(previousEnd, cue.end);
  });
  const fullBodyRequired = script.outfit ? [base + 'hd/badan_' + script.outfit + '.png', base + 'hd/posisi.json'] : [];\n  return { valid: errors.length === 0, errors, warnings };
}

function expectedCharacterAssets(character, script) {
  const base = 'karakter/' + character + '/';
  const sd = ['netral.png', 'kedip.png', 'kaget.png',
    'mulut/tertutup.png', 'mulut/a.png', 'mulut/i.png', 'mulut/o.png', 'mulut/u.png'];
  const poses = (script.pose || []).map(entry => 'pose/' + entry[2] + '.png');
  const hd = ['kepala_botak.png', 'rambut.png', 'rambut_belakang.png', 'mata_setengah.png', 'mata_tutup.png',
    'mulut_tertutup.png', 'mulut_a.png', 'mulut_i.png', 'mulut_o.png', 'mulut_u.png',
    'ekspresi_kaget.png', 'ekspresi_ketakutan.png', 'ekspresi_senyum.png', 'ekspresi_cemberut.png'];
  return {
    fullBodyRequired,\n    required: [...new Set([...sd, ...poses])].map(file => base + file),
    hdRequired: hd.map(file => base + 'hd/' + file),
    hdPoseOptional: (script.pose || []).map(entry => base + 'hd/pose/' + entry[2] + (script.outfit ? '-full' : '') + '.png')
  };
}

module.exports = { auditMouthCues, expectedCharacterAssets };
