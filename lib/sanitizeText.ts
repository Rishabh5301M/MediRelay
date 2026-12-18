/**
 * Repairs legacy Windows-1252 / UTF-8 mojibake artifacts on strings
 * loaded from Supabase or external inputs without altering clean text.
 * Uses pure ASCII Unicode escapes so Windows editors cannot corrupt this file.
 */
export function sanitizeDisplayText(text?: string | null): string {
  if (!text) return '';
  return text
    .replace(/\u00e2\u20ac\u00a2/g, '\u2022')
    .replace(/\u00e2\u20ac\u201d/g, '\u2014')
    .replace(/\u00e2\u20ac\u201c/g, '\u2013')
    .replace(/\u00e2\u20ac"/g, '-')
    .replace(/\u00e2\u2020\u2019/g, '->')
    .replace(/\u00e2\u2020\u201d/g, '<->')
    .replace(/\u00e2\u0153\u201c|\u00e2\u0153\u2026/g, '\u2713')
    .replace(/\u00e2\u0153\u2014|\u00e2\u0153\u2013/g, '\u2717')
    .replace(/\u00e2\u02dc\u2026/g, '\u2605')
    .replace(/\u00e2\u2030\u00a4/g, '<=')
    .replace(/\u00e2\u2030\u00a5/g, '>=')
    .replace(/\u00e2\u20ac\u2122|\u00e2\u20ac\u2018/g, "'")
    .replace(/\u00e2\u20ac\u0153|\u00e2\u20ac\u009d/g, '"')
    .replace(/\u00e2\u20ac\u00a6/g, '...')
    .replace(/\u00c2\u00b7/g, '\u2022')
    .replace(/\u00e2\u0161\u00a0(?:\u00ef\u00b8\u008f)?|\u00e2\u0161/g, '!')
    .replace(/\u00f0\u0178[\u0080-\u02ff]{1,3}|\u00ef\u00b8[\u0080-\u00ff]?|\ufffd/g, '')
    .replace(/\u00c2(?=\s|$)/g, '')
    .replace(/\u00c2/g, '');
}

export function sanitizeNullableText(text?: string | null): string | null {
  if (text == null) return null;
  return sanitizeDisplayText(text);
}
