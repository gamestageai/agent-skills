// Page text and error messages come from the game, so they could hold codes that
// rewrite a terminal. This takes control characters out of every string in a value.
export const plainText = (value) =>
  JSON.parse(JSON.stringify(value), (_, item) => (typeof item === 'string' ? item.replace(/[^\P{Cc}\n\t]/gu, '') : item))
