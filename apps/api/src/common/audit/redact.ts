const SECRET_KEY = /password|secret|token/i;
const MAX_TEXT_LENGTH = 500;

/** A copy that is safe to keep: no secrets, and no essays. */
export function redact(value: unknown): unknown {
  if (typeof value === 'string' && value.length > MAX_TEXT_LENGTH) {
    return `${value.slice(0, MAX_TEXT_LENGTH)}…`;
  }
  if (Array.isArray(value)) {
    return value.map(redact);
  }
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [
        key,
        SECRET_KEY.test(key) ? '[hidden]' : redact(entry),
      ]),
    );
  }
  return value;
}
