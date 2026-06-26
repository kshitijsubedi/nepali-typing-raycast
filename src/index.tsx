import { Form, ActionPanel, Action, Detail, getPreferenceValues, showToast, Toast } from "@raycast/api";
import { useEffect, useRef, useState } from "react";
import { transliterate } from "./lib/transliterate";
import { fetchCandidates, fetchTransliteration } from "./lib/google";

interface Preferences {
  useOnline: boolean;
}

const CHEATSHEET: string = `# Nepali Typing — Cheatsheet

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
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const requestId = useRef<number>(0);

  useEffect(() => {
    const deterministic: string = transliterate(input);
    setCandidates(deterministic.length > 0 ? [deterministic] : []);
    setSelected(deterministic);
    setSource("offline");

    const id: number = requestId.current + 1;
    requestId.current = id;

    if (!useOnline || input.trim().length === 0) {
      setIsLoading(false);
      return;
    }

    const isSingleToken: boolean = !/[,;\n]/.test(input.trim());
    setIsLoading(true);

    const timer: ReturnType<typeof setTimeout> = setTimeout(() => {
      const request: Promise<string[]> = isSingleToken
        ? fetchCandidates(input)
        : fetchTransliteration(input).then((combined: string): string[] => [combined]);

      request
        .then((online: string[]) => {
          if (requestId.current !== id) {
            return;
          }
          if (online.length === 0) {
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
        })
        .finally(() => {
          if (requestId.current !== id) {
            return;
          }
          setIsLoading(false);
        });
    }, DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [input, useOnline]);

  const modeLabel: string = isLoading
    ? "Checking online…"
    : source === "online"
      ? "Online (Highly accurate)"
      : "Offline (Less accurate)";

  return (
    <Form
      isLoading={isLoading}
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
      <Form.Description title="Devanagari" text={selected.length > 0 ? selected : "…"} />
      <Form.Separator />
      <Form.Description title="Mode" text={modeLabel} />
    </Form>
  );
}
