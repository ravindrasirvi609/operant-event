/** What is wrong with each field; empty when the form can be sent. */
export type Errors<Key extends string> = Partial<Record<Key, string>>;

export const hasErrors = (errors: object) => Object.values(errors).some(Boolean);

export const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

/** Undefined instead of an empty answer, which the API would try to check. */
export const optional = (value: string) => value.trim() || undefined;
