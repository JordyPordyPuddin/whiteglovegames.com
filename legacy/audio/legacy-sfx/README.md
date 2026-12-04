# Legacy initial-pass SFX (Peter, 2026-12-03)

Initial-pass sound effects for Legacy's staged payout choreography, the tile landing and the City closure. The hooks are the real `cue(name)` beats in `apps/forest/src/v2/anim/payoutPlan.ts` and the glove-move `tile_set` event.

**Not wired anywhere.** Nothing in a game repo was changed. Declan copies the files and wires them behind the default-muted `/table/` volume toggle (Jordan, Dec 3, 2026 3:40 PM PT: the silent-initial-pass rule is reversed; default mute covers it).

## Files
17 sounds, each as `.ogg` (Vorbis, primary) and `.mp3` (Safari fallback): 34 audio files, 265 KiB together (133 KiB of ogg). Mono, 44.1 kHz. `manifest.json` is the contract (hook, status, spatial anchor, voices, cooldown, gain). `qc_report.json` has every measurement. `preview_legacy_sfx.ogg` is a 15 s stitched preview (labels in `qc_report.json`).

| Cue | Files | Hook (status) | Duration | LUFS-eq | Peak dBTP ogg / mp3 | ogg KB |
|---|---|---|---|---|---|---|
| `tile_drop` | 4 | `tile_set` (verified) | 0.26 to 0.27 s | -22.3 to -20.1 | -2.1 / -2.5 | 21.1 |
| `coin_money_pop` | 3 | `payout_coin` (verified) | 0.34 to 0.34 s | -20.0 to -19.9 | -6.2 / -6.6 | 15.1 |
| `coin_mana_pop` | 3 | `payout_mana` (verified) | 0.62 to 0.64 s | -21.1 to -20.9 | -9.1 / -9.6 | 22.5 |
| `crown_pop` | 2 | `payout_vp` (verified) | 1.10 to 1.10 s | -19.0 to -19.0 | -6.4 / -6.8 | 20.4 |
| `seat_road_pulse` | 3 | `payout_pulse` (verified) | 0.70 to 0.70 s | -25.9 to -25.9 | -13.3 / -13.8 | 22.9 |
| `city_closure_chime` | 2 | `payout_city` (verified) | 2.70 to 2.70 s | -18.0 to -18.0 | -5.6 / -5.9 | 31.1 |

All files: true peak at or under -1 dBTP on the decoded ogg and mp3 (max -2.1 dBTP), no clipping, tails faded. LUFS-eq is the ungated K-weighted level (short one-shots have no gated loudness). Quick hits are peak-bound, so a few sit a little under their target; `base_gain_db` in the manifest says how much to add at runtime (at most +6 dB, behind the master limiter).

## Wiring notes
- The payout cues (`payout_coin`, `payout_mana`, `payout_vp`, `payout_pulse`, `payout_city`) are called today in `src/table/legacyPlugin.ts` through `PayoutFx`'s `cue` option, which only counts them in `cueLog`. Swap that counter for the player. The standalone `v2/main.ts` does not create a `PayoutFx`.
- `cue(name)` has no position. For the per-tile spatial sound map, ask for `cue(name, {x, y, stage, slot})`: proposed (awaiting Declan hook).
- Full hook and timing map: Flagship `02 Fleet/Legacy/Audio Hooks and Spatial Sound Map (Legacy).md`.
- Load ogg when `canPlayType('audio/ogg; codecs="vorbis"')` is "probably" or "maybe", else mp3. Decode into AudioBuffers once, after the first user gesture.
- Pick a random variant per play, never the last one twice. Apply `max_voices` (steal the oldest with a 20 ms fade) and `cooldown_ms` per cue.
- Palette: wooden and mellow. Bells only for major moments. No gurgling.

## Regenerate
`python3 /workspace/joiner-games/audio/legacy-sfx/render_initial_pass_sfx.py` renders both packs deterministically (seeded per file name) and re-runs the QC; `make_docs.py` rewrites the manifests. Needs numpy, scipy and ffmpeg. Both stay outside every game repo.
