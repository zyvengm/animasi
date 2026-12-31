// Pakai: node render.js naskah/video-01.json
const { createCanvas, loadImage } = require('@napi-rs/canvas');
const { spawn, execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const file = process.argv[2];
if (!file) { console.error('Pakai: node render.js naskah/video-01.json'); process.exit(1); }
const cfg = JSON.parse(fs.readFileSync(file, 'utf8'));
const { validateConfig, mapRhubarbCue, selectCue } = require('./lib/animation-engine');
const validation = validateConfig(cfg);
if (!validation.valid) {
  console.error('Naskah tidak valid:');
  for (const e of validation.errors) console.error(' - ' + e.field + ': ' + e.message);
  process.exit(1);
}
for (const w of validation.warnings) console.warn('Peringatan ' + w.field + ': ' + w.message);

const W = 1080, H = 1920, FPS = 30;

// volume per frame, untuk gerak mulut
const pcm = execFileSync('ffmpeg', ['-v', 'error', '-i', cfg.audio, '-ac', '1', '-ar', '16000', '-f', 's16le', '-'], { maxBuffer: 1 << 28 });
const step = Math.floor(16000 / FPS);
const rms = [];
for (let i = 0; i < pcm.length / 2; i += step) {
  let sum = 0, n = 0;
  for (let j = i; j < i + step && j < pcm.length / 2; j++, n++) sum += (pcm.readInt16LE(j * 2) / 32768) ** 2;
  rms.push(Math.sqrt(sum / n));
}
const DUR = cfg.durasi || pcm.length / 2 / 16000 + 0.7;
const ease = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const inside = (list, t) => (list || []).find(([a, b]) => t >= a && t < b);

(async () => {
  const dir = path.join('karakter', cfg.karakter);
  const img = {};
  for (const k of ['netral', 'kedip', 'kaget']) img[k] = await loadImage(path.join(dir, k + '.png'));
  const bg = await loadImage(cfg.latar);

  // pose tangan: "pose": [mulai, selesai, nama] -> karakter/<nama>/pose/
  const poses = {};
  for (const [, , n] of cfg.pose || [])
    poses[n] = await loadImage(path.join(dir, 'pose', n + '.png'));

  // lapisan mulut transparan, ditempel di atas badan; offset = geser wajah tiap pose
  const mulut = {};
  for (const k of ['tertutup', 'a', 'i', 'o', 'u']) mulut[k] = await loadImage(path.join(dir, 'mulut', k + '.png'));
  const offsetFile = path.join(dir, 'pose', 'offset.json');
  const offset = fs.existsSync(offsetFile) ? JSON.parse(fs.readFileSync(offsetFile, 'utf8')) : {};

  // close-up: dipakai kalau naskah punya "closeup" dan karakternya punya folder closeup/
  const near = {};
  if (cfg.closeup) for (const k of ['tertutup', 'a', 'i', 'o', 'u', 'senyum', 'kedip', 'kaget'])
    near[k] = await loadImage(path.join(dir, 'closeup', k + '.png'));
  const blur = createCanvas(W, H), bctx = blur.getContext('2d');
  bctx.filter = 'blur(14px)'; bctx.drawImage(bg, -270, -480, W * 1.5, H * 1.5);

  // bentuk mulut dari Rhubarb (audio/xxx.mulut.json)
  const mouthFile = cfg.audio.replace(/\.\w+$/, '.mulut.json');
  const cues = fs.existsSync(mouthFile) ? JSON.parse(fs.readFileSync(mouthFile, 'utf8')).mouthCues : null;
  const mouthMapPath = path.join(__dirname, 'config', 'rhubarb-mouth-map.json');
const SHAPE = fs.existsSync(mouthMapPath) ? JSON.parse(fs.readFileSync(mouthMapPath, 'utf8')) : require('./lib/animation-engine').RHUBARB_MAP;
  const canvas = createCanvas(W, H), g = canvas.getContext('2d');
  fs.mkdirSync('hasil', { recursive: true });
  const out = path.join('hasil', path.basename(file, '.json') + '.mp4');
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', FPS, '-i', '-',
    '-i', cfg.audio, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '21', '-c:a', 'aac', '-af', 'apad', '-t', DUR, out],
    { stdio: ['pipe', 'inherit', 'inherit'] });
  // dipasang sebelum loop supaya kegagalan FFmpeg selalu ketahuan
  const selesai = new Promise((ok, gagal) => {
    ff.on('error', gagal);
    ff.on('close', code => code === 0 ? ok() : gagal(new Error('FFmpeg gagal, kode ' + code)));
    ff.stdin.on('error', () => {});
  });
  selesai.catch(e => { console.error(e.message); process.exit(1); });

  let open = false;
  for (let f = 0; f < FPS * DUR; f++) {
    const t = f / FPS, v = rms[f] || 0;
    open = v > 0.07 ? true : v < 0.04 ? false : open;
    const cue = selectCue(cues, t);
    const mouth = cues ? mapRhubarbCue(cue ? cue.value : 'X', SHAPE) : (open && Math.floor(f / 3) % 2 === 0 ? 'a' : 'tertutup');
    const blink = t % 3.4 > 3.27;
    let face = 'netral';
    if (inside(cfg.kaget, t)) face = 'kaget';
    else if (blink) face = 'kedip';

    const pose = inside(cfg.pose, t);
    // saat kaget pakai ekspresi kaget, bukan pose
    const usePose = pose && face !== 'kaget';
    const sprite = usePose ? poses[pose[2]] : img[face];
    const [dx, dy] = (usePose && offset[pose[2]]) || [0, 0];
    const pop = pose ? 1 + 0.025 * (1 - ease((t - pose[0]) / 0.25)) : 1; // hentakan kecil saat ganti pose

    let z = 1;
    for (const [a, b, s] of cfg.zoom || []) z += (s - 1) * (ease((t - a) / 0.5) - ease((t - b) / 0.6));
    const shock = inside(cfg.kaget, t);
    const jump = shock && t - shock[0] < 0.4 ? Math.sin((t - shock[0]) / 0.4 * Math.PI) * 45 : 0;
    const bounce = inside(cfg.loncat, t) ? Math.abs(Math.sin(t * 7)) * 18 : 0;

    if (inside(cfg.closeup, t)) {
      const [a] = inside(cfg.closeup, t);
      let k = inside(cfg.kaget, t) ? 'kaget' : mouth;
      if (k === 'tertutup') k = blink ? 'kedip' : (inside(cfg.senyum, t) ? 'senyum' : 'tertutup');
      const sc = (W / 252) * (1 + 0.04 * ease((t - a) / 3));
      g.drawImage(blur, 0, 0);
      g.drawImage(near[k], W / 2 - 126 * sc, 90 - jump + Math.sin(t * 2.6) * 4, 252 * sc, 672 * sc);
    } else {
    g.save();
    g.translate(W / 2, 700); g.scale(z, z); g.translate(-W / 2, -700);
    g.drawImage(bg, 0, 0, W, H);
    g.fillStyle = 'rgba(120,80,50,0.25)';
    g.beginPath(); g.ellipse(540, 1775, 200, 32, 0, 0, 7); g.fill();
    g.translate(540, 1775 - jump - bounce);
    g.rotate(Math.sin(t * 1.3) * 0.008);
    g.scale(2.15 * pop, 2.15 * pop * (1 + 0.006 * Math.sin(t * 2.6)));
    g.drawImage(sprite, -188, -652); // titik kaki karakter (gambar 378x672)
    if (face !== 'kaget') g.drawImage(mulut[mouth], -188 + dx, -652 + dy);
    g.restore();
    }

    const sub = (cfg.subtitle || []).find(([a, b]) => t >= a && t < b);
    if (sub) {
      g.font = 'bold 50px sans-serif'; g.textAlign = 'center';
      const w = g.measureText(sub[2]).width + 60;
      g.fillStyle = 'rgba(30,20,20,0.72)';
      g.beginPath(); g.roundRect(540 - w / 2, 1800, w, 86, 24); g.fill();
      g.fillStyle = '#fff'; g.fillText(sub[2], 540, 1861);
    }
    if (t < 0.6) { g.fillStyle = `rgba(255,244,230,${1 - ease(t / 0.6)})`; g.fillRect(0, 0, W, H); }

    const buf = Buffer.from(canvas.data()); // salinan; getImageData menumpuk memori sampai proses mati
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
  }
  ff.stdin.end();
  await selesai;
  console.log('Selesai: ' + out);
})().catch(e => { console.error(e.message); process.exit(1); });
