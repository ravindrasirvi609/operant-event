export const TITLE_TEMPLATE = '%s | Operant Event';

/**
 * The title for a layout.tsx that names a client page, which can't export one
 * itself. A plain string there would take the template away from the pages
 * below it.
 */
export function layoutTitle(title: string) {
  return { default: title, template: TITLE_TEMPLATE };
}
