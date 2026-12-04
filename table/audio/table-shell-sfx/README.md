# /table/ shared Tabletop Sound Kit initial-pass SFX (Peter, 2026-12-03)

Initial-pass sound effects for the shared `/table/` shell: card draw/deal, card play, card pick-up and the unmute click.

**Not wired anywhere.** Nothing in a game repo was changed. Declan copies the files and wires them behind the default-muted `/table/` volume toggle (Jordan, Dec 3, 2026 3:40 PM PT: the silent-initial-pass rule is reversed; default mute covers it).

## Files
11 sounds, each as `.ogg` (Vorbis, primary) and `.mp3` (Safari fallback): 22 audio files, 82 KiB together (58 KiB of ogg). Mono, 44.1 kHz. `manifest.json` is the contract (hook, status, spatial anchor, voices, cooldown, gain). `qc_report.json` has every measurement. `preview_table_sfx.ogg` is a 5 s stitched preview (labels in `qc_report.json`).

| Cue | Files | Hook (status) | Duration | LUFS-eq | Peak dBTP ogg / mp3 | ogg KB |
|---|---|---|---|---|---|---|
| `card_deal` | 4 | `card_drawn` (verified) | 0.22 to 0.24 s | -19.3 to -19.2 | -4.0 / -4.7 | 21.6 |
| `card_play` | 3 | `card_touch` (verified) | 0.13 to 0.16 s | -20.9 to -19.5 | -1.8 / -2.8 | 13.9 |
| `card_pickup` | 3 | `card_pinched` (verified) | 0.26 to 0.28 s | -22.3 to -22.1 | -9.0 / -8.4 | 17.4 |
| `ui_mute_toggle` | 1 | `volume_toggle:unmute` (proposed) | 0.19 to 0.19 s | -21.9 to -21.9 | -6.2 / -6.5 | 4.8 |

All files: true peak at or under -1 dBTP on the decoded ogg and mp3 (max -1.8 dBTP), no clipping, tails faded. LUFS-eq is the ungated K-weighted level (short one-shots have no gated loudness). Quick hits are peak-bound, so a few sit a little under their target; `base_gain_db` in the manifest says how much to add at runtime (at most +6 dB, behind the master limiter).

## Wiring notes
- Card hooks are glove-move runner events (`@wg/glove-poses` 0.3.3, `GloveMoveEvents.on(name, fn)`), already emitted. Use `hookGloveMoves(...).onPlaceContact` for `card_touch`.
- `ui_mute_toggle` and the volume toggle itself do not exist on disk yet: proposed (awaiting Declan hook).
- Opponent cards and CPU gloves reuse these files with a runtime treatment (see the Flagship page `02 Fleet/White Glove Games/Resources (Studio)/Tabletop Sound Kit and Volume Toggle (Studio).md`).
- Load ogg when `canPlayType('audio/ogg; codecs="vorbis"')` is "probably" or "maybe", else mp3. Decode into AudioBuffers once, after the first user gesture.
- Pick a random variant per play, never the last one twice. Apply `max_voices` (steal the oldest with a 20 ms fade) and `cooldown_ms` per cue.
- Palette: wooden and mellow. Bells only for major moments. No gurgling.

## Regenerate
`python3 /workspace/joiner-games/audio/legacy-sfx/render_initial_pass_sfx.py` renders both packs deterministically (seeded per file name) and re-runs the QC; `make_docs.py` rewrites the manifests. Needs numpy, scipy and ffmpeg. Both stay outside every game repo.
