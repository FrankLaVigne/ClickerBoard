/** Deterministic 0..1 noise per grid position (stable stagger jitter). */
export const hash01 = (r: number, c: number) => {
  const x = Math.sin(r * 127.1 + c * 311.7) * 43758.5453
  return x - Math.floor(x)
}
