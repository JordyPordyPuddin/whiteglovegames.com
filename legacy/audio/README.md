# Legacy forest v1 — first audio set

Peter, 30 November 2026. Built at Kallie's request for the forest app. Local only.

## Format

Each cue is **Ogg Vorbis** (primary) plus an **MP3** fallback. Safari does not reliably decode Ogg in `HTMLAudio` or Web Audio, so the player (`src/audio.ts`) asks `canPlayType` and fetches MP3 there, with a fallback the other way if a decode fails. Sample rate 44.1 kHz. One-shots are mono; the forest loop is stereo.

True peak on every encoded file is at or under −1.0 dBTP (ffmpeg ebur128). The loop is mastered to about **−23 LUFS integrated**. Short one-shots are too brief for a meaningful gated integrated reading (ffmpeg often reports −70 LUFS); they are peak-normalised to about −1.5 dBFS instead, and the player applies the suggested gains below.

Whole folder (audio only): **1.23 MiB**. With this README and the licence file the folder is **1.24 MiB**, under the 1.5 MiB target.

## Cue list

Suggested playback gains are relative to a master volume of 1, and are what `src/audio.ts` uses.

| Cue | Event | Files | Duration | Ogg / MP3 | Loudness | Gain |
|---|---|---|---|---|---|---|
| Tile landing | A common tile is placed | `tile_land_01`–`06` | 0.20–0.29 s | 4.5–5.0 KB / 2.1–3.0 KB | TP −2.1 to −1.3 dBTP | 0.70 |
| Jackpot town bell | A personal tile is placed (the bigger of the two bells) | `jackpot_bell_01`, `_02` | 3.15 s | 13.7–14.5 KB / 32.2 KB | I −15.6 to −13.8 LUFS, TP −1.5 dBTP | 0.85 |
| Start bell | A game begins (the start tile is placed in `begin()`) | `start_bell` | 2.05 s | 9.6 KB / 20.7 KB | I −20.8 LUFS, TP −3.7 dBTP (7 dB under `jackpot_bell_01`) | 0.85 |
| Forest loop | Bed, starts on the first pointer or key gesture | `forest_loop` | 52.0 s stereo, seamless | 607 KB / 407 KB (~96 / 64 kbps) | I −23.2 LUFS, TP −8.9 dBTP, LRA 1.7 LU | 1.00 |
| Market buy | A market card is bought | `market_buy_01`–`03` | 0.20 s | 5.0–5.1 KB / 2.1 KB | TP −1.7 to −1.5 dBTP | 0.65 |
| Coin | Acorns spent on that buy (same click) | `coin_01`–`04` | 0.22 s | 4.2–4.8 KB / 2.3 KB | TP −1.6 to −1.2 dBTP | 0.55 |
| Turn chime | End turn (the next turn begins) | `turn_chime_01` (wooden mallet), `_02` (pan flute) | 0.99–1.00 s | 8.9–9.8 KB / 10.8 KB | I −12.5 LUFS, TP −1.5 to −1.4 dBTP | 0.60 |

The player picks a random variant and will not play the same one twice in a row. Master volume and mute are remembered in `localStorage` under `lg-forest-audio`. A small mute button sits on the table. The loop does not start until the first user gesture, so a headless open will stay quiet until a click or key. If a game begins before that gesture, the start bell is queued and plays once with the loop on the first gesture; it is not played twice in the same game. Mute is respected.

## Loop seam

The 52 s bed is equal-power crossfaded (3 s) and then trimmed to length. A wrap-around check on the encoded Ogg (adjacent-sample step at the loop point versus the median step in the file) is quieter than a typical mid-file step (ratio 0.72). Short-window derivative RMS at the wrap is within 0.3 dB of the middle of the file. No water, no busy bird wall: gentle wind in leaves, a few soft birds, a faint shimmer.

## What is not in this set

No new music, no extra ambience packs. The only bells are the soft start bell and the louder jackpot town bell. Tile landings are wood or cardboard on felt, not a metal clank.

A 30 s ear-review preview (the loop with each cue family played over it, start bell first) is outside this repository: `/workspace/joiner-games/audio/legacy-forest/preview_forest_set.ogg` (30.0 s, I −16.9 LUFS with the one-shots over the bed, TP −2.2 dBTP).
