# Phase 3 — Character Visual Quality Audit

## Scope

Phase 3 adds repeatable diagnostics for the character asset pipeline and Rhubarb mouth cues. It does not redraw assets, repair visual defects automatically, or claim to score aesthetic quality.

## Checks

- Required SD character sprites and every pose referenced by the script must exist and be readable PNG images at 378×672.
- Required HD layers must exist and be readable at 1254×1254.
- HD pose overlays are optional; when present, their expected registration canvas is 1254×1254 for half-body and 1080×1920 for full-body scripts.
- Alpha transparency is inspected. Fully opaque layers are warnings, not errors, because some legitimate base images may not use transparency.
- Audio and background paths must exist.
- Rhubarb cue JSON is checked for numeric ranges, chronological ordering, overlaps, script-duration overflow, unknown shapes, and long gaps.
- A labeled HD layer contact sheet is generated at `hasil/visual-audit/<character>-hd-contact-sheet.png`.

## Commands

```sh
npm test
npm run audit:assets -- naskah/video-01.json
```

## Interpretation and limitations

A passing audit means files are present, decodable and match the renderer's declared canvas sizes. It does not prove that the face is attractive, layers align perfectly, colors match, mouth shapes look natural, or the animation feels smooth. Open the generated contact sheet and rendered MP4 for human review.

The audit currently encodes the dimensions consumed by the existing renderers: SD sprites 378×672 and HD layers 1254×1254. If the asset pipeline intentionally changes these canvas contracts, update the renderer and this audit together.
