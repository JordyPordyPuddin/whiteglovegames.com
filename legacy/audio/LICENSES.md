# Legacy forest v1 audio licences

Every file in this folder is self-made procedural audio, rendered on 2026-11-30 by Peter (White Glove Games) with Python (numpy / scipy) and encoded with ffmpeg. Licence: CC0-1.0. No third-party samples, no CC-BY material, nothing bought, no sign-in to any sound library.

The render script lives outside this repository at `/workspace/joiner-games/audio/legacy-forest/render_forest_set.py`. Some one-shot recipes (wood and cardboard tile hits, a soft felt thump, short struck-bar partials) follow the same modal / noise method used in the Tabletop Sound Kit (`/workspace/joiner-games/audio/tabletop-kit/tools/synth.py`), which is also self-made CC0-1.0 by Peter. The files here are newly rendered for this set; they are not copies of kit files, and the kit originals were not modified.

| File | Source | Author | Licence | Notes |
|---|---|---|---|---|
| `tile_land_01.ogg` / `.mp3` | self-made (`render_forest_set.py`, seed `tile_land_1_wood`) | Peter, White Glove Games | CC0-1.0 | Wooden tile on felt, variant 1 |
| `tile_land_02.ogg` / `.mp3` | self-made (seed `tile_land_2_cardboard`) | Peter, White Glove Games | CC0-1.0 | Cardboard-like tile on felt, variant 2 |
| `tile_land_03.ogg` / `.mp3` | self-made (seed `tile_land_3_wood`) | Peter, White Glove Games | CC0-1.0 | Wooden tile on felt, variant 3 |
| `tile_land_04.ogg` / `.mp3` | self-made (seed `tile_land_4_cardboard`) | Peter, White Glove Games | CC0-1.0 | Cardboard-like tile on felt, variant 4 |
| `tile_land_05.ogg` / `.mp3` | self-made (seed `tile_land_5_wood`) | Peter, White Glove Games | CC0-1.0 | Wooden tile on felt, variant 5 |
| `tile_land_06.ogg` / `.mp3` | self-made (seed `tile_land_6_cardboard`) | Peter, White Glove Games | CC0-1.0 | Cardboard-like tile on felt, variant 6 |
| `jackpot_bell_01.ogg` / `.mp3` | self-made (seed `bell-g4`, prime 392 Hz) | Peter, White Glove Games | CC0-1.0 | Warm town bell, lower variant |
| `jackpot_bell_02.ogg` / `.mp3` | self-made (seed `bell-a4`, prime 440 Hz) | Peter, White Glove Games | CC0-1.0 | Warm town bell, higher variant |
| `start_bell.ogg` / `.mp3` | self-made (`render_forest_set.py`, seed `start-bell-g4`, prime 392 Hz) | Peter, White Glove Games | CC0-1.0 | Softer town bell at game start: gentler attack, shorter tail, 7 dB under `jackpot_bell_01` |
| `forest_loop.ogg` / `.mp3` | self-made (seed `legacy-forest-loop-v1`) | Peter, White Glove Games | CC0-1.0 | Enchanted forest bed: wind, leaves, sparse birds, faint shimmer. No water. 52 s seamless loop. |
| `market_buy_01.ogg` / `.mp3` | self-made (seed `market_1`) | Peter, White Glove Games | CC0-1.0 | Woody tick and paper confirm, variant 1 |
| `market_buy_02.ogg` / `.mp3` | self-made (seed `market_2`) | Peter, White Glove Games | CC0-1.0 | Woody tick and paper confirm, variant 2 |
| `market_buy_03.ogg` / `.mp3` | self-made (seed `market_3`) | Peter, White Glove Games | CC0-1.0 | Woody tick and paper confirm, variant 3 |
| `coin_01.ogg` / `.mp3` | self-made (seed `coin_1`) | Peter, White Glove Games | CC0-1.0 | Soft spend clink, variant 1 |
| `coin_02.ogg` / `.mp3` | self-made (seed `coin_2`) | Peter, White Glove Games | CC0-1.0 | Soft spend clink, variant 2 |
| `coin_03.ogg` / `.mp3` | self-made (seed `coin_3`) | Peter, White Glove Games | CC0-1.0 | Soft spend clink, variant 3 |
| `coin_04.ogg` / `.mp3` | self-made (seed `coin_4`) | Peter, White Glove Games | CC0-1.0 | Soft spend clink, variant 4 |
| `turn_chime_01.ogg` / `.mp3` | self-made (seed `chime-xylo`) | Peter, White Glove Games | CC0-1.0 | Soft wooden-mallet two-note (rising fifth) |
| `turn_chime_02.ogg` / `.mp3` | self-made (seed `chime-flute`) | Peter, White Glove Games | CC0-1.0 | Soft pan-flute two-note (rising fifth) |

This folder also holds `README.md` and this licence file (text, not audio).
