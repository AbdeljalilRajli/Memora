import { FOLDER_COLORS } from './lib';

// Each tag gets a stable colour from the folder palette, picked from its name.
export function tagColor(name) {
  let h = 0;
  const s = String(name || '');
  for (let i = 0; i < s.length; i += 1) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return FOLDER_COLORS[h % FOLDER_COLORS.length];
}
