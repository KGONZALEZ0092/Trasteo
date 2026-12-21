// Color estable (0-5) para una etiqueta, según su nombre. Solo se usa en modo oscuro (dark-theme.css).
export function tagTone(tag: string): number {
  let h = 0;
  for (const ch of String(tag).toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h % 6;
}
