/** Helpers de validação reutilizados pelos models. */
export const isNonEmptyString = (v) => typeof v === 'string' && v.trim().length > 0;
export const isHexColor = (v) => typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v);
export const isNonNegativeNumber = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
export const isPositiveInt = (v) => Number.isInteger(v) && v > 0;
