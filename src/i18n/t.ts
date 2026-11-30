import en from "./en.json";
import ko from "./ko.json";

export type Params = Record<string, string | number>;
export type Language = "en" | "ko";

const DICTIONARIES: Record<Language, unknown> = { en, ko };
let current: Language = "en";

/** English is the default (ui-copy.md); the Korean toggle switches every string at once. */
export function setLanguage(language: Language): void {
  current = language;
}

export function getLanguage(): Language {
  return current;
}

function lookup(key: string): string | undefined {
  return lookupIn(DICTIONARIES[current], key) ?? (current === "en" ? undefined : lookupIn(en, key));
}

function lookupIn(dictionary: unknown, key: string): string | undefined {
  let node: unknown = dictionary;
  for (const part of key.split(".")) {
    if (typeof node !== "object" || node === null || !Object.hasOwn(node, part)) return undefined;
    node = (node as Record<string, unknown>)[part];
  }
  return typeof node === "string" ? node : undefined;
}

// Under Vitest a missing key is a test failure; in the app it shows the key instead of
// crashing the screen. `process` does not exist in the browser, hence the typeof guard.
const underVitest = () => typeof process !== "undefined" && Boolean(process.env?.VITEST);

/** Looks up a dotted key in en.json and replaces `{name}` placeholders from `params`. */
export function t(key: string, params: Params = {}): string {
  const text = lookup(key);
  if (text === undefined) {
    if (underVitest()) throw new Error(`Missing interface string: ${key}`);
    return key;
  }
  // A placeholder with no value in `params` stays as written, so the gap is visible.
  return text.replace(/\{(\w+)\}/g, (whole, name: string) =>
    Object.hasOwn(params, name) ? String(params[name]) : whole,
  );
}
