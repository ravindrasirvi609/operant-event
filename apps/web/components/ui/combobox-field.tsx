'use client';

import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from '@/components/ui/combobox';
import { FormField } from '@/components/ui/form-field';

export interface Choice {
  value: string;
  label: string;
  /** A second line, which is searched as well. */
  detail?: string;
  disabled?: boolean;
}

interface ComboboxFieldProps {
  id: string;
  label: string;
  placeholder: string;
  emptyText: string;
  choices: Choice[];
  value: string;
  onValueChange: (value: string) => void;
  error?: string;
}

/** A labelled picker with search, for lists too long to scroll through. */
export function ComboboxField({
  id,
  label,
  placeholder,
  emptyText,
  choices,
  value,
  onValueChange,
  error,
}: ComboboxFieldProps) {
  return (
    <FormField label={label} htmlFor={id} error={error}>
      <Combobox
        items={choices}
        value={choices.find((choice) => choice.value === value) ?? null}
        onValueChange={(choice: Choice | null) => onValueChange(choice?.value ?? '')}
        isItemEqualToValue={(a: Choice, b: Choice) => a.value === b.value}
        filter={(choice: Choice, query: string) =>
          `${choice.label} ${choice.detail ?? ''}`.toLowerCase().includes(query.trim().toLowerCase())
        }
      >
        <ComboboxInput
          id={id}
          className="w-full"
          placeholder={placeholder}
          aria-invalid={Boolean(error)}
          showClear={Boolean(value)}
        />
        <ComboboxContent>
          <ComboboxEmpty>{emptyText}</ComboboxEmpty>
          <ComboboxList>
            {(choice: Choice) => (
              <ComboboxItem key={choice.value} value={choice} disabled={choice.disabled}>
                <span className="min-w-0">
                  <span className="block break-words">{choice.label}</span>
                  {choice.detail ? (
                    <span className="block break-words text-muted-foreground">{choice.detail}</span>
                  ) : null}
                </span>
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    </FormField>
  );
}
