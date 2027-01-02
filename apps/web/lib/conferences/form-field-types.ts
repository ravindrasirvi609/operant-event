/** Literal mirror of apps/api/src/conference-form-fields/abstract-form-validator.ts's FormFieldTypeName union. */
export const FORM_FIELD_TYPES = [
  'TEXT',
  'LONG_TEXT',
  'RICH_TEXT',
  'NUMBER',
  'DATE',
  'SELECT',
  'MULTI_SELECT',
  'RADIO',
  'CHECKBOX',
  'FILE',
  'URL',
  'AUTHOR_BLOCK',
] as const;

export type FormFieldType = (typeof FORM_FIELD_TYPES)[number];

export const FORM_FIELD_TYPE_LABELS: Record<FormFieldType, string> = {
  TEXT: 'Short text',
  LONG_TEXT: 'Long text',
  RICH_TEXT: 'Long text with formatting',
  NUMBER: 'Number',
  DATE: 'Date',
  SELECT: 'Choose one from a list',
  MULTI_SELECT: 'Choose several',
  RADIO: 'Choose one',
  CHECKBOX: 'Tick box',
  FILE: 'PDF file',
  URL: 'Web address',
  AUTHOR_BLOCK: 'Authors and co-authors',
};

export const FORM_FIELD_STATUSES = ['ACTIVE', 'DISABLED'] as const;
export type FormFieldStatus = (typeof FORM_FIELD_STATUSES)[number];

export const FORM_FIELD_STATUS_LABELS: Record<FormFieldStatus, string> = {
  ACTIVE: 'In use',
  DISABLED: 'Turned off',
};

/** Types whose optionsJson is a list of choices the field validates against. */
export function fieldTypeHasOptions(type: FormFieldType): boolean {
  return type === 'SELECT' || type === 'MULTI_SELECT' || type === 'RADIO';
}
