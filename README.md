# animasi

Video animasi vertikal (1080x1920) dari gambar karakter, latar, dan audio.

## Render
Butuh Node.js dan FFmpeg.

    npm install
    node render.js naskah/video-01.json

Hasil ada di `hasil/`.

## Video baru
1. Taruh audio di `audio/video-02.mp3`.
2. Salin `naskah/video-01.json` jadi `video-02.json`, ubah audio, subtitle, dan waktunya. Hapus `durasi` supaya ikut panjang audio.

## Isi naskah (waktu dalam detik)
- `subtitle`: [mulai, selesai, teks]
- `kaget`: [mulai, selesai]
- `loncat`: [mulai, selesai]
- `zoom`: [mulai, selesai, skala]

## Karakter baru
Buat `karakter/<nama>/` berisi `netral.png`, `kedip.png`, `bicara.png`, `kaget.png` (transparan, 378x672, posisi sama persis).
