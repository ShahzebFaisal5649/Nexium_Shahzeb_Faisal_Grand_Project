export type Change = "same" | "moved" | "new";

/**
 * Marks each line of the tailored text against the original: "new" was not there,
 * "moved" was there but changed place, "same" kept its place in the sequence.
 */
export function compareLines(original: string, tailored: string): { line: string; change: Change }[] {
  const clean = (text: string) => text.split("\n").map((l) => l.trim().toLowerCase());
  const a = clean(original).filter(Boolean);
  const b = clean(tailored);
  // Longest common subsequence: the lines that did not move.
  const table = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      table[i]![j] = b[j] && a[i] === b[j] ? table[i + 1]![j + 1]! + 1 : Math.max(table[i + 1]![j]!, table[i]![j + 1]!);
    }
  }
  const kept = new Set<number>();
  for (let i = 0, j = 0; i < a.length && j < b.length; ) {
    if (b[j] && a[i] === b[j]) {
      kept.add(j);
      i++;
      j++;
    } else if (table[i + 1]![j]! >= table[i]![j + 1]!) i++;
    else j++;
  }
  const known = new Set(a);
  return tailored.split("\n").map((line, j) => ({
    line,
    change: !b[j] || kept.has(j) ? "same" : known.has(b[j]!) ? "moved" : "new",
  }));
}
