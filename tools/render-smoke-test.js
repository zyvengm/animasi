'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync, execFileSync } = require('node:child_process');

const script = process.argv[2] || 'naskah/video-01.json';
const config = JSON.parse(fs.readFileSync(script, 'utf8'));
const stem = path.basename(script, path.extname(script));
// sama dengan renderer: tanpa "durasi", panjang video = panjang audio + 0,7 detik
const audioDuration = () => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', config.audio], { encoding: 'utf8' }));
const expectedDuration = config.durasi ? Number(config.durasi) : audioDuration() + 0.7;
if (!Number.isFinite(expectedDuration)) throw new Error('Durasi yang diharapkan tidak dapat ditentukan.');

function run(command, args, label) {
  const result = spawnSync(command, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 10 * 60 * 1000 });
  if (result.error) throw new Error(label + ': ' + result.error.message);
  if (result.status !== 0) {
    throw new Error(label + ' gagal (exit ' + result.status + ').\n' + (result.stderr || result.stdout || '').trim());
  }
  return result.stdout;
}

function verifyOutput(file, label) {
  if (!fs.existsSync(file) || fs.statSync(file).size === 0) {
    throw new Error(label + ': file output tidak ditemukan atau kosong: ' + file);
  }

  const raw = run('ffprobe', [
    '-v', 'error',
    '-show_entries', 'stream=codec_type,width,height,r_frame_rate:format=duration',
    '-of', 'json',
    file
  ], label + ' ffprobe');
  const info = JSON.parse(raw);
  const video = (info.streams || []).find(stream => stream.codec_type === 'video');
  if (!video) throw new Error(label + ': stream video tidak ditemukan.');
  if (video.width !== 1080 || video.height !== 1920) {
    throw new Error(label + ': resolusi harus 1080x1920, ditemukan ' + video.width + 'x' + video.height + '.');
  }

  const [numerator, denominator] = String(video.r_frame_rate || '').split('/').map(Number);
  const fps = denominator ? numerator / denominator : numerator;
  if (Math.abs(fps - 30) > 0.01) throw new Error(label + ': FPS harus 30, ditemukan ' + fps + '.');

  const duration = Number(info.format && info.format.duration);
  if (!Number.isFinite(duration) || Math.abs(duration - expectedDuration) > 0.75) {
    throw new Error(label + ': durasi output ' + duration + 's tidak cocok dengan naskah ' + expectedDuration + 's (toleransi 0,75s).');
  }
  console.log('LULUS ' + label + ': ' + video.width + 'x' + video.height + ', ' + fps + ' FPS, ' + duration.toFixed(2) + 's');
}

const jobs = [
  { label: 'Render SD', entry: 'render.js', output: path.join('hasil', stem + '.mp4') },
  { label: 'Render HD', entry: 'render_hd.js', output: path.join('hasil', stem + '-hd.mp4') }
];

fs.mkdirSync('hasil', { recursive: true });
for (const job of jobs) {
  console.log('Menjalankan ' + job.label + '...');
  run(process.execPath, [job.entry, script], job.label);
  verifyOutput(job.output, job.label);
}
console.log('Semua render smoke test lulus.');
