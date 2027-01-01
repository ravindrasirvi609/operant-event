import { pickPdf } from '@/api/files';
import type { FormField } from '@/api/types';
import { Choices } from '@/components/choices';
import { DateField } from '@/components/date-field';
import { TextField } from '@/components/field';
import { FileField } from '@/components/file-field';
import { SelectField } from '@/components/select-field';
import type { Answer } from '@/lib/abstract-form';

const options = ({ optionsJson }: FormField) => (optionsJson ?? []).map((value) => ({ value, label: value }));

/** One question of the organizer's form. */
export function FormFieldInput({
  field,
  answer,
  error,
  onChange,
  onBusy,
}: {
  field: FormField;
  answer: Answer;
  error?: string;
  onChange(answer: Answer): void;
  onBusy(busy: boolean): void;
}) {
  const label = field.isRequired ? field.label : `${field.label} (optional)`;
  const text = typeof answer === 'string' ? answer : '';
  const common = { label, error };
  switch (field.fieldType) {
    case 'AUTHOR_BLOCK':
      return null;
    case 'LONG_TEXT':
    case 'RICH_TEXT':
      return <TextField {...common} multiline value={text} onChangeText={onChange} />;
    case 'NUMBER':
      return <TextField {...common} keyboardType="decimal-pad" value={text} onChangeText={onChange} />;
    case 'URL':
      return (
        <TextField
          {...common}
          keyboardType="url"
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="https://"
          value={text}
          onChangeText={onChange}
        />
      );
    case 'DATE':
      return <DateField {...common} value={text || undefined} onChange={onChange} />;
    case 'SELECT':
      return (
        <SelectField {...common} options={options(field)} value={text || undefined} onChange={onChange} />
      );
    case 'RADIO':
      return <Choices {...common} options={options(field)} selected={[text]} onToggle={onChange} />;
    case 'MULTI_SELECT': {
      const selected = Array.isArray(answer) ? answer : [];
      return (
        <Choices
          {...common}
          multiple
          options={options(field)}
          selected={selected}
          onToggle={(value) =>
            onChange(
              selected.includes(value) ? selected.filter((other) => other !== value) : [...selected, value],
            )
          }
        />
      );
    }
    case 'CHECKBOX':
      return (
        <Choices
          {...common}
          multiple
          options={[{ value: 'yes', label: 'Yes' }]}
          selected={answer === true ? ['yes'] : []}
          onToggle={() => onChange(answer !== true)}
        />
      );
    case 'FILE':
      return (
        <FileField
          {...common}
          hint="A PDF, up to 5 MB."
          uploaded={Boolean(text)}
          onChange={onChange}
          onBusy={onBusy}
          pickers={[{ title: 'Choose a PDF', pick: pickPdf }]}
        />
      );
    default:
      return <TextField {...common} value={text} onChangeText={onChange} />;
  }
}
