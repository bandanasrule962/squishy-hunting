export const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
export const pick = (list) => list[Math.floor(Math.random() * list.length)];

export function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
