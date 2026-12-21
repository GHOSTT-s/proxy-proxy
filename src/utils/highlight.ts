import React from 'react';

export type CodeLanguage = 'python' | 'json' | 'markdown' | 'shell';

interface Token {
  text: string;
  className: string;
}

const PY_KEYWORDS = new Set([
  'import',
  'from',
  'as',
  'def',
  'async',
  'await',
  'class',
  'return',
  'if',
  'elif',
  'else',
  'for',
  'in',
  'while',
  'try',
  'except',
  'finally',
  'with',
  'raise',
  'pass',
  'break',
  'continue',
  'and',
  'or',
  'not',
  'is',
  'None',
  'True',
  'False',
  'lambda',
  'yield',
]);

const PY_BUILTINS = new Set([
  'str',
  'int',
  'float',
  'bool',
  'bytes',
  'list',
  'dict',
  'tuple',
  'set',
  'len',
  'range',
  'print',
  'isinstance',
  'enumerate',
  'zip',
  'ValueError',
  'RuntimeError',
  'OSError',
  'Exception',
  'asyncio',
]);

function tokenizePythonLine(line: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < line.length) {
    const ch = line[i];

    // Comment
    if (ch === '#') {
      tokens.push({ text: line.slice(i), className: 'text-[#64748B] italic' });
      break;
    }

    // String (single or double quotes, including f/b/r prefix)
    if (
      (ch === 'f' || ch === 'b' || ch === 'r') &&
      (line[i + 1] === '"' || line[i + 1] === "'")
    ) {
      const quote = line[i + 1];
      const triple = line.slice(i + 1, i + 4) === quote.repeat(3);
      let j = i + (triple ? 4 : 2);
      while (j < line.length) {
        if (!triple && line[j] === '\\') {
          j += 2;
          continue;
        }
        if (triple && line.slice(j, j + 3) === quote.repeat(3)) {
          j += 3;
          break;
        }
        if (!triple && line[j] === quote) {
          j += 1;
          break;
        }
        j += 1;
      }
      tokens.push({ text: line.slice(i, j), className: 'text-[#86EFAC]' });
      i = j;
      continue;
    }

    if (ch === '"' || ch === "'") {
      const quote = ch;
      const triple = line.slice(i, i + 3) === quote.repeat(3);
      let j = i + (triple ? 3 : 1);
      while (j < line.length) {
        if (!triple && line[j] === '\\') {
          j += 2;
          continue;
        }
        if (triple && line.slice(j, j + 3) === quote.repeat(3)) {
          j += 3;
          break;
        }
        if (!triple && line[j] === quote) {
          j += 1;
          break;
        }
        j += 1;
      }
      tokens.push({ text: line.slice(i, j), className: 'text-[#86EFAC]' });
      i = j;
      continue;
    }

    // Decorator
    if (ch === '@' && (i === 0 || /\s/.test(line[i - 1]))) {
      let j = i + 1;
      while (j < line.length && /[\w.]/.test(line[j])) j += 1;
      tokens.push({ text: line.slice(i, j), className: 'text-[#FCD34D]' });
      i = j;
      continue;
    }

    // Numbers (including hex)
    if (/\d/.test(ch) && (i === 0 || !/\w/.test(line[i - 1]))) {
      let j = i + 1;
      while (j < line.length && /[\dxXa-fA-F_.]/.test(line[j])) j += 1;
      tokens.push({ text: line.slice(i, j), className: 'text-[#FDBA74]' });
      i = j;
      continue;
    }

    // Identifiers & keywords
    if (/[A-Za-z_]/.test(ch)) {
      let j = i + 1;
      while (j < line.length && /[\w]/.test(line[j])) j += 1;
      const word = line.slice(i, j);
      if (PY_KEYWORDS.has(word)) {
        tokens.push({ text: word, className: 'text-[#38BDF8]' });
      } else if (PY_BUILTINS.has(word)) {
        tokens.push({ text: word, className: 'text-[#67E8F9]' });
      } else if (line[j] === '(') {
        tokens.push({ text: word, className: 'text-[#E2E8F0]' });
      } else {
        tokens.push({ text: word, className: 'text-[#CBD5E1]' });
      }
      i = j;
      continue;
    }

    tokens.push({ text: ch, className: 'text-[#94A3B8]' });
    i += 1;
  }

  return tokens;
}

function tokenizeJsonLine(line: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < line.length) {
    const ch = line[i];

    if (ch === '"') {
      let j = i + 1;
      while (j < line.length) {
        if (line[j] === '\\') {
          j += 2;
          continue;
        }
        if (line[j] === '"') {
          j += 1;
          break;
        }
        j += 1;
      }
      const rest = line.slice(j).trimStart();
      const isKey = rest.startsWith(':');
      tokens.push({
        text: line.slice(i, j),
        className: isKey ? 'text-[#38BDF8]' : 'text-[#86EFAC]',
      });
      i = j;
      continue;
    }

    if (/\d/.test(ch) || (ch === '-' && /\d/.test(line[i + 1] ?? ''))) {
      let j = i + 1;
      while (j < line.length && /[\d.]/.test(line[j])) j += 1;
      tokens.push({ text: line.slice(i, j), className: 'text-[#FDBA74]' });
      i = j;
      continue;
    }

    if (/[a-z]/.test(ch)) {
      let j = i + 1;
      while (j < line.length && /[a-z]/.test(line[j])) j += 1;
      const word = line.slice(i, j);
      if (word === 'true' || word === 'false' || word === 'null') {
        tokens.push({ text: word, className: 'text-[#FCD34D]' });
      } else {
        tokens.push({ text: word, className: 'text-[#CBD5E1]' });
      }
      i = j;
      continue;
    }

    tokens.push({ text: ch, className: 'text-[#64748B]' });
    i += 1;
  }

  return tokens;
}

function tokenizeMarkdownLine(line: string): Token[] {
  if (/^#{1,6}\s/.test(line)) {
    return [{ text: line, className: 'text-[#38BDF8] font-semibold' }];
  }
  if (/^```/.test(line)) {
    return [{ text: line, className: 'text-[#64748B]' }];
  }
  if (/^\s*[-*]\s/.test(line)) {
    return [{ text: line, className: 'text-[#CBD5E1]' }];
  }
  if (/^\s*>\s/.test(line)) {
    return [{ text: line, className: 'text-[#FCD34D]' }];
  }
  return [{ text: line, className: 'text-[#CBD5E1]' }];
}

function tokenizeShellLine(line: string): Token[] {
  if (line.trimStart().startsWith('#')) {
    return [{ text: line, className: 'text-[#64748B] italic' }];
  }
  const parts = line.split(/(\s+)/);
  let seenCmd = false;
  return parts.map((part) => {
    if (/^\s+$/.test(part)) {
      return { text: part, className: '' };
    }
    if (!seenCmd) {
      seenCmd = true;
      return { text: part, className: 'text-[#38BDF8]' };
    }
    if (part.startsWith('-')) {
      return { text: part, className: 'text-[#FCD34D]' };
    }
    if (part.startsWith('"') || part.startsWith("'") || part.includes('://')) {
      return { text: part, className: 'text-[#86EFAC]' };
    }
    return { text: part, className: 'text-[#E2E8F0]' };
  });
}

export function highlightLine(line: string, language: CodeLanguage): React.ReactNode {
  if (!line) return '\u00A0';
  let tokens: Token[];
  switch (language) {
    case 'python':
      tokens = tokenizePythonLine(line);
      break;
    case 'json':
      tokens = tokenizeJsonLine(line);
      break;
    case 'markdown':
      tokens = tokenizeMarkdownLine(line);
      break;
    case 'shell':
      tokens = tokenizeShellLine(line);
      break;
  }
  return tokens.map((token, idx) =>
    token.className
      ? React.createElement('span', { key: idx, className: token.className }, token.text)
      : React.createElement(React.Fragment, { key: idx }, token.text)
  );
}
