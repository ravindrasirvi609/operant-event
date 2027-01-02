/**
 * Headers only carry Latin letters, so other names travel percent-encoded;
 * browsers prefer that one.
 */
export function contentDisposition(
  type: 'attachment' | 'inline',
  fileName: string,
): string {
  const plain = fileName.replace(/[^\x20-\x7e]|["\\]/g, '_');
  const encoded = encodeURIComponent(fileName).replace(
    /['()*]/g,
    (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return `${type}; filename="${plain}"; filename*=UTF-8''${encoded}`;
}
