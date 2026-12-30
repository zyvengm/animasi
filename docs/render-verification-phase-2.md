# Phase 2 — Visual Consistency & Render Verification

## Tujuan

Memastikan kedua jalur renderer dapat dijalankan dari naskah yang sama dan menghasilkan MP4 vertikal dengan spesifikasi teknis yang konsisten.

## Perubahan

- Memperbaiki empat literal `\\n` yang tersisip sebagai teks di `render_hd.js`. Literal tersebut berada di antara statement JavaScript dan membuat file gagal diparse.
- Menambahkan `tools/render-smoke-test.js` untuk menjalankan renderer SD dan HD secara nyata.
- Setelah render, smoke test memakai FFprobe untuk memeriksa keberadaan video, resolusi 1080×1920, 30 FPS, serta durasi yang sesuai dengan `durasi` pada naskah (toleransi 0,75 detik).
- Menambahkan job CI yang memasang FFmpeg, menjalankan unit test, validasi naskah, dan kedua render smoke test.
- Mengunggah MP4 hasil smoke test sebagai artifact GitHub Actions agar hasilnya dapat diperiksa secara visual.

## Perintah lokal

```bash
npm ci
npm test
npm run validate -- naskah/video-01.json
npm run smoke -- naskah/video-01.json
```

## Batasan yang masih ada

- Smoke test membuktikan pipeline berjalan dan metadata output benar; ini bukan penilaian otomatis atas kualitas visual, sinkronisasi bibir, framing, atau kontinuitas gerakan.
- Overlay pose HD tetap opsional. Jika file overlay belum tersedia, renderer menggunakan pose dasar dan memberi peringatan. Phase ini tidak membuat aset gambar baru.
- Periksa artifact MP4 dari GitHub Actions secara manual sebelum menyatakan kualitas visual final.
