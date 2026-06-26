# Nepali Type — Raycast Extension Design (v1)

Date: 2026-06-26
Status: Approved

## Purpose

Raycast extension that converts romanized Nepali input into Devanagari (Nepali
script) and pastes or copies the result. Type "namaste", get नमस्ते into the app
you were in.

## Scope

### In scope (v1)
- Single `view` Form command.
- Deterministic, offline transliteration engine (no network).
- Classic Nepali Unicode romanization convention (ashesh.com.np / nepalunicode
  compatible).
- Live Devanagari preview as the user types.
- Output: paste to frontmost app (primary) or copy to clipboard (secondary).
- In-extension cheatsheet of the convention.

### Out of scope (v1)
- Google transliteration candidates / ranked alternatives.
- Dictionary or n-gram suggestion model.
- List/search-bar command variant.
- Devanagari numeral conversion (ASCII digits pass through).
- System-wide input method (IME). Not possible in Raycast: the API cannot
  intercept keystrokes outside its own window. Architecture is type-in-Raycast →
  transform → paste-out.

## Architecture

Three units, clean separation. The engine is pure and has no Raycast or React
dependency.

```
src/
  lib/
    mappings.ts        # static map tables (data only)
    transliterate.ts   # pure engine: transliterate(roman: string): string
    transliterate.test.ts
  index.tsx            # Form command: UI + actions, wires input -> engine
package.json           # manifest (command, metadata)
```

### `lib/mappings.ts`
Static tables, ported from `bewakes/nepali-unicode-converter`:
- `INDEPENDENT_VOWELS` — `a`→अ `aa`→आ `i`→इ `ee`/`ii`→ई `u`→उ `oo`/`uu`→ऊ
  `e`→ए `ai`→ऐ `o`→ओ `au`→औ
- `MATRAS` — vowel signs applied after a consonant: `aa`→ा `i`→ि `ee`→ी `u`→ु
  `oo`→ू `e`→े `ai`→ै `o`→ो `au`→ौ
- `CONSONANTS` — includes retroflex via capitals and aspirate digraphs:
  `ka kha ga gha`, `cha chha ja jha`, `Ta Tha Da Dha Na` (retroflex),
  `ta tha da dha na` (dental), `pa pha ba bha ma`, `ya ra la wa`,
  `sa sha Sha ha`.
- `CONJUNCTS` — `ksha`→क्ष `tra`→त्र `gya`→ज्ञ `shra`→श्र.
- `SPECIALS` — `*`→ं (anusvara) `**`→ँ (chandrabindu) `\`→् (halanta)
  `.`→। (purna viram).

No logic in this file. Data only.

### `lib/transliterate.ts`
Pure function `transliterate(roman: string): string`. Stateful left-to-right
scanner.

Rules:
1. **Greedy longest-match.** At each position try the longest mapping key first
   (e.g. `chh` before `ch` before `c`; `Sha` before `sh`; `aa` before `a`) so
   aspirates, retroflex, and conjuncts resolve before single chars.
2. **Inherent schwa via pending halanta.** A consonant emits
   `consonant + ्` as a pending unit.
   - Next char `a` → drop the halanta → bare consonant (क).
   - Next char is another vowel → replace halanta with that matra (कि).
   - Next char is another consonant → keep halanta → conjunct stack (क्त).
   - Word boundary (whitespace / end / non-mapped) → drop halanta → inherent
     vowel (घर).
3. **Independent vs matra vowels.** A vowel at word start or after a vowel uses
   the independent form; a vowel right after a consonant uses the matra form.
4. **Specials** applied directly: `* ** \ .`.
5. **Passthrough.** Any character with no mapping is emitted verbatim (English
   words, punctuation, emoji, ASCII digits survive untouched).

The engine never throws. Empty input returns empty string.

### `src/index.tsx`
Default-export React component, command `mode: "view"`.

- `Form.TextArea` — `id="input"`, `autoFocus`, placeholder shows an example.
  Controlled: `value` + `onChange`.
- `onChange(value)` → `setInput(value)`; derived `output = transliterate(input)`.
- `Form.Description` — read-only live preview of `output` (Devanagari).
- `ActionPanel`:
  - Primary `Action.Paste` — `content={output}`, pastes into frontmost app and
    closes Raycast.
  - Secondary `Action.CopyToClipboard` — `content={output}`,
    `shortcut={cmd+enter}`, closes window + HUD.
  - `Action.Push` "Show Cheatsheet" → `Detail` markdown listing the convention
    (retroflex capitals, `*`/`**` nasals, `\` halanta, examples).
- When `output` is empty, paste/copy actions are omitted (nothing to output).

## Data flow

```
user keystroke
  -> Form.TextArea onChange
  -> setInput(value)
  -> output = transliterate(input)   [pure, synchronous]
  -> Form.Description shows output (live)
  -> Action.Paste / Action.CopyToClipboard uses output
```

Fully synchronous. No async, no network, no persistence in v1.

## Error handling

- Engine is total: unmapped characters pass through verbatim, never throws.
- Empty / whitespace-only input → empty preview, output actions hidden.
- No external calls, so no retry/timeout logic needed.

## Testing

Project has no existing test setup. Add one focused file
`lib/transliterate.test.ts`, run with `bun test`. Pure-function golden cases,
real execution, no mocks. ~15 cases covering:

- Basic words: `namaste`→नमस्ते, `nepal`→नेपाल.
- Sentence + schwa at word end: `ma ghar janchhu`→म घर जान्छु.
- Conjuncts: `kt`→क्त, `ksha`→क्ष.
- Retroflex vs dental: `Ta`→टा vs `ta`→ता.
- Aspirate digraphs: `chha`→छ, `kha`→ख.
- Nasals: anusvara `*`, chandrabindu `**`.
- Halanta `\` and passthrough of English/punctuation.

## Tech stack

- TypeScript + React, `@raycast/api`.
- `bun` for dependency management, `bun test` for tests.
- Scaffold via Raycast "Create Extension"; manifest fields filled per store
  requirements (MIT license, author, icon) when publishing. Publishing is a
  later step, not part of v1 build.

## Manifest (key fields)

- `name`: `nepali-type`
- `title`: "Nepali Type"
- single command `mode: "view"`, title like "Type in Nepali".
- `categories`: `["Productivity"]`.
- No preferences in v1 (both output actions cover user choice).
