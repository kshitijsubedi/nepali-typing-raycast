# Nepali Type Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Raycast extension that converts romanized Nepali into Devanagari live and pastes or copies the result.

**Architecture:** Pure offline transliteration engine (`src/lib/`) with no Raycast/React dependency, consumed by a single Raycast `view` Form command (`src/index.tsx`). The engine is a deterministic left-to-right scanner using greedy longest-match against static map tables, with an inherent-schwa / halanta state machine.

**Tech Stack:** TypeScript, React, `@raycast/api`, `bun` (deps + `bun test`).

## Global Constraints

- Engine files (`src/lib/*.ts`) MUST NOT import React or `@raycast/api`. Pure, synchronous, total (never throws).
- Romanization convention is classic Nepali Unicode: consonant keys are roman WITHOUT trailing `a` (the `a` is the inherent vowel). Capital `T D N` = retroflex, lowercase = dental. `*`→ं, `**`→ँ, `\`→्, `.`→।, `/`→ separator.
- Unmapped characters pass through verbatim.
- TypeScript strict typing. No `any`. All exports explicitly typed.
- License MIT, author `kshitij`, category `Productivity`.
- Comments only where non-obvious. No default parameter values.

---

### Task 1: Project scaffold + test harness

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `src/lib/sanity.test.ts` (temporary, deleted in Step 6)

**Interfaces:**
- Consumes: nothing.
- Produces: a `bun test` harness that runs TypeScript test files under `src/`.

- [ ] **Step 1: Create `package.json` (Raycast manifest + scripts)**

```json
{
  "$schema": "https://www.raycast.com/schemas/extension.json",
  "name": "nepali-type",
  "title": "Nepali Type",
  "description": "Convert romanized Nepali to Devanagari and paste it anywhere.",
  "icon": "command-icon.png",
  "author": "kshitij",
  "categories": ["Productivity"],
  "license": "MIT",
  "commands": [
    {
      "name": "index",
      "title": "Type in Nepali",
      "description": "Convert romanized Nepali to Devanagari.",
      "mode": "view"
    }
  ],
  "scripts": {
    "dev": "ray develop",
    "build": "ray build -e dist",
    "lint": "ray lint",
    "test": "bun test"
  }
}
```

- [ ] **Step 2: Create `tsconfig.json`**

```json
{
  "$schema": "https://json.schemastore.org/tsconfig",
  "include": ["src/**/*"],
  "compilerOptions": {
    "lib": ["ES2023"],
    "module": "ESNext",
    "target": "ES2022",
    "moduleResolution": "bundler",
    "strict": true,
    "isolatedModules": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "resolveJsonModule": true,
    "jsx": "react-jsx"
  }
}
```

- [ ] **Step 3: Install dev dependencies**

Run: `bun add -d typescript @types/node @types/react`
Expected: installs without error, creates `node_modules/` and `bun.lock`.

- [ ] **Step 4: Create temporary sanity test `src/lib/sanity.test.ts`**

```ts
import { test, expect } from "bun:test";

test("harness runs", () => {
  expect(1 + 1).toBe(2);
});
```

- [ ] **Step 5: Run the sanity test**

Run: `bun test`
Expected: PASS, 1 test passing.

- [ ] **Step 6: Delete the sanity test and commit**

```bash
rm src/lib/sanity.test.ts
git add -A
git commit -m "chore: scaffold raycast extension + bun test harness"
```

---

### Task 2: Mapping tables

**Files:**
- Create: `src/lib/mappings.ts`
- Test: `src/lib/mappings.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces:
  - `HALANTA: string` (the value `"्"`)
  - `VOWELS_INDEP: Record<string, string>` — keys are roman vowels, values independent Devanagari vowels.
  - `VOWELS_MATRA: Record<string, string>` — SAME keys as `VOWELS_INDEP`, values are vowel signs (matras); key `a` maps to `""`.
  - `CONSONANTS: Record<string, string>` — keys are roman consonants WITHOUT trailing `a`.
  - `SPECIALS: Record<string, string>` — keys `**`, `*`, `\`, `.`, `/`.

- [ ] **Step 1: Write the failing test `src/lib/mappings.test.ts`**

```ts
import { test, expect } from "bun:test";
import { VOWELS_INDEP, VOWELS_MATRA, CONSONANTS, SPECIALS, HALANTA } from "./mappings";

test("vowel tables share identical keys", () => {
  expect(Object.keys(VOWELS_INDEP).sort()).toEqual(Object.keys(VOWELS_MATRA).sort());
});

test("inherent vowel a has empty matra", () => {
  expect(VOWELS_MATRA["a"]).toBe("");
  expect(VOWELS_INDEP["a"]).toBe("अ");
});

test("retroflex vs dental are distinct", () => {
  expect(CONSONANTS["T"]).toBe("ट");
  expect(CONSONANTS["t"]).toBe("त");
});

test("aspirate and conjunct keys present", () => {
  expect(CONSONANTS["chh"]).toBe("छ");
  expect(CONSONANTS["ksh"]).toBe("क्ष");
});

test("specials and halanta", () => {
  expect(SPECIALS["*"]).toBe("ं");
  expect(SPECIALS["**"]).toBe("ँ");
  expect(SPECIALS["\\"]).toBe("्");
  expect(HALANTA).toBe("्");
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test src/lib/mappings.test.ts`
Expected: FAIL — cannot resolve `./mappings`.

- [ ] **Step 3: Create `src/lib/mappings.ts`**

```ts
export const HALANTA: string = "्";

export const VOWELS_INDEP: Record<string, string> = {
  a: "अ", aa: "आ", i: "इ", ee: "ई", ii: "ई", u: "उ", oo: "ऊ", uu: "ऊ",
  e: "ए", ai: "ऐ", o: "ओ", au: "औ",
};

export const VOWELS_MATRA: Record<string, string> = {
  a: "", aa: "ा", i: "ि", ee: "ी", ii: "ी", u: "ु", oo: "ू", uu: "ू",
  e: "े", ai: "ै", o: "ो", au: "ौ",
};

export const CONSONANTS: Record<string, string> = {
  k: "क", kh: "ख", g: "ग", gh: "घ", ng: "ङ",
  ch: "च", chh: "छ", j: "ज", jh: "झ",
  T: "ट", Th: "ठ", D: "ड", Dh: "ढ", N: "ण",
  t: "त", th: "थ", d: "द", dh: "ध", n: "न",
  p: "प", ph: "फ", f: "फ", b: "ब", bh: "भ", m: "म",
  y: "य", r: "र", l: "ल", w: "व", v: "व",
  sh: "श", Sh: "ष", s: "स", h: "ह",
  ksh: "क्ष", gy: "ज्ञ", tr: "त्र",
};

export const SPECIALS: Record<string, string> = {
  "**": "ँ", "*": "ं", "\\": "्", ".": "।", "/": "",
};
```

- [ ] **Step 4: Run test to verify it passes**

Run: `bun test src/lib/mappings.test.ts`
Expected: PASS, 5 tests.

- [ ] **Step 5: Commit**

```bash
git add src/lib/mappings.ts src/lib/mappings.test.ts
git commit -m "feat: nepali unicode mapping tables"
```

---

### Task 3: Transliteration engine

**Files:**
- Create: `src/lib/transliterate.ts`
- Test: `src/lib/transliterate.test.ts`

**Interfaces:**
- Consumes: `CONSONANTS`, `VOWELS_INDEP`, `VOWELS_MATRA`, `SPECIALS`, `HALANTA` from `./mappings`.
- Produces: `transliterate(input: string): string`.

Algorithm: scan left to right. At each position try, in order, the longest matching key from SPECIALS, then CONSONANTS, then VOWELS. Track `prevConsonant` (was the last emitted token a consonant carrying a pending inherent schwa). A consonant emits its glyph and sets `prevConsonant = true`, prepending `HALANTA` first if the previous token was also a consonant (conjunct). A vowel emits its matra form when `prevConsonant` is true (matra for `a` is `""`, giving the bare consonant), else its independent form, and clears `prevConsonant`. Specials and unmapped characters clear `prevConsonant`.

- [ ] **Step 1: Write the failing test `src/lib/transliterate.test.ts`**

```ts
import { test, expect } from "bun:test";
import { transliterate } from "./transliterate";

const cases: [string, string][] = [
  ["namaste", "नमस्ते"],
  ["nepal", "नेपाल"],
  ["ma ghar jaanchhu", "म घर जान्छु"],
  ["kitab", "किताब"],
  ["ghar", "घर"],
  ["kt", "क्त"],
  ["ksha", "क्ष"],
  ["Ta", "ट"],
  ["ta", "त"],
  ["chha", "छ"],
  ["kha", "ख"],
  ["a*", "अं"],
  ["a**", "अँ"],
  ["k\\", "क्"],
  ["(2025)", "(2025)"],
];

for (const [roman, deva] of cases) {
  test(`transliterate ${roman}`, () => {
    expect(transliterate(roman)).toBe(deva);
  });
}

test("empty input returns empty", () => {
  expect(transliterate("")).toBe("");
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test src/lib/transliterate.test.ts`
Expected: FAIL — cannot resolve `./transliterate`.

- [ ] **Step 3: Create `src/lib/transliterate.ts`**

```ts
import { CONSONANTS, VOWELS_INDEP, VOWELS_MATRA, SPECIALS, HALANTA } from "./mappings";

const byLenDesc = (keys: string[]): string[] => [...keys].sort((a, b) => b.length - a.length);

const CONSONANT_KEYS: string[] = byLenDesc(Object.keys(CONSONANTS));
const VOWEL_KEYS: string[] = byLenDesc(Object.keys(VOWELS_INDEP));
const SPECIAL_KEYS: string[] = byLenDesc(Object.keys(SPECIALS));

const matchAt = (text: string, pos: number, keys: string[]): string | null => {
  for (const key of keys) {
    if (text.startsWith(key, pos)) return key;
  }
  return null;
};

export const transliterate = (input: string): string => {
  let out: string = "";
  let i: number = 0;
  let prevConsonant: boolean = false;

  while (i < input.length) {
    const special: string | null = matchAt(input, i, SPECIAL_KEYS);
    if (special !== null) {
      out += SPECIALS[special];
      i += special.length;
      prevConsonant = false;
      continue;
    }

    const cons: string | null = matchAt(input, i, CONSONANT_KEYS);
    if (cons !== null) {
      if (prevConsonant) out += HALANTA;
      out += CONSONANTS[cons];
      i += cons.length;
      prevConsonant = true;
      continue;
    }

    const vowel: string | null = matchAt(input, i, VOWEL_KEYS);
    if (vowel !== null) {
      out += prevConsonant ? VOWELS_MATRA[vowel] : VOWELS_INDEP[vowel];
      i += vowel.length;
      prevConsonant = false;
      continue;
    }

    out += input[i];
    i += 1;
    prevConsonant = false;
  }

  return out;
};
```

- [ ] **Step 4: Run test to verify it passes**

Run: `bun test`
Expected: PASS — all 17 transliterate tests + Task 2 tests green.

- [ ] **Step 5: Commit**

```bash
git add src/lib/transliterate.ts src/lib/transliterate.test.ts
git commit -m "feat: deterministic romanized-nepali to devanagari engine"
```

---

### Task 4: Raycast Form command + cheatsheet

**Files:**
- Create: `src/index.tsx`
- Create: `assets/command-icon.png`
- Modify: `package.json` (add `@raycast/api` + React runtime deps)

**Interfaces:**
- Consumes: `transliterate` from `./lib/transliterate`.
- Produces: default-exported Raycast command component. No exports consumed by other tasks.

This task has no automated test — Raycast UI runs only inside the Raycast app. It is verified manually by the user via `ray develop`. (Per user workflow: do NOT auto-run the dev server; ask the user to check.)

- [ ] **Step 1: Install Raycast runtime dependencies**

Run: `bun add @raycast/api react react-dom`
Expected: adds `@raycast/api`, `react`, `react-dom` to `dependencies` in `package.json`.

- [ ] **Step 2: Create the command icon `assets/command-icon.png`**

Run (requires ImageMagick; if `magick` is unavailable, drop any 512×512 PNG at this path):

```bash
mkdir -p assets
magick -size 512x512 xc:'#3c3c44' -gravity center -fill white -pointsize 300 -annotate 0 'न' assets/command-icon.png
```

Expected: `assets/command-icon.png` exists, 512×512.

- [ ] **Step 3: Create `src/index.tsx`**

```tsx
import { Form, ActionPanel, Action, Detail } from "@raycast/api";
import { useState } from "react";
import { transliterate } from "./lib/transliterate";

const CHEATSHEET: string = `# Nepali Type — Cheatsheet

Type Nepali by sound. The \`a\` after a consonant is automatic.

## Vowels
\`a aa i ee u oo e ai o au\` → अ आ इ ई उ ऊ ए ऐ ओ औ

## Consonants
- Aspirated add \`h\`: \`kha gha chha jha tha dha pha bha\`
- Retroflex use CAPITALS: \`Ta Tha Da Dha Na\` → ट ठ ड ढ ण
- Dental are lowercase: \`ta tha da dha na\` → त थ द ध न

## Special keys
- \`*\` → ं (anusvara)
- \`**\` → ँ (chandrabindu)
- \`\\\\\` → ् (halanta / force conjunct)
- \`.\` → ।

## Examples
- \`namaste\` → नमस्ते
- \`ma ghar jaanchhu\` → म घर जान्छु
`;

export default function Command() {
  const [input, setInput] = useState<string>("");
  const output: string = transliterate(input);

  return (
    <Form
      actions={
        <ActionPanel>
          {output.length > 0 ? (
            <>
              <Action.Paste content={output} title="Paste Devanagari" />
              <Action.CopyToClipboard
                content={output}
                title="Copy Devanagari"
                shortcut={{ modifiers: ["cmd"], key: "enter" }}
              />
            </>
          ) : null}
          <Action.Push title="Show Cheatsheet" target={<Detail markdown={CHEATSHEET} />} />
        </ActionPanel>
      }
    >
      <Form.TextArea
        id="input"
        title="Romanized"
        placeholder="namaste"
        value={input}
        onChange={setInput}
        autoFocus
      />
      <Form.Description title="Devanagari" text={output.length > 0 ? output : "…"} />
    </Form>
  );
}
```

- [ ] **Step 4: Type-check and lint**

Run: `bunx tsc --noEmit && bun run lint`
Expected: no type errors. `ray lint` may report nothing or auto-fixable style only.

- [ ] **Step 5: Ask the user to verify in Raycast**

Do NOT start the dev server yourself. Tell the user:
> Run `bun run dev` in this folder, open the "Type in Nepali" command in Raycast, type `namaste`, confirm the preview shows नमस्ते, then Enter to paste into another app and Cmd+Enter to copy.

Wait for the user to confirm before committing.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat: nepali type form command with live preview and cheatsheet"
```

---

## Notes for the implementer

- Run all tests from the project root with `bun test`.
- The engine is the source of truth; if a golden case is wrong, fix the mapping or algorithm, never hardcode the test.
- Devanagari is combining-character sensitive — when adding cases, paste real Unicode, do not reconstruct glyphs by hand.
