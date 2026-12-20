# Táncszőnyeg – Playmat rhythm game

## Magyar

Ritmusjáték egy 2,5–3 éves kislánynak és egy 3×3-as habszőnyegnek. Szól a zene, a képernyőn a ritmusra felbukkan egy nagy kép vagy szín, egy magyar hang pedig megmondja, melyik csempére ugorjon a gyerek. A játék nem lát semmit, nincs pontozás és nincs hiba; a dal végén nagy ünneplés van.

**Indítás**
- Dupla kattintás a `dist/index.html` fájlra (böngészőben, internet nélkül is működik), vagy
- `npm install && npm run dev` (fejlesztéshez), `npm run build` újraépíti a `dist/index.html`-t.

**Szülői beállítások** (kezdőképernyő): játékmód (Képek / Színek / Szobor-tánc), dal, sebesség (Teknős / Nyuszi / Gepárd), Mozdulatok be/ki, Hang be/ki. A „Részletek" alatt: pontos tempó (BPM), új kártya ritkasága (4 / 8 / 16 ütem), „Szobor a csempén", **„Minden kártyát mondja"**.

**Kevesebb beszéd (Képek / Színek):** csak a játék *első* kártyájánál hangzik el a teljes mondat („Ugorj a halra!"); a további kártyáknál nem szól a hang, helyette egy rövid, vidám, jól hallható „új kártya!" hang (felfelé futó xilofon-hármas + harangcsillogás) jelzi az új képet. A számláló pöttyök és az ugrás-„boing" marad. A „Minden kártyát mondja" kapcsoló (alapból **ki**, elmentődik) visszahozza a régi viselkedést: minden kártyát kimond. A Mozdulatok kártyák ugyanígy működnek (az első kártyánál elhangzik a mozdulat mondata, utána csak a csilingelés). A Szobor-tánc, a Táncolj velem! és a jóga nem változott. Hang kikapcsolva minden kártyánál a csilingelés szól.

**Állat-jóga** (5. játékmód, nyugodt, nem kell hozzá a szőnyeg): a nagy rajzolt kislány egy mesében (*Reggel a tanyán* / *Kaland a dzsungelben*) állatpózokat mutat be (hegy, fa, cica, kutya, kígyó, pillangó, béka, teknős, oroszlán, elefánt, csillag), tartja őket, a gyerek utánozza. A jobb oldali léggömb 4 ütem alatt felfúvódik („szívd be"), 4 ütem alatt leereszkedik („fújd ki"); alatta pöttyök mutatják a hátralévő lélegzeteket. Beállítások: **Mese**, **Lélegzetek** (Rövid 3 / Közepes 5 / Hosszú 8 lélegzet pózonként; játék közben ←/→, a következő pózra érvényes), sebesség (egy lélegzet 8 mp ~60 BPM-nél; Teknős ×0,8, Gepárd ×1,25). Nincs pontozás, csillag és konfetti: az utolsó póz a fekvő csillag, az ég lassan éjszakai csillagos égbolttá változik, a zene néhány harangütésre csendesedik, ~6 mp múlva jelennek meg az Újra / Főmenü gombok. Éljenzés (szóköz/kattintás) itt csak halk csilingelés. Hibakereső: `?debug=1&yoga=fast` nagyon rövid lélegzetekkel egy perc alatt a végére ér, `?debug=1&poses=yoga` a pózok, `&poses=icons` az állatikonok kontaktlapja.

**Zene:** a három buli-dal (Ugri-bugri ~110, Állatkert-buli ~120, Csillagfény ~84 BPM) élénkebb: puha dob (bőgődob az 1. és 3. ütemre, taps/csettintés a 2. és 4.-re, shaker/tamburin), minden 4–8 ütemes frázis végén dobfutam, ugrándozó basszus, ritmikus akkordpengetés, csillogó dallam xilofon/csengettyű-dublával, hangnemváltás (egész hanggal feljebb) az utolsó refrénben és vidám záró ütés. Egy dal ~1,5–2 perc az alaptempón. A jóga-dal változatlan. Hangszint-ellenőrzés (nem kell hozzá hangszóró): `npm run mix` – a valódi hangmotort Tone.Offline-nal rendereli fejletlen Chrome-ban, és kiírja a csúcs/RMS szintet, a dob–zene arányt és a „új kártya" hang hangerejét (teljes dalokra ~6–8 perc; `-- --seconds 30` gyorsabb).

**Animáció:** a kislány (Táncolj velem! és a Mozdulatok kártyák kisgyereke ugyanaz a csontvázas figura) a zene ütemére mozog: előkészítő mozdulat, túllendülés, összenyomódás-megnyúlás landoláskor, copf/szoknya/nyuszifül követő mozgása, időnként pislog, nagy mozdulatoknál szélesebb mosoly. A mozdulatok közti váltás ~0,4 mp alatt simul át. Hibakereső kontaktlapok: `?debug=1&poses=phases` (mind a 10 tánclépés 4 fázisban), `&poses=kid` (a 6 kártya-mozdulat), `&poses=1` (jellegzetes pózok).

**Billentyűk játék közben**
| Billentyű | Mit csinál |
|---|---|
| Szóköz (vagy kattintás/érintés bárhol) | Éljenzés + csillagok |
| P | Szünet / folytatás |
| Esc | Vége (vissza a főmenübe) |
| ↓ / ↑ | Lassabb / gyorsabb (2 mp alatt áll át, a dal megy tovább) |

A bal felső sarokban lévő halvány gombok (egérrel fölé víve élesednek): szünet, 🐢/🐇/🐆 sebesség, vége, teljes képernyő.

**Tippek tévére tükrözéshez**
- A hang és a kép ugyanazon az eszközön legyen (pl. a laptop hangja és képe is menjen a tévére HDMI-n, vagy az egész böngészőlap legyen tükrözve) – különben késik a hang a képhez képest.
- Teljes képernyő (⛶), a laptop ne aludjon el (a játék kéri a képernyő ébren tartását, ahol a böngésző engedi).
- **Hang:** a játék előre legyártott, mesterséges magyar hangklipeket játszik le (Piper TTS, „Anna" hang) – nincs szükség rendszerhangra, és internet nélkül is működik. A klipek a `dist/voice/` mappában vannak (a jóga-mondatokat Piper „Anna” hanggal, `--length-scale 1,25` lassabb tempóval generáltuk: `npm run voice -- --engine piper --voice anna --only-missing`); a `dist/index.html` mellett kell maradniuk (a mappát együtt másold). Zene közben a klip alatt a zene kicsit halkabb lesz.
- **Más hang / újragenerálás:** `npm run voice -- --voice berta` (vagy `anna`; a Piper-modellek: `/tmp/piper/hu_HU-<hang>-medium.onnx`, más mappa: `PIPER_DIR=…`). Szükséges: `python3 -m piper` és `ffmpeg`. Ez újraírja a `public/voice/*.mp3` fájlokat és a `src/voice/manifest.ts`-t, majd `npm run build`. Új/megváltozott mondat esetén ugyanez a parancs elég (`--force` minden klipet újra legyárt).
- Chrome vagy Safari ajánlott; a hang csak a ▶ gomb megnyomása után indul.

## English

A rhythm game for a 2.5–3 year-old and a physical 3×3 foam play mat. Music plays; on the beat a big picture or color pops up and a Hungarian voice says which tile to jump onto. The game cannot see the child: no input, no scoring, no failure. When the song ends there is a big celebration. The child-facing screens contain no text.

**Start**
- Double-click `dist/index.html` (works from `file://`, no network needed), or
- `npm install && npm run dev` for development; `npm run build` regenerates the single-file `dist/index.html`.

**Parent settings** (start screen): mode (Képek = pictures / Színek = colors / Szobor-tánc = freeze dance), song, speed (Teknős = slow ×0.8 / Nyuszi = normal / Gepárd = fast ×1.25), move cards, voice. Under "Részletek": fine BPM (50–140), cue spacing (4/8/16 beats), "Szobor a csempén" (freeze on a tile), **"Minden kártyát mondja"** (speak every card).

**Talking less (pictures / colors):** only the *first* card of a game speaks the full prompt ("Ugorj a halra!"). Every later card is silent and gets a short, cheerful, clearly audible "new card!" sound instead (a rising three-note xylophone/marimba run with a little bell sparkle, synthesized with Tone.js) together with the pop-in; the count-in dots and the jump "boing" stay. The "Minden kártyát mondja" switch (default **off**, persisted) brings back the old behaviour (every card is spoken). Move cards follow the same rule (the first card says the move line, later ones only chime). Freeze dance, "Táncolj velem!" and yoga are unchanged. With voice off, every card chimes.

**Music**: the three party songs (Ugri-bugri ~110, Állatkert-buli ~120, Csillagfény ~84 BPM) are livelier: soft kick on beats 1 and 3 with eighth-note pickups, claps/snaps on 2 and 4, shaker/tambourine (swing on Csillagfény), a drum fill at the end of every 4-/8-bar phrase, bouncy bass (octave jumps, walking and syncopation), rhythmic chord stabs/arpeggios instead of long pads, brighter lead doubled by a glockenspiel with call-and-response fills, an arrangement intro → verse → bigger chorus → bridge → last chorus a whole step higher → short outro with a fun ending hit (~1.5–2 min at the default tempo). The yoga loop is untouched. Check the levels without speakers: `npm run mix` renders the real engine with Tone.Offline in headless Chrome and prints peak / RMS, drums-vs-rest balance and the chime level over the music (whole songs take ~6–8 min; `npm run mix -- --seconds 30` is a quick check). Everything goes through a party-bus compressor/limiter and a master soft clip, so the mix stays below full scale.

**Animation**: the girl (dance mode *and* the move-card kid are the same jointed rig) moves on the beat: anticipation, overshoot and settle, squash and stretch on landings, pigtails / skirt / bunny ears that lag and swing, a blink every few seconds and a bigger smile or open mouth on the big moves. Switching moves blends over ~0.4 s. Everything is driven by transforms/opacity only (no layout). Debug contact sheets: `?debug=1&poses=phases` (all 10 dance moves at 4 loop phases), `&poses=kid` (the 6 card moves), `&poses=1` (signature poses).

**Keyboard during play**: Space = cheer (or click/tap anywhere), P = pause, Esc = end, ↓/↑ = slower/faster (ramps over 2 s). The faint parent corner (top-left) has pause, three speeds, end and fullscreen.

**Animal yoga** (mode 5, calm, no mat needed): the big cartoon girl demonstrates animal poses (mountain, tree, cat, dog, snake, butterfly, frog, turtle, lion, elephant, star) in a story (*Reggel a tanyán* = morning on the farm / *Kaland a dzsungelben* = jungle adventure), holds each one, and the child copies. The balloon on the right inflates over 4 beats ("in") and deflates over 4 ("out"); dots under it show the breaths left in the pose. Settings: **Mese** (story), **Lélegzetek** (breaths per pose: short 3 / medium 5 / long 8; ←/→ during play, applies from the next pose) and speed (one breath = 8 s at ~60 BPM; slow ×0.8, fast ×1.25). No scoring, stars or confetti: the last pose is the star lying down, the sky slowly turns into a twinkling night, the music softens to a few bells, and after ~6 s the again/home buttons fade in. A cheer (Space/click) is only a soft sparkle sound. The session length is poses × breaths (the 12-bar "Jóga-dallam" loop repeats). Debug: `?debug=1&yoga=fast` (very short breaths, reaches the ending in about a minute), `?debug=1&poses=yoga` (contact sheet of all poses), `&poses=icons` (animal icons).

**TV mirroring tips**: keep audio and picture on the same device/output (HDMI or whole-tab mirroring) to avoid lip-sync delay; use fullscreen; the voice is pre-rendered, so no system voice is needed. Keep the `dist/voice/` folder next to `dist/index.html` (copy both together).

**Voice clips**: every spoken phrase is pre-generated with the offline Piper TTS (Hungarian "Anna" voice) as mono 24 kHz MP3s in `public/voice/` (copied to `dist/voice/`, loaded by relative path so `file://` works). Regenerate or switch voice with `npm run voice -- --voice berta` (needs `python3 -m piper`, `ffmpeg`, and the models in `/tmp/piper`, or set `PIPER_DIR`), then `npm run build`. `--force` re-renders every clip. Second engine: Google Gemini TTS, `npm run voice -- --engine gemini --voice Laomedeia` (needs `ffmpeg` + `curl`; auth is injected by the network proxy; batches ~16 phrases per request by style, splits on silence, validates, falls back to smaller batches/single requests; raw batch WAVs cached in `/tmp/gem/cache` (`GEMINI_CACHE`); aborts without touching `public/voice` if the free-tier daily quota is hit). Default engine stays `piper`. The music dips ~6 dB while a clip plays. If a phrase has no clip, the game falls back to a Hungarian system voice if one exists, otherwise stays silent.

**Development**: `npm test` (Vitest), `npm run typecheck`, `npm run build`, `npm run shots` (headless Chrome screenshots into `screenshots/`). Hidden debug hooks exist only with `?debug=1` (`&bars=N` shortens the song, key `C` = celebrate, `F` = force freeze, `&poses=phases` / `&poses=kid` animation contact sheets). `npm run mix` = offline mix level check.

## Project layout

```
src/main.ts              bootstrap + screen switching
src/state/settings.ts    settings type, defaults, localStorage
src/data/                tiles (colors, Hungarian forms), moves
src/i18n/hu.ts           all spoken + parent UI strings, phrase builders
src/art/                 SVG pictures, color blob, ice cube, jar, the dance girl rig (girl, girlMotion, girlRig; also the move-card kid), yoga girl rig (yogaGirl/yogaPoses), yoga animals and scenes
src/audio/engine.ts      Tone.js instruments, master bus, sound effects
src/audio/songs/         song notation compilers (party.ts for the party songs, builder.ts for the calm yoga loop) + the songs
src/game/                cue deck, timeline math, jar slots, session (Transport scheduling)
src/ui/                  start / play / celebrate screens, fx
tests/                   Vitest unit tests for the pure logic
```
