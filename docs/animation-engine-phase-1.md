# Animation engine — Phase 1

## Validasi naskah
Renderer menjalankan validator sebelum membaca audio atau memulai FFmpeg. Rentang memakai interval `[mulai, selesai)`: waktu mulai inklusif, waktu selesai eksklusif. `durasi` harus mencakup seluruh rentang timeline.

Jalankan:
```sh
npm test
npm run validate -- naskah/video-01.json
```

## Lip-sync Rhubarb
Pemetaan default berada di `config/rhubarb-mouth-map.json`. Engine masih memiliki lima bentuk mulut; pemetaan ini bukan klaim fonem penuh. Cue yang tidak dikenal atau tidak aktif menggunakan `tertutup`.

## Pose HD
Pose HD opsional memakai overlay PNG transparan, bukan sprite pose SD yang dipaksa diperbesar. Simpan di:
- mode setengah badan: `karakter/<nama>/hd/pose/<pose>.png`, kanvas 1254×1254, registrasi sama dengan komposisi layer kepala/badan HD;
- mode full-body (`outfit` aktif): `karakter/<nama>/hd/pose/<pose>-full.png`, kanvas 1080×1920, registrasi sama dengan frame video.

Overlay hanya berisi bagian pose yang berubah (misalnya lengan/tangan); piksel transparan mempertahankan badan dasar. Jika aset tidak tersedia, render HD mempertahankan pose netral dan menampilkan warning yang menyebut aset yang hilang. Ini disengaja agar aset SD tidak menghasilkan kualitas atau alignment yang keliru.

## Close-up
HD tetap memakai crop/zoom dari komposisi HD (bukan file SD `closeup/`). Rentang `closeup` adalah pemicu framing, sementara ekspresi dan lip-sync tetap berasal dari layer HD. Ini menjaga resolusi, tetapi tidak identik dengan aset close-up SD.
