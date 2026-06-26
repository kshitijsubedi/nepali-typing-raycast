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
