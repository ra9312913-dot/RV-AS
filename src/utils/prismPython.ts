import Prism from 'prismjs';
import 'prismjs/components/prism-python';

export type PrismNode = string | Prism.Token;

export function tokenizePython(code: string): PrismNode[] {
  const grammar = Prism.languages.python;
  if (!grammar) return [code];
  return Prism.tokenize(code, grammar);
}

export function getPythonTokenClass(type: string): string {
  switch (type) {
    case 'comment':
      return 'text-[#74746f] dark:text-[#8d8d89] italic';
    case 'keyword':
      return 'text-[#d9480f] dark:text-[#ff8c42] font-semibold';
    case 'builtin':
    case 'class-name':
      return 'text-[#0284c7] dark:text-[#38bdf8] font-medium';
    case 'boolean':
    case 'number':
      return 'text-[#c2410c] dark:text-[#fb923c]';
    case 'string':
    case 'char':
    case 'triple-quoted-string':
    case 'string-interpolation':
      return 'text-[#0f766e] dark:text-[#34d399]';
    case 'function':
    case 'decorator':
      return 'text-[#1d4ed8] dark:text-[#60a5fa] font-medium';
    case 'operator':
      return 'text-[#b45309] dark:text-[#fbbf24]';
    case 'punctuation':
      return 'text-[var(--mute)]';
    case 'interpolation':
      return 'text-[var(--ink)]';
    default:
      return 'text-[var(--ink)]';
  }
}
