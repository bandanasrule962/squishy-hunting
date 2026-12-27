// Small colour helpers. All colours are written like '#4fd6a8'.
const parts = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

// amount above 0 goes lighter, below 0 goes darker.
export function shade(hex, amount) {
  const to = amount > 0 ? 255 : 0;
  const t = Math.abs(amount);
  return '#' + parts(hex).map((c) => Math.round(c + (to - c) * t).toString(16).padStart(2, '0')).join('');
}

export function alpha(hex, a) {
  return `rgba(${parts(hex).join(',')},${a})`;
}

// t = 0 gives the first colour, t = 1 gives the second.
export function mix(from, to, t) {
  const b = parts(to);
  return '#' + parts(from).map((c, i) => Math.round(c + (b[i] - c) * t).toString(16).padStart(2, '0')).join('');
}
