// Pakai: node render_hd.js naskah/video-01.json
// Render dari lapisan karakter/<nama>/hd/
// Tanpa "outfit" di naskah: setengah badan. Dengan "outfit": "kamar" atau "luar": full body.
const { createCanvas, loadImage } = require('@napi-rs/canvas');
const { spawn, execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const file = process.argv[2];
if (!file) { console.error('Pakai: node render_hd.js naskah/video-01.json'); process.exit(1); }
const cfg = JSON.parse(fs.readFileSync(file, 'utf8'));
const { validateConfig, mapRhubarbCue, selectCue } = require('./lib/animation-engine');
const validation = validateConfig(cfg);
if (!validation.valid) {
  console.error('Naskah tidak valid:');
  for (const e of validation.errors) console.error(' - ' + e.field + ': ' + e.message);
  process.exit(1);
}
for (const w of validation.warnings) console.warn('Peringatan ' + w.field + ': ' + w.message);

const W = 1080, H = 1920, FPS = 30, S = 1254;
const SKALA = 1.12, BAWAH = 1045; // BAWAH = baris gambar 1254 yang jatuh di tepi bawah video (bingkai kepala-bahu)
const EKSPRESI = ['kaget', 'ketakutan', 'senyum', 'cemberut'];
const mouthMapPath = path.join(__dirname, 'config', 'rhubarb-mouth-map.json');
const SHAPE = fs.existsSync(mouthMapPath) ? JSON.parse(fs.readFileSync(mouthMapPath, 'utf8')) : require('./lib/animation-engine').RHUBARB_MAP;

const ease = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const inside = (list, t) => (list || []).find(([a, b]) => t >= a && t < b);

// volume per frame, dipakai kalau tidak ada file .mulut.json
const pcm = execFileSync('ffmpeg', ['-v', 'error', '-i', cfg.audio, '-ac', '1', '-ar', '16000', '-f', 's16le', '-'], { maxBuffer: 1 << 28 });
const step = Math.floor(16000 / FPS);
const rms = [];
for (let i = 0; i < pcm.length / 2; i += step) {
  let sum = 0, n = 0;
  for (let j = i; j < i + step && j < pcm.length / 2; j++, n++) sum += (pcm.readInt16LE(j * 2) / 32768) ** 2;
  rms.push(Math.sqrt(sum / n));
}
const DUR = cfg.durasi || pcm.length / 2 / 16000 + 0.7;

// garis rahang untuk memisahkan kepala dari badan (khusus Vanessa)
const RAHANG = [[467, 721], [500, 762], [539, 797], [583, 829], [627, 851], [671, 829], [711, 801], [750, 764], [785, 727]];
function rahang(x) {
  for (let i = 1; i < RAHANG.length; i++) {
    const [x0, y0] = RAHANG[i - 1], [x1, y1] = RAHANG[i];
    if (x <= x1) return y0 + (y1 - y0) * (x - x0) / (x1 - x0);
  }
  return RAHANG[RAHANG.length - 1][1];
}

function pisahKepala(img) {
  const make = () => { const c = createCanvas(S, S); c.getContext('2d').drawImage(img, 0, 0); return c; };
  const kepala = make(), badan = make();
  const hg = kepala.getContext('2d'), bg = badan.getContext('2d');
  const src = hg.getImageData(0, 0, S, S);
  const h = hg.getImageData(0, 0, S, S), b = bg.getImageData(0, 0, S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const isHead = (x > 467 && x < 785) ? y <= rahang(x) + 10 : y < 800;
    (isHead ? b : h).data[(y * S + x) * 4 + 3] = 0;
  }
  // isi leher yang tertutup dagu supaya tidak bolong saat kepala miring
  for (let x = 531; x < 713; x++) {
    const j = Math.floor(rahang(x)), s = ((j + 24) * S + x) * 4;
    const p = src.data.slice(s, s + 4);
    if (p[3] > 200 && (p[0] + p[1] + p[2]) / 3 > 140)
      for (let y = j - 28; y < j + 24; y++) b.data.set(p, (y * S + x) * 4);
  }
  // buang sisa garis rahang di badan, di kiri dan kanan leher
  for (let x = 468; x < 785; x++) {
    if (x >= 528 && x <= 718) continue;
    for (let y = 600; y < rahang(x) + 30; y++) b.data[(y * S + x) * 4 + 3] = 0;
  }
  hg.putImageData(h, 0, 0); bg.putImageData(b, 0, 0);
  return { kepala, badan };
}

// hilangkan pinggiran kehijauan sisa latar hijau pada rambut
function bersihkanHijau(img) {
  const c = createCanvas(S, S), cg = c.getContext('2d');
  cg.drawImage(img, 0, 0);
  const d = cg.getImageData(0, 0, S, S);
  for (let i = 0; i < d.data.length; i += 4)
    d.data[i + 1] = Math.min(d.data[i + 1], Math.round((d.data[i] + d.data[i + 2]) / 2));
  cg.putImageData(d, 0, 0);
  return c;
}

function putar(g, img, deg, px, py) {
  g.save();
  g.translate(px, py); g.rotate(deg * Math.PI / 180); g.translate(-px, -py);
  g.drawImage(img, 0, 0);
  g.restore();
}

function baris(g, teks, maks) {
  const out = [''];
  for (const kata of teks.split(' ')) {
    const coba = (out[out.length - 1] + ' ' + kata).trim();
    if (g.measureText(coba).width > maks && out[out.length - 1]) out.push(kata);
    else out[out.length - 1] = coba;
  }
  return out;
}

(async () => {
  const dir = path.join('karakter', cfg.karakter, 'hd');
  const img = {};
  const nama = ['kepala_botak', 'rambut', 'rambut_belakang', 'mata_setengah', 'mata_tutup',
    ...['tertutup', 'a', 'i', 'o', 'u'].map(k => 'mulut_' + k), ...EKSPRESI.map(k => 'ekspresi_' + k)];
  for (const n of nama) img[n] = await loadImage(path.join(dir, n + '.png'));
  // Overlay pose HD opsional. File harus transparan dan memakai kanvas registrasi yang didokumentasikan.
  const hdPose = {};
  for (const [, , poseName] of cfg.pose || []) {
    const halfPath = path.join(dir, 'pose', poseName + '.png');
    const fullPath = path.join(dir, 'pose', poseName + '-full.png');
    if (fs.existsSync(halfPath)) hdPose[poseName] = await loadImage(halfPath);
    if (fs.existsSync(fullPath)) hdPose[poseName + '-full'] = await loadImage(fullPath);
  }
  for (const [, , poseName] of cfg.pose || []) {
    if (cfg.outfit ? !hdPose[poseName + '-full'] : !hdPose[poseName])
      console.warn('Pose HD "' + poseName + '" dilewati: overlay ' + (cfg.outfit ? poseName + '-full.png' : poseName + '.png') + ' belum tersedia di ' + path.join(dir, 'pose'));
  }
  for (const n of ['rambut', 'rambut_belakang']) img[n] = bersihkanHijau(img[n]);
  let badanFull = null, pos = null;
  if (cfg.outfit) {
    const asli = await loadImage(path.join(dir, 'badan_' + cfg.outfit + '.png'));
    pos = JSON.parse(fs.readFileSync(path.join(dir, 'posisi.json'), 'utf8'))[cfg.outfit];
    // telapak di gambar terlalu panjang sehingga terlihat jinjit: bagian bawah mata kaki dipendekkan
    const MATA_KAKI = 1730, TELAPAK = 1878, turunkan = Math.round((TELAPAK - MATA_KAKI) * 0.32);
    badanFull = createCanvas(W, H);
    const bf = badanFull.getContext('2d');
    bf.drawImage(asli, 0, 0, W, MATA_KAKI, 0, turunkan, W, MATA_KAKI);
    bf.drawImage(asli, 0, MATA_KAKI, W, TELAPAK - MATA_KAKI, 0, MATA_KAKI + turunkan, W, TELAPAK - MATA_KAKI - turunkan);
    pos.y += turunkan; // kepala ikut turun
    // haluskan garis-garis di isian leher
    bf.save(); bf.beginPath(); bf.rect(511, 318 + turunkan, 60, 34); bf.clip();
    bf.filter = 'blur(5px)'; bf.drawImage(badanFull, 0, 0); bf.restore();
  }
  const bgImg = await loadImage(cfg.latar);
  const latar = createCanvas(W, H), lg = latar.getContext('2d');
  const cover = Math.max(W / bgImg.width, H / bgImg.height) * 1.04;
  lg.filter = cfg.outfit ? 'blur(2px)' : 'blur(5px)';
  lg.drawImage(bgImg, (W - bgImg.width * cover) / 2, (H - bgImg.height * cover) / 2, bgImg.width * cover, bgImg.height * cover);

  const { kepala, badan } = pisahKepala(img.kepala_botak);
  // potong tepi rambut depan yang menindih rahang, supaya tidak muncul garis hitam ganda
  {
    const rg = img.rambut.getContext('2d');
    rg.globalCompositeOperation = 'destination-out';
    rg.drawImage(kepala, 440, 700, 375, 170, 440, 700, 375, 170);
    rg.globalCompositeOperation = 'source-over';
  }
  const mouthFile = cfg.audio.replace(/\.\w+$/, '.mulut.json');
  const cues = fs.existsSync(mouthFile) ? JSON.parse(fs.readFileSync(mouthFile, 'utf8')).mouthCues : null;


  const kanvas = createCanvas(W, H), g = kanvas.getContext('2d');
  const wajah = createCanvas(S, S), wg = wajah.getContext('2d');
  fs.mkdirSync('hasil', { recursive: true });
  const out = path.join('hasil', path.basename(file, '.json') + '-hd.mp4');
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-',
    '-i', cfg.audio, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '21', '-c:a', 'aac', '-af', 'apad', '-t', String(DUR), out],
    { stdio: ['pipe', 'inherit', 'inherit'] });
  // dipasang sebelum loop supaya kegagalan FFmpeg selalu ketahuan
  const selesai = new Promise((ok, gagal) => {
    ff.on('error', gagal);
    ff.on('close', code => code === 0 ? ok() : gagal(new Error('FFmpeg gagal, kode ' + code)));
    ff.stdin.on('error', () => {});
  });
  selesai.catch(e => { console.error(e.message); process.exit(1); });

  // full body: badan 1080x1920, kepala HD ditempel memakai posisi.json
  // "ukuran" dan "lantai" bisa diatur per naskah sesuai perspektif latar
  const F = cfg.ukuran || 0.62, KAKI = 1874, LANTAI = cfg.lantai || 1750; // skala karakter, baris telapak kaki, posisinya di video
  function gambarPenuh(t, { miring, ayun, napas, jx, jy }) {
    // titik wajah di video, dipakai sebagai pusat zoom dan close-up
    const fx = W / 2 + (pos.x + 627 * pos.skala - W / 2) * F;
    const fy = LANTAI + (pos.y + 600 * pos.skala - KAKI) * F;
    let z = 1;
    for (const [a, b, s] of cfg.zoom || []) z += (s - 1) * (ease((t - a) / 0.5) - ease((t - b) / 0.6));
    z = Math.min(z, 1.3);

    g.drawImage(latar, 0, 0); // dasar, supaya tidak ada sisa frame di tepi saat zoom
    g.save();
    if (inside(cfg.closeup, t)) { g.translate(W / 2, 1050); g.scale(2.7 / F, 2.7 / F); g.translate(-fx, -fy); }
    else { g.translate(fx, fy); g.scale(z, z); g.translate(-fx, -fy); }
    g.drawImage(latar, 0, 0);

    g.fillStyle = 'rgba(40,25,15,0.22)'; // bayangan di lantai
    g.beginPath(); g.ellipse(W / 2, LANTAI - 5, 230 * F, 29 * F, 0, 0, Math.PI * 2); g.fill();

    g.translate(W / 2, LANTAI); g.scale(F, F); g.translate(-W / 2, -KAKI);
    g.translate(0, jy); // loncat dan kaget menggerakkan seluruh badan
    const turun = napas * 0.5;
    const kepalaKe = () => { g.translate(pos.x + jx, pos.y + turun); g.scale(pos.skala, pos.skala); };

    g.save(); // rambut belakang ada di belakang badan
    kepalaKe();
    g.translate(627, 810); g.rotate(miring * Math.PI / 180); g.translate(-627, -810);
    putar(g, img.rambut_belakang, (ayun - miring) * 0.4, 627, 250);
    g.restore();

    g.drawImage(badanFull, 0, 0);\n    const poseNow = inside(cfg.pose, t);\n    if (poseNow && hdPose[poseNow[2] + '-full']) g.drawImage(hdPose[poseNow[2] + '-full'], 0, 0);

    g.save();
    kepalaKe();
    putar(g, wajah, miring, 627, 810);
    g.restore();
    g.restore();
  }

  let open = false, tahanMulut = 'tertutup', umurMulut = 0;
  for (let f = 0; f < FPS * DUR; f++) {
    const t = f / FPS, v = rms[f] || 0;
    open = v > 0.07 ? true : v < 0.04 ? false : open;
    const cue = selectCue(cues, t);
    const target = cues ? mapRhubarbCue(cue ? cue.value : 'X', SHAPE) : (open && Math.floor(f / 3) % 2 === 0 ? 'a' : 'tertutup');
    // tahan tiap bentuk minimal 4 frame supaya mulut tidak berkedut
    umurMulut++;
    if (target !== tahanMulut && umurMulut >= 4) { tahanMulut = target; umurMulut = 0; }
    const mulut = tahanMulut;

    let eks = null, mulaiEks = 0;
    for (const k of ['ketakutan', 'kaget', 'cemberut', 'senyum']) {
      const r = inside(cfg[k], t);
      if (r) { eks = k; mulaiEks = r[0]; break; }
    }

    let miring = 1.8 * Math.sin(t * 1.7) + 0.6 * Math.sin(t * 3.9);
    let ayun = 1.3 * Math.sin((t - 0.18) * 1.7) + 0.5 * Math.sin((t - 0.12) * 3.9);
    const napas = Math.sin(t * 2.4) * 4;
    let jx = 0, jy = 0;
    const p = t - mulaiEks;
    if (eks === 'kaget') { jy = -28 * Math.sin(Math.min(p / 0.3, 1) * Math.PI); miring *= 0.3; }
    if (eks === 'ketakutan') { jx = 4 * Math.sin(t * 60); miring *= 0.2; ayun += 0.4 * Math.sin(t * 45); }
    if (eks === 'cemberut') miring = -2.5 * Math.min(p / 0.3, 1);
    if (inside(cfg.loncat, t)) jy -= Math.abs(Math.sin(t * 7)) * 18;

    // susun kepala: wajah, lalu rambut depan
    wg.clearRect(0, 0, S, S);
    wg.drawImage(kepala, 0, 0);
    if (eks) {
      // senyum (dan kaget setelah reaksi awal) hanya memakai bagian mata, mulutnya selalu dari lip sync,
      // supaya ukuran mulut tidak melompat antara senyum lebar dan bentuk bicara
      const bicara = eks === 'senyum' || (eks === 'kaget' && p > 0.5);
      if (bicara) {
        wg.save(); wg.beginPath(); wg.rect(0, 0, S, 688); wg.clip();
        wg.drawImage(img['ekspresi_' + eks], 0, 0);
        wg.restore();
        wg.drawImage(img['mulut_' + mulut], 0, 0);
      } else wg.drawImage(img['ekspresi_' + eks], 0, 0);
    } else {
      wg.drawImage(img['mulut_' + mulut], 0, 0);
      const k = f % 102; // kedip tiap 3,4 detik
      if (k === 96 || k === 99) wg.drawImage(img.mata_setengah, 0, 0);
      if (k === 97 || k === 98) wg.drawImage(img.mata_tutup, 0, 0);
    }
    putar(wg, img.rambut, (ayun - miring) * 0.6, 627, 250);

    if (cfg.outfit) {
      gambarPenuh(t, { miring, ayun, napas, jx, jy });
    } else {
      // zoom dari naskah; "closeup" diperlakukan sebagai zoom 1.12x ke wajah
      let z = 1;
      for (const [a, b, s] of cfg.zoom || []) z += (s - 1) * (ease((t - a) / 0.5) - ease((t - b) / 0.6));
      z = Math.min(z, 1.15); // lebih dari ini rambut terpotong di pinggir layar
      if (inside(cfg.closeup, t)) z = Math.max(z, 1.12);

      g.save();
      g.translate(W / 2, 1350); g.scale(z, z); g.translate(-W / 2, -1350);
      g.drawImage(latar, 0, 0);
      g.translate(W / 2 - 627 * SKALA, H - BAWAH * SKALA);
      g.scale(SKALA, SKALA);

      g.save(); // rambut belakang ikut kepala
      g.translate(jx, jy + napas * 0.6);
      g.translate(627, 810); g.rotate(miring * Math.PI / 180); g.translate(-627, -810);
      putar(g, img.rambut_belakang, (ayun - miring) * 0.4, 627, 250);
      g.restore();

      g.drawImage(badan, 0, Math.max(0, napas * 0.4));\n      const poseNow = inside(cfg.pose, t);\n      if (poseNow && hdPose[poseNow[2]]) g.drawImage(hdPose[poseNow[2]], 0, 0);

      g.translate(jx, jy + napas * 0.6);
      putar(g, wajah, miring, 627, 810);
      g.restore();
    }

    const sub = inside(cfg.subtitle, t);
    if (sub) {
      g.font = 'bold 52px sans-serif'; g.textAlign = 'center';
      const teks = baris(g, sub[2], 860);
      const lebar = Math.max(...teks.map(s => g.measureText(s).width)) + 60;
      const tinggi = teks.length * 66 + 28;
      const y = (cfg.outfit ? (inside(cfg.closeup, t) ? 430 : 1360) : 620) - tinggi / 2; // tidak menutupi wajah dan tombol TikTok/Reels
      g.fillStyle = 'rgba(30,20,20,0.72)';
      g.beginPath(); g.roundRect(540 - lebar / 2, y, lebar, tinggi, 24); g.fill();
      g.fillStyle = '#fff';
      teks.forEach((s, i) => g.fillText(s, 540, y + 64 + i * 66));
    }
    if (t < 0.6) { g.fillStyle = `rgba(255,244,230,${1 - ease(t / 0.6)})`; g.fillRect(0, 0, W, H); }

    const buf = Buffer.from(kanvas.data()); // salinan; getImageData menumpuk memori sampai proses mati
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
  }
  ff.stdin.end();
  await selesai;
  console.log('Selesai: ' + out);
})().catch(e => { console.error(e.message); process.exit(1); });
