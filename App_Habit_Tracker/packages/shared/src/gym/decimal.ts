// Number fields in the gym accept a comma or a dot, since the Spanish iOS keyboard types
// "22,5". Thousands separators are rejected rather than guessed: "1.234,5" is null.
const DECIMAL = /^\d+(?:[.,]\d+)?$/;

export function parseDecimalInput(text: string): number | null {
  const trimmed = text.trim();
  if (!DECIMAL.test(trimmed)) return null;
  return Number(trimmed.replace(',', '.'));
}
