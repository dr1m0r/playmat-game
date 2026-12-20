/** Tiny DOM helpers (no UI framework). */

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string> = {},
  html = '',
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  if (html) el.innerHTML = html;
  return el;
}

export function clear(el: Element): void {
  while (el.firstChild) el.removeChild(el.firstChild);
}

/** Restart a one-shot WAAPI animation; ignores browsers without it. */
export function animate(el: Element, frames: Keyframe[], options: KeyframeAnimationOptions): Animation | undefined {
  return typeof el.animate === 'function' ? el.animate(frames, options) : undefined;
}
