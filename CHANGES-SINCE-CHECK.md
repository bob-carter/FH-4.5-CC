# Changes since the last full check

Small changes and bugfixes made without a full check (goldens, interaction scripts, table fingerprints, rules check). Run the full check when building a new version number or on request, re-record expected differences with a reason, move these notes into HANDOFF.md, and clear this list.

**Last full check:** 2026-11-01, v0.5.25.0 with `node build/test/tools/check-all.js 0fe69df` (goldens 2,429 / 2,431: the two Physical:Dress Malfunction scenarios still log the v0.5.19 "no clothing to pull aside" message; Wordless Connection, Share and Pain To Pleasure re-recorded (Telepathy rebuild), 14 new for the new Telepathy entries, 8 removed with Empathy Protection / Voodoo Protection / Voodoo Karma / Forced Bond; interactions 26 / 26; tables 17 differences, all intended: the 7 removed SPELL_FX entries, Wordless Connection moved to FX_DEFS, and 7 voice abilities whose check is voiceBlock itself (it now reads the Magical Bond); rules 346 / 346).

## Since then
