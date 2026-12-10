# table-shell-placeholder-sfx (FOR PETER)

Placeholder SFX made by Declan (Dec 9, 2026, DEC-99) so the first-player reveal has a drum roll today. **Peter: replace these.**
Same file names and cue id, drop-in: keep `drum_roll_placeholder_01.ogg` + `.mp3` (or add `first_player_drumroll_02` etc. and list the stems in `FIRST_PLAYER_SFX` in `src/firstPlayer.ts`).

- `drum_roll_placeholder_01.{ogg,mp3}` (3.0 s, mono 44.1 kHz): cue `first_player_drumroll`, hook `first_player:drumroll`. Synthetic snare-style noise roll that speeds up and crescendos, with a final accent and low thump at 2.45 s (the envelope opens as it lands).
- Gated by the default-muted /table/ volume toggle like every cue (Jordan, Dec 3): nothing loads or plays while muted.
- Self-made noise synthesis, CC0.
