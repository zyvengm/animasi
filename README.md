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
Buat `karakter/<nama>/` berisi `netral.png`, `kedip.png`, `kaget.png` dan `mulut/{tertutup,a,i,o,u}.png` (transparan, 378x672, posisi sama persis). Folder `mulut/` isinya lapisan mulut saja.

## Gerak mulut
Buat `audio/<nama>.mulut.json` dengan [Rhubarb Lip Sync](https://github.com/DanielSWolf/rhubarb-lip-sync) dari audio WAV:

    rhubarb --recognizer phonetic -f json -o audio/video-02.mulut.json video-02.wav

Tanpa file itu, mulut mengikuti volume suara.

## Close-up
Tambahkan `closeup` dan `senyum` ([mulai, selesai]) di naskah. Gambarnya di `karakter/<nama>/closeup/`: tertutup, a, i, o, u, senyum, kedip, kaget (252x672).

## Pose tangan
Tambahkan `pose`: [mulai, selesai, nama] di naskah. Pose yang ada: dadah, nunjuk, dada, mikir. Kalau wajah di suatu pose bergeser, isi geserannya [x, y] di `pose/offset.json`.
