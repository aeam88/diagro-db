
const QUOTES = new Set(['"', "'", "`"]);

export function stripComments(source: string): string {
  let result = "";
  let quote: string | null = null;
  let i = 0;

  while (i < source.length) {
    const char = source[i];

    if (quote) {
      result += char;
      if (char === "\\" && i + 1 < source.length) {
        result += source[i + 1];
        i += 2;
        continue;
      }
      if (char === quote) quote = null;
      i += 1;
      continue;
    }

    if (QUOTES.has(char)) {
      quote = char;
      result += char;
      i += 1;
      continue;
    }

    if (char === "/" && source[i + 1] === "/") {
      while (i < source.length && source[i] !== "\n") {
        result += " ";
        i += 1;
      }
      continue;
    }

    if (char === "/" && source[i + 1] === "*") {
      result += "  ";
      i += 2;
      while (i < source.length && !(source[i] === "*" && source[i + 1] === "/")) {
        result += " ";
        i += 1;
      }
      if (i < source.length) {
        result += "  ";
        i += 2;
      }
      continue;
    }

    result += char;
    i += 1;
  }

  return result;
}

export function findMatching(
  source: string,
  openIndex: number,
  open: string,
  close: string,
): number {
  let depth = 0;
  let quote: string | null = null;

  for (let i = openIndex; i < source.length; i += 1) {
    const char = source[i];

    if (quote) {
      if (char === "\\") {
        i += 1;
      } else if (char === quote) {
        quote = null;
      }
      continue;
    }

    if (QUOTES.has(char)) {
      quote = char;
      continue;
    }

    if (char === open) depth += 1;
    else if (char === close) {
      depth -= 1;
      if (depth === 0) return i;
    }
  }

  return -1;
}

export function splitTopLevel(text: string, delimiter = ","): string[] {
  const parts: string[] = [];
  let depth = 0;
  let quote: string | null = null;
  let start = 0;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];

    if (quote) {
      if (char === "\\") {
        i += 1;
      } else if (char === quote) {
        quote = null;
      }
      continue;
    }

    if (QUOTES.has(char)) {
      quote = char;
      continue;
    }

    if (char === "(" || char === "[" || char === "{") depth += 1;
    else if (char === ")" || char === "]" || char === "}") depth -= 1;
    else if (char === delimiter && depth === 0) {
      parts.push(text.slice(start, i).trim());
      start = i + 1;
    }
  }

  const last = text.slice(start).trim();
  if (last) parts.push(last);
  return parts.filter(Boolean);
}

export function extractStringLiterals(text: string): string[] {
  const values: string[] = [];
  let i = 0;

  while (i < text.length) {
    const char = text[i];

    if (QUOTES.has(char)) {
      let value = "";
      i += 1;
      while (i < text.length && text[i] !== char) {
        if (text[i] === "\\") {
          const next = text[i + 1];
          if (next === "n") value += "\n";
          else if (next === "t") value += "\t";
          else value += next ?? "";
          i += 2;
          continue;
        }
        value += text[i];
        i += 1;
      }
      i += 1;
      values.push(value);
      continue;
    }

    i += 1;
  }

  return values;
}

export function netDepth(text: string): number {
  let depth = 0;
  let quote: string | null = null;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];

    if (quote) {
      if (char === "\\") i += 1;
      else if (char === quote) quote = null;
      continue;
    }

    if (QUOTES.has(char)) {
      quote = char;
      continue;
    }

    if (char === "(" || char === "[" || char === "{") depth += 1;
    else if (char === ")" || char === "]" || char === "}") depth -= 1;
  }

  return depth;
}

export interface CallMatch {
  start: number;
  openParen: number;
  end: number;
  args: string;
}

export function findCalls(
  source: string,
  callee: string,
  options: { depthZeroOnly?: boolean } = {},
): CallMatch[] {
  const depthZeroOnly = options.depthZeroOnly ?? true;
  const matches: CallMatch[] = [];
  let paren = 0;
  let bracket = 0;
  let brace = 0;
  let quote: string | null = null;
  let i = 0;

  while (i < source.length) {
    const char = source[i];

    if (quote) {
      if (char === "\\") i += 1;
      else if (char === quote) quote = null;
      i += 1;
      continue;
    }

    if (QUOTES.has(char)) {
      quote = char;
      i += 1;
      continue;
    }

    if (char === "(") {
      paren += 1;
      i += 1;
      continue;
    }
    if (char === ")") {
      paren = Math.max(0, paren - 1);
      i += 1;
      continue;
    }
    if (char === "[") {
      bracket += 1;
      i += 1;
      continue;
    }
    if (char === "]") {
      bracket = Math.max(0, bracket - 1);
      i += 1;
      continue;
    }
    if (char === "{") {
      brace += 1;
      i += 1;
      continue;
    }
    if (char === "}") {
      brace = Math.max(0, brace - 1);
      i += 1;
      continue;
    }

    if (source.startsWith(callee, i)) {
      const before = i > 0 ? source[i - 1] : "";
      const after = source[i + callee.length] ?? "";
      const atDepthZero = paren === 0 && bracket === 0 && brace === 0;

      if (
        !/[\w$]/.test(before) &&
        !/[\w$]/.test(after) &&
        (!depthZeroOnly || atDepthZero)
      ) {
        let cursor = i + callee.length;
        while (cursor < source.length && /\s/.test(source[cursor])) cursor += 1;

        if (source[cursor] === "(") {
          const close = findMatching(source, cursor, "(", ")");
          if (close !== -1) {
            matches.push({
              start: i,
              openParen: cursor,
              end: close,
              args: source.slice(cursor + 1, close),
            });
            i = close + 1;
            continue;
          }
        }
      }
    }

    i += 1;
  }

  return matches;
}

export function findAssignedName(
  source: string,
  callStart: number,
): string | null {
  const prefix = source.slice(0, callStart);
  const equals = prefix.lastIndexOf("=");
  if (equals === -1) return null;

  const beforeEquals = prefix.slice(0, equals);
  const declaration = beforeEquals.match(
    /(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?::[\s\S]*)?$/,
  );
  if (declaration) return declaration[1];

  const identifier = beforeEquals.match(/([A-Za-z_$][\w$]*)\s*$/);
  return identifier ? identifier[1] : null;
}

export function indexOfOutsideStrings(
  text: string,
  target: string,
  start = 0,
): number {
  let quote: string | null = null;

  for (let i = start; i < text.length; i += 1) {
    const char = text[i];

    if (quote) {
      if (char === "\\") i += 1;
      else if (char === quote) quote = null;
      continue;
    }

    if (QUOTES.has(char)) {
      quote = char;
      continue;
    }

    if (char === target) return i;
  }

  return -1;
}

export function parseOptionsObject(text: string): Record<string, string> {
  const open = indexOfOutsideStrings(text, "{");
  if (open === -1) return {};
  const close = findMatching(text, open, "{", "}");
  if (close === -1) return {};

  const result: Record<string, string> = {};
  for (const entry of splitTopLevel(text.slice(open + 1, close))) {
    const colon = entry.indexOf(":");
    if (colon === -1) continue;
    const key = entry
      .slice(0, colon)
      .trim()
      .replace(/^["'`]|["'`]$/g, "");
    const value = entry.slice(colon + 1).trim();
    if (key) result[key] = value;
  }
  return result;
}

export function unquoteOption(value: string | undefined): string | undefined {
  if (value == null) return undefined;
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

export function parseAttributeList(
  text: string,
): { name: string; args: string }[] {
  const attributes: { name: string; args: string }[] = [];
  let quote: string | null = null;
  let i = 0;

  while (i < text.length) {
    const char = text[i];

    if (quote) {
      if (char === "\\") i += 1;
      else if (char === quote) quote = null;
      i += 1;
      continue;
    }

    if (QUOTES.has(char)) {
      quote = char;
      i += 1;
      continue;
    }

    if (char === "@" && text[i + 1] !== "@") {
      let cursor = i + 1;
      while (cursor < text.length && /\w/.test(text[cursor])) cursor += 1;
      const name = text.slice(i + 1, cursor);

      if (name) {
        let argsEnd = cursor;
        let args = "";
        let look = cursor;
        while (look < text.length && /\s/.test(text[look])) look += 1;
        if (text[look] === "(") {
          const close = findMatching(text, look, "(", ")");
          if (close !== -1) {
            args = text.slice(look + 1, close);
            argsEnd = close + 1;
          }
        }
        attributes.push({ name, args });
        i = argsEnd;
        continue;
      }
    }

    i += 1;
  }

  return attributes;
}
