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
- \`/\` → separator (breaks a conjunct, then disappears)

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
      <Form.Description title="Devanagari" text={output.length > 0 ? output : "…"} />
    </Form>
  );
}
