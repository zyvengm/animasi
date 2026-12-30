# Phase 0 — Audit awal Animation Engine

Tanggal audit: 2026-12-30  
Repository: `zyvengm/animasi`  
Baseline: `main` @ `d16fa895a40ebc725a4750819828d9b0b862943f`  
Audit branch: `feat/penghuni-kelima-engine-audit`

## Ringkasan

Repository saat ini sudah memiliki pipeline render berbasis Node.js, FFmpeg, aset karakter Vanessa, aset close-up, pose non-HD, lapisan karakter HD, subtitle, ekspresi, dan cue lip-sync Rhubarb. Ini merupakan fondasi yang bisa dikembangkan; belum tepat untuk mengganti engine dari nol.

## Temuan prioritas

### P0 — Pose belum didukung renderer HD

- `karakter/vanessa/pose/` memiliki `dadah.png`, `nunjuk.png`, `dada.png`, dan `mikir.png`.
- `naskah/video-01.json` sudah mendefinisikan lima rentang `pose`.
- `render_hd.js` secara eksplisit mengeluarkan warning bahwa pose dilewati.
- Akibatnya, saat render HD, pose yang diminta naskah tidak tampil. Renderer SD `render.js` sudah memuat pose, tetapi ini bukan solusi untuk pipeline HD.

**Arah perbaikan:** definisikan kontrak pose HD yang konsisten (lapisan tangan/arm overlay atau sprite pose full-body), lalu implementasikan pemilihan pose, offset, dan fallback. Jangan sekadar memuat sprite SD 378x672 ke komposisi HD tanpa memeriksa skala dan titik registrasi.

### P1 — Kontrak close-up berbeda antara renderer SD dan HD

- `render.js` memakai aset `karakter/<nama>/closeup/*.png` ketika rentang `closeup` aktif.
- `render_hd.js` tidak memuat folder close-up. Ia hanya memperbesar komposisi HD.
- Dengan demikian, perubahan aset close-up (termasuk mulut/ekspresi khusus) tidak otomatis memengaruhi render HD.

**Arah perbaikan:** tentukan satu kontrak close-up HD: crop/zoom dari layer HD, atau aset close-up HD terpisah. Pertahankan posisi wajah, skala, dan framing agar tidak terjadi loncatan visual.

### P1 — Validasi konfigurasi dan aset belum memadai

Kedua renderer membaca JSON dan memuat file secara langsung. Belum ada validasi terpusat untuk:
- file audio dan background;
- nama karakter dan aset wajib;
- rentang waktu yang valid dan tidak terbalik;
- nama pose/ekspresi yang didukung;
- cue Rhubarb yang hilang, malformed, atau berada di luar durasi audio;
- konflik atau overlap antar rentang jika overlap tidak diizinkan.

**Arah perbaikan:** buat validator konfigurasi sebelum FFmpeg dijalankan, dengan pesan error yang menyebut path dan field bermasalah.

### P1 — Durasi episode tidak konsisten dengan rentang adegan

Pada `naskah/video-01.json`, `durasi` adalah 26.8 detik, sementara rentang close-up terakhir berakhir pada 27.0 detik. Bagian akhir close-up terpotong 0.2 detik. Perlu diputuskan apakah durasi mengikuti audio atau naskah; jangan membiarkan dua sumber durasi bertentangan.

### P2 — Lip-sync masih disederhanakan

Kedua renderer memetakan delapan bentuk Rhubarb (A–H, X) menjadi lima bentuk mulut (tertutup/a/i/o/u). Pemetaan ini menghilangkan beberapa perbedaan fonetik dan belum menyediakan konfigurasi mapping per karakter.

**Arah perbaikan:** pisahkan mapping Rhubarb dari engine, dokumentasikan bentuk mulut yang diperlukan, dan tambahkan smoothing/hold yang dapat dikonfigurasi. Jangan mengklaim akurasi fonem penuh jika aset hanya menyediakan lima bentuk.

### P2 — Pengujian otomatis belum terlihat

Repository saat audit berisi 59 path dan belum terlihat folder test atau workflow CI. Tidak ada bukti test otomatis untuk validasi naskah, pemetaan cue, komposisi layer, atau keberhasilan render.

**Arah perbaikan:** mulai dengan unit test validator dan fungsi timeline; tambahkan smoke test render pendek dengan fixture kecil dan pemeriksaan exit code/output.

## Fakta struktur yang ditemukan

- `render.js`: renderer SD 1080x1920, 30 FPS.
- `render_hd.js`: renderer layer HD 1254x1254 dengan opsi full-body melalui `outfit`.
- Aset Vanessa tersedia untuk netral, kedip, kaget, lima bentuk mulut, pose, close-up, dan layer HD.
- Naskah contoh: `naskah/video-01.json`.
- Audio contoh dan cue Rhubarb tersedia: `audio/video-01.mp3`, `audio/video-01.mulut.json`.
- Dependency utama: `@napi-rs/canvas`; runtime juga membutuhkan FFmpeg yang tersedia di sistem.

## Urutan implementasi yang disarankan

1. Tambahkan validator naskah dan aset; belum mengubah perilaku render.
2. Tambahkan test untuk validator, timeline, dan mapping lip-sync.
3. Implementasikan pose HD dengan kontrak aset yang jelas.
4. Satukan perilaku close-up SD/HD atau dokumentasikan perbedaannya secara eksplisit.
5. Perbaiki penentuan durasi, error handling, dan smoke test FFmpeg.
6. Setelah engine stabil, buat template produksi khusus serial Penghuni Kelima.

## Batasan audit

Ini adalah audit statis berdasarkan isi file dan struktur GitHub pada baseline di atas. Script belum dijalankan terhadap FFmpeg dan aset binary belum diuji secara visual. Karena itu, laporan ini tidak menyatakan bahwa output video sudah lolos render atau quality control.
