# Penghuni Kelima — Animation Project

Repositori untuk membuat video animasi vertikal menggunakan aset karakter 2D, latar, audio, naskah berbasis timeline, dan renderer Node.js.

> **Status:** Phase 1, Phase 2, dan Phase 3 sudah digabungkan ke `main`. README ini membedakan fitur yang sudah tersedia dari pekerjaan lanjutan yang masih direncanakan.

## Ringkasan proyek

- Output video: vertikal **1080×1920**, target **30 FPS**.
- Renderer: jalur SD (`render.js`) dan HD (`render_hd.js`).
- Naskah: JSON dengan rentang waktu untuk ekspresi, pose, close-up, zoom, subtitle, dan gerakan.
- Lip-sync: cue Rhubarb Lip Sync jika file cue tersedia; analisis volume audio menjadi fallback.
- Otomasi: unit test, validasi naskah, audit aset, dan render smoke test melalui GitHub Actions.

## Yang sudah di-update

### Phase 1 — Animation Engine Foundation

- Menambahkan `lib/animation-engine.js` untuk validasi konfigurasi naskah, pemilihan cue, dan pemetaan bentuk mulut Rhubarb.
- Menambahkan konfigurasi pemetaan Rhubarb di `config/rhubarb-mouth-map.json`.
- Menambahkan `tools/validate-script.js` agar kesalahan struktur dan rentang waktu naskah terdeteksi sebelum render.
- Mengintegrasikan validasi dan pemetaan cue ke renderer SD dan HD.
- Menambahkan dukungan overlay pose HD opsional:
  - Setengah badan: `karakter/<nama>/hd/pose/<pose>.png` (1254×1254).
  - Full-body: `karakter/<nama>/hd/pose/<pose>-full.png` (1080×1920).
- Menambahkan unit test awal dan workflow GitHub Actions.

### Phase 2 — Render Verification

- Memperbaiki sintaks di `render_hd.js` yang sebelumnya mengandung literal newline yang keliru.
- Menambahkan `tools/render-smoke-test.js` untuk menjalankan renderer SD dan HD.
- Memeriksa hasil MP4 melalui FFprobe: file tidak kosong, stream video tersedia, resolusi 1080×1920, 30 FPS, dan durasi sesuai naskah (toleransi 0,75 detik).
- Menambahkan langkah CI untuk memasang FFmpeg, menjalankan test, validasi naskah, dan render smoke test.
- Mengunggah hasil render serta contact sheet sebagai artifact GitHub Actions untuk pemeriksaan.

### Phase 3 — Character Visual Quality Audit

- Menambahkan `lib/visual-audit.js` untuk memeriksa urutan, overlap, rentang waktu, dan nilai cue Rhubarb.
- Menambahkan `tools/audit-character-assets.js` untuk memeriksa keberadaan, keterbacaan, dimensi, dan transparansi aset.
- Memeriksa aset SD 378×672, layer HD 1254×1254, dan overlay pose HD opsional.
- Memeriksa file audio, latar, metadata posisi outfit full-body, serta file cue lip-sync jika tersedia.
- Membuat contact sheet layer HD di `hasil/visual-audit/<karakter>-hd-contact-sheet.png`.
- Menambahkan unit test audit dan integrasi audit ke workflow CI.

## Perbaikan dari audit (31 Desember 2026)

- **Validator lebih ketat.** Sekarang menjadi error: karakter, outfit, atau pose SD yang tidak ada; outfit tanpa entri `x`, `y`, `skala` di `posisi.json`; nama field yang tidak dikenal (misalnya `subtitel`); serta `ukuran` atau `lantai` yang bukan angka positif. `"karakter": 5` tidak lagi membuat validator crash.
- **Smoke test tanpa `durasi`.** Durasi hasil render dibandingkan dengan panjang audio + 0,7 detik, sehingga pengecekan tidak lagi terlewati.
- **Memori `render.js`.** Puncak pemakaian turun dari sekitar 2,4 GB menjadi sekitar 350 MB pada naskah contoh.
- **Kegagalan FFmpeg di `render.js`.** Render berhenti dengan pesan error dan exit code 1, tanpa crash `write EPIPE`.

Field naskah yang diterima: `karakter`, `latar`, `audio`, `durasi`, `outfit`, `ukuran`, `lantai`, `kaget`, `ketakutan`, `senyum`, `cemberut`, `loncat`, `zoom`, `closeup`, `subtitle`, `pose`. `ukuran` (skala karakter, default 0.62) dan `lantai` (posisi telapak kaki, default 1750) hanya dipakai `render_hd.js` saat `outfit` aktif.

### Temuan audit yang belum diperbaiki

- Pose tangan belum tampil di render HD karena aset `hd/pose/` belum ada.
- Pakaian karakter berbeda antara render SD dan HD.
- Smoke test belum memeriksa isi gambar dan belum menguji mode `outfit`.
- Close-up SD menampilkan garis horizontal tipis di bagian atas.
- Bentuk Rhubarb `C` dipetakan ke `i`, sehingga mulut `a` jarang muncul; aturan tahan 4 frame di HD juga melewati sebagian cue pendek.
- CI masih memakai Node 20 yang sudah habis masa dukungannya.
- Repo belum memiliki file `LICENSE`.

## Batasan yang diketahui

Automasi saat ini **belum membuktikan kualitas visual akhir**. Hasil test teknis tidak otomatis menjamin wajah konsisten, layer tepat sejajar, transisi ekspresi natural, gerakan halus, atau lip-sync terlihat akurat.

- Pemetaan Rhubarb saat ini menyederhanakan beberapa cue menjadi lima bentuk mulut: `tertutup`, `a`, `i`, `o`, dan `u`. Ini bukan sistem fonem penuh.
- Jika file `.mulut.json` tidak tersedia, renderer memakai analisis volume audio. Fallback ini bukan pengganti lip-sync fonetik.
- Overlay pose HD masih opsional. Jika aset overlay belum dibuat, renderer mempertahankan pose dasar dan memberi peringatan.
- Audit aset memeriksa struktur dan dimensi; contact sheet dan MP4 tetap perlu ditinjau manusia.
- Status merge Phase 3 sudah dikonfirmasi, tetapi keberhasilan workflow CI Phase 3 belum diverifikasi secara independen dalam dokumentasi ini.

## Persiapan dan penggunaan

### Kebutuhan

- Node.js 20 atau kompatibel.
- FFmpeg dan FFprobe tersedia di PATH.
- Dependensi Node.js dari `package-lock.json`.

### Instalasi

```bash
npm ci
```

Jika belum ada lockfile yang sesuai, gunakan `npm install` dan commit lockfile yang dihasilkan.

### Perintah utama

```bash
# Unit test
npm test

# Validasi naskah
npm run validate -- naskah/video-01.json

# Audit aset karakter dan cue
npm run audit:assets -- naskah/video-01.json

# Render SD dan HD sekaligus, lalu verifikasi metadata output
npm run smoke -- naskah/video-01.json

# Render satu jalur secara manual
node render.js naskah/video-01.json
node render_hd.js naskah/video-01.json
```

Hasil render disimpan di folder `hasil/`. Smoke test menghasilkan `hasil/video-01.mp4` dan `hasil/video-01-hd.mp4` untuk naskah contoh.

## Struktur direktori penting

```text
.
├── config/
│   └── rhubarb-mouth-map.json
├── karakter/
│   └── <nama-karakter>/
│       ├── hd/
│       │   └── ...
│       ├── mulut/
│       ├── pose/
│       └── ...
├── audio/
├── latar/
├── naskah/
├── lib/
│   ├── animation-engine.js
│   └── visual-audit.js
├── tools/
│   ├── validate-script.js
│   ├── render-smoke-test.js
│   └── audit-character-assets.js
├── test/
├── render.js
└── render_hd.js
```

## Format aset karakter

### SD

Aset dasar yang dipakai renderer SD:

- `netral.png`, `kedip.png`, `kaget.png`: masing-masing 378×672.
- `mulut/tertutup.png`, `mulut/a.png`, `mulut/i.png`, `mulut/o.png`, `mulut/u.png`: layer mulut transparan 378×672 dengan posisi yang konsisten.
- Pose yang dirujuk naskah: `pose/<nama-pose>.png`.
- Untuk close-up SD, renderer memerlukan gambar di `closeup/`: `tertutup`, `a`, `i`, `o`, `u`, `senyum`, `kedip`, dan `kaget` (252×672).

### HD

Layer HD utama berada di `karakter/<nama-karakter>/hd/` dan menggunakan kanvas 1254×1254:

- `kepala_botak.png`, `rambut.png`, `rambut_belakang.png`
- `mata_setengah.png`, `mata_tutup.png`
- `mulut_tertutup.png`, `mulut_a.png`, `mulut_i.png`, `mulut_o.png`, `mulut_u.png`
- `ekspresi_kaget.png`, `ekspresi_ketakutan.png`, `ekspresi_senyum.png`, `ekspresi_cemberut.png`

Untuk outfit full-body, sediakan `badan_<outfit>.png` berukuran 1080×1920 dan entri `x`, `y`, `skala` pada `posisi.json`. Overlay pose HD mengikuti ukuran kanvas yang dijelaskan pada Phase 1.

## Lip-sync Rhubarb

Buat WAV dari audio dan jalankan Rhubarb Lip Sync. Contoh:

```bash
rhubarb --recognizer phonetic -f json -o audio/video-01.mulut.json audio/video-01.wav
```

Nama file cue harus sesuai dengan nama file audio setelah ekstensi diganti menjadi `.mulut.json`. Contohnya, `audio/video-01.mp3` dipasangkan dengan `audio/video-01.mulut.json`.

## Roadmap — pekerjaan yang belum selesai

Urutan berikut adalah rencana lanjutan, **bukan fitur yang sudah selesai**.

### Phase 4 — Animation Quality & Lip-Sync Refinement

- Audit perilaku cue per frame pada renderer SD dan HD.
- Perbaiki pergantian bentuk mulut, penahanan cue, dan transisi ke ekspresi khusus.
- Uji sinkronisasi cue terhadap audio pada beberapa contoh, bukan hanya validitas JSON.
- Tambahkan diagnostik untuk cue kosong, jeda, atau perubahan bentuk mulut yang terlalu cepat.
- Tinjau hasil render secara visual dan catat masalah per karakter/adegan.

### Phase 5 — Character Consistency & Motion Polish

- Tinjau alignment kepala, rambut, badan, mulut, dan overlay pose.
- Perbaiki kontinuitas pose, gerakan kepala, kedipan, napas, dan reaksi.
- Standarkan anchor dan metadata posisi antarpose agar karakter tidak bergeser.
- Tambahkan pemeriksaan visual berbasis contoh render; jangan mengandalkan tes metadata saja.

### Phase 6 — Production Workflow & Documentation

- Standarkan template naskah dan proses membuat video baru.
- Dokumentasikan pipeline aset dari ilustrasi mentah hingga siap render.
- Buat checklist review sebelum video dinyatakan siap dipublikasikan.
- Evaluasi performa render, ukuran artifact, dan penanganan error.

## Kontribusi dan aturan kerja

- Kerjakan fitur baru di branch terpisah dan ajukan Pull Request ke `main`.
- Jangan menimpa perubahan yang sedang dikerjakan di branch lain.
- Jalankan `npm test`, validasi naskah, audit aset, dan smoke test sebelum mengajukan PR jika aset serta dependensi tersedia.
- Perubahan visual harus ditinjau melalui contact sheet dan MP4; hasil test otomatis saja tidak cukup.
