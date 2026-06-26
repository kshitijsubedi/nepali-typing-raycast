import { test, expect } from "bun:test";
import { fetchCandidates } from "./google";

test("live: nepal returns नेपाल as the top candidate", async () => {
  const candidates: string[] = await fetchCandidates("nepal");
  expect(candidates[0]).toBe("नेपाल");
}, 10000);
