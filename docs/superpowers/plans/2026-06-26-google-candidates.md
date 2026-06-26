# Google Candidates Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Make `nepal` → नेपाल "just work" by adding online Google Input Tools candidates with a dropdown of alternates, falling back to the deterministic engine offline.

**Architecture:** A new pure parser + a network client (`src/lib/google.ts`) call `inputtools.google.com`. `src/index.tsx` shows the deterministic result instantly, then debounced-replaces it with Google's ranked candidates and a `Form.Dropdown` to pick an alternate. A preference toggles online mode.

**Tech Stack:** TypeScript, React, `@raycast/api`, global `fetch` (Bun/Raycast Node 18+), `bun test`.

## Global Constraints

- Engine files (`src/lib/*.ts`) MUST NOT import React or `@raycast/api`.
- Endpoint: `https://inputtools.google.com/request?text=<roman>&itc=ne-t-i0-und&num=5&cp=0&cs=1&ie=utf-8&oe=utf-8` (GET, no auth).
- Candidates are at `json[1][0][1]` (string[], best-first). Status `json[0]` must equal `"SUCCESS"`.
- The deterministic-fallback path is the explicit, intended design — but failures must be VISIBLE (the preview label shows `(offline)`), never silently swallowed.
- Strict TS, explicit types, no `any`, no default parameter values.
- `transliterate(input: string): string` already exists in `src/lib/transliterate.ts`.

---

### Task 1: Google response parser (pure)

**Files:**
- Create: `src/lib/google.ts`
- Test: `src/lib/google.test.ts`

**Interfaces:**
- Produces:
  - `type InputToolsResponse = [string, [string, string[], unknown[], { candidate_type: number[] }][]]`
  - `parseInputToolsResponse(raw: unknown): string[]` — returns candidates best-first; throws `Error` if status is not `"SUCCESS"`, the shape is wrong, or there are zero candidates.

- [ ] **Step 1: Write the failing test `src/lib/google.test.ts`**

```ts
import { test, expect } from "bun:test";
import { parseInputToolsResponse } from "./google";

test("parses ranked candidates from a SUCCESS response", () => {
  const raw = ["SUCCESS", [["nepal", ["नेपाल", "नेपल", "नपाल"], [], { candidate_type: [0, 0, 0] }]]];
  expect(parseInputToolsResponse(raw)).toEqual(["नेपाल", "नेपल", "नपाल"]);
});

test("multi-word returns the single combined candidate", () => {
  const raw = ["SUCCESS", [["ma ghar janchhu", ["मा घर जान्छु"], [], { candidate_type: [0] }]]];
  expect(parseInputToolsResponse(raw)).toEqual(["मा घर जान्छु"]);
});

test("throws on non-SUCCESS status", () => {
  expect(() => parseInputToolsResponse(["ERROR", []])).toThrow();
});

test("throws on empty candidate list", () => {
  expect(() => parseInputToolsResponse(["SUCCESS", [["x", [], [], { candidate_type: [] }]]])).toThrow();
});

test("throws on malformed shape", () => {
  expect(() => parseInputToolsResponse({ nope: true })).toThrow();
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test src/lib/google.test.ts`
Expected: FAIL — cannot resolve `./google`.

- [ ] **Step 3: Create `src/lib/google.ts` (parser only for now)**

```ts
export type InputToolsResult = [string, string[], unknown[], { candidate_type: number[] }];
export type InputToolsResponse = [string, InputToolsResult[]];

export const parseInputToolsResponse = (raw: unknown): string[] => {
  if (!Array.isArray(raw) || raw.length < 2) {
    throw new Error(`inputtools: malformed response: ${JSON.stringify(raw)?.slice(0, 200)}`);
  }
  const status: unknown = raw[0];
  if (status !== "SUCCESS") {
    throw new Error(`inputtools: status ${String(status)}`);
  }
  const results: unknown = raw[1];
  const candidates: unknown = Array.isArray(results) ? (results[0] as unknown[] | undefined)?.[1] : undefined;
  if (!Array.isArray(candidates) || candidates.length === 0) {
    throw new Error("inputtools: no candidates in response");
  }
  return candidates as string[];
};
```

- [ ] **Step 4: Run test to verify it passes**

Run: `bun test src/lib/google.test.ts`
Expected: PASS, 5 tests.

- [ ] **Step 5: Commit**

```bash
git add src/lib/google.ts src/lib/google.test.ts
git commit -m "feat: google inputtools response parser"
```

---

### Task 2: Google network client + live smoke test

**Files:**
- Modify: `src/lib/google.ts`
- Test: `src/lib/google.live.test.ts`

**Interfaces:**
- Consumes: `parseInputToolsResponse` (same file).
- Produces: `fetchCandidates(text: string): Promise<string[]>` — URL-encodes `text`, GETs the endpoint, parses, returns candidates best-first. Throws on HTTP error or parser error.

- [ ] **Step 1: Write the failing live test `src/lib/google.live.test.ts`**

This is a real network smoke test (per project rule: real calls over mocks). It hits the live endpoint.

```ts
import { test, expect } from "bun:test";
import { fetchCandidates } from "./google";

test("live: nepal returns नेपाल as the top candidate", async () => {
  const candidates: string[] = await fetchCandidates("nepal");
  expect(candidates[0]).toBe("नेपाल");
}, 10000);
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test src/lib/google.live.test.ts`
Expected: FAIL — `fetchCandidates` is not exported.

- [ ] **Step 3: Add `fetchCandidates` to `src/lib/google.ts`**

Append this export (keep the existing parser):

```ts
const ENDPOINT: string = "https://inputtools.google.com/request";

export const fetchCandidates = async (text: string): Promise<string[]> => {
  const url: string =
    `${ENDPOINT}?text=${encodeURIComponent(text)}` +
    `&itc=ne-t-i0-und&num=5&cp=0&cs=1&ie=utf-8&oe=utf-8`;
  const res: Response = await fetch(url);
  if (!res.ok) {
    throw new Error(`inputtools: HTTP ${res.status} for "${text}"`);
  }
  const data: unknown = await res.json();
  return parseInputToolsResponse(data);
};
```

- [ ] **Step 4: Run test to verify it passes**

Run: `bun test src/lib/google.live.test.ts`
Expected: PASS (requires network). If offline, note it; the parser tests in Task 1 cover logic without network.

- [ ] **Step 5: Run the full suite**

Run: `bun test`
Expected: all parser + engine tests pass; live test passes when online.

- [ ] **Step 6: Commit**

```bash
git add src/lib/google.ts src/lib/google.live.test.ts
git commit -m "feat: google inputtools network client + live smoke test"
```

---

### Task 3: Online preference in manifest

**Files:**
- Modify: `package.json`

**Interfaces:**
- Produces: a command preference `useOnline` (checkbox, default true), readable via `getPreferenceValues<Preferences>()` where Raycast generates `Preferences = { useOnline: boolean }`.

- [ ] **Step 1: Add the preference to the `index` command in `package.json`**

Inside the single command object in the `commands` array (the one with `"name": "index"`), add a `preferences` array:

```json
      "preferences": [
        {
          "name": "useOnline",
          "title": "Online Suggestions",
          "label": "Use Google suggestions when online",
          "description": "When on, fetch ranked Devanagari candidates from Google Input Tools. When off, use the offline deterministic engine only.",
          "type": "checkbox",
          "required": false,
          "default": true
        }
      ]
```

- [ ] **Step 2: Validate JSON**

Run: `python3 -c "import json; json.load(open('package.json')); print('ok')"`
Expected: `ok`.

- [ ] **Step 3: Commit**

```bash
git add package.json
git commit -m "feat: online-suggestions preference"
```

---

### Task 4: Wire candidates + dropdown into the Form

**Files:**
- Modify: `src/index.tsx`

**Interfaces:**
- Consumes: `transliterate` from `./lib/transliterate`, `fetchCandidates` from `./lib/google`, `getPreferenceValues` from `@raycast/api`.

Behavior:
- Instant: on every keystroke set the deterministic result as the sole candidate, `source = "offline"`.
- Debounced 350ms: if `useOnline` and input is non-empty, call `fetchCandidates(input)`. Use a monotonically increasing request id (a `useRef`) so only the latest response applies (drop stale responses). On success set `candidates`, `selected = candidates[0]`, `source = "online"`. On failure keep the deterministic candidate and `source = "offline"` (visible via the label; surface a `showToast` Failure once with the error message).
- `Form.Dropdown` (`id="candidate"`) lists `candidates`, `value = selected`, `onChange = setSelected`. Always ensure `selected` is one of `candidates`.
- `Form.Description` titled `Devanagari (online)` or `Devanagari (offline — deterministic)` showing `selected` (or `…` when empty).
- Actions (only when `selected` is non-empty): `Action.Paste content={selected}` primary; `Action.CopyToClipboard content={selected}` with `shortcut={{ modifiers: ["cmd","shift"], key: "c" }}`. Keep the existing `Action.Push` cheatsheet.

- [ ] **Step 1: Replace `src/index.tsx` with the candidate-aware version**

```tsx
import { Form, ActionPanel, Action, Detail, getPreferenceValues, showToast, Toast } from "@raycast/api";
import { useEffect, useRef, useState } from "react";
import { transliterate } from "./lib/transliterate";
import { fetchCandidates } from "./lib/google";

interface Preferences {
  useOnline: boolean;
}

const CHEATSHEET: string = `# Nepali Type — Cheatsheet

Type Nepali by sound. The \`a\` after a consonant is automatic.

## Vowels
\`a aa i ee u oo e ai o au\` → अ आ इ ई उ ऊ ए ऐ ओ औ
Long vowels need the double form: \`nepaal\` → नेपाल, \`kitaab\` → किताब.
With online suggestions on, common words like \`nepal\` resolve automatically.

## Consonants
- Aspirated add \`h\`: \`kha gha chha jha tha dha pha bha\`
- Retroflex use CAPITALS: \`Ta Tha Da Dha Na\` → ट ठ ड ढ ण
- Dental are lowercase: \`ta tha da dha na\` → त थ द ध न

## Special keys
- \`*\` → ं (anusvara)
- \`**\` → ँ (chandrabindu)
- \`\\\\\` → ् (halanta / force conjunct)
- \`.\` → ।
- \`/\` → separator (breaks a conjunct, then disappears)

## Examples
- \`namaste\` → नमस्ते
- \`ma ghar jaanchhu\` → म घर जान्छु
`;

const DEBOUNCE_MS: number = 350;

export default function Command() {
  const { useOnline } = getPreferenceValues<Preferences>();
  const [input, setInput] = useState<string>("");
  const [candidates, setCandidates] = useState<string[]>([]);
  const [selected, setSelected] = useState<string>("");
  const [source, setSource] = useState<"online" | "offline">("offline");
  const requestId = useRef<number>(0);

  useEffect(() => {
    const deterministic: string = transliterate(input);
    setCandidates(deterministic.length > 0 ? [deterministic] : []);
    setSelected(deterministic);
    setSource("offline");

    if (!useOnline || input.trim().length === 0) {
      return;
    }

    const id: number = requestId.current + 1;
    requestId.current = id;

    const timer: ReturnType<typeof setTimeout> = setTimeout(() => {
      fetchCandidates(input)
        .then((online: string[]) => {
          if (requestId.current !== id) {
            return;
          }
          setCandidates(online);
          setSelected(online[0]);
          setSource("online");
        })
        .catch((error: Error) => {
          if (requestId.current !== id) {
            return;
          }
          showToast({ style: Toast.Style.Failure, title: "Offline — using deterministic", message: error.message });
        });
    }, DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [input, useOnline]);

  const sourceLabel: string = source === "online" ? "Devanagari (online)" : "Devanagari (offline — deterministic)";

  return (
    <Form
      actions={
        <ActionPanel>
          {selected.length > 0 ? (
            <>
              <Action.Paste content={selected} title="Paste Devanagari" />
              <Action.CopyToClipboard
                content={selected}
                title="Copy Devanagari"
                shortcut={{ modifiers: ["cmd", "shift"], key: "c" }}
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
      {candidates.length > 1 ? (
        <Form.Dropdown id="candidate" title="Candidate" value={selected} onChange={setSelected}>
          {candidates.map((candidate: string, index: number) => (
            <Form.Dropdown.Item key={`${index}-${candidate}`} value={candidate} title={candidate} />
          ))}
        </Form.Dropdown>
      ) : null}
      <Form.Description title={sourceLabel} text={selected.length > 0 ? selected : "…"} />
    </Form>
  );
}
```

- [ ] **Step 2: Type-check and lint**

Run: `bunx tsc --noEmit && bun run lint`
Expected: no type errors.

- [ ] **Step 3: Run the full test suite**

Run: `bun test`
Expected: all pass (live test needs network).

- [ ] **Step 4: Ask the user to verify in Raycast**

Do NOT start the dev server. Tell the user:
> Reload "Type in Nepali", type `nepal` — after ~0.4s the preview should flip from नेपल to नेपाल and the Candidate dropdown should list alternates. Toggle the command's "Online Suggestions" preference off to confirm it falls back to the offline engine.

Wait for confirmation before committing.

- [ ] **Step 5: Commit**

```bash
git add src/index.tsx
git commit -m "feat: online candidates with alternate dropdown and offline fallback"
```

---

## Notes for the implementer

- Run all tests with `bun test` from the project root.
- Do not add `node-fetch`; `fetch` is global in Raycast's Node runtime.
- The live test depends on network; if it fails purely due to no connectivity, say so — do not delete it or convert it to a mock.
