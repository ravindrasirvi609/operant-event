import { useState } from 'react';
import { View } from 'react-native';
import { errorMessage } from '@/api/errors';
import { uploadOwnFile, type PickedFile } from '@/api/files';
import { spacing } from '@/theme';
import { Button } from './button';
import { Field, type FieldProps } from './field';
import { Icon } from './icon';
import { Text } from './text';

/** Picks a file and uploads it at once, so that a slow connection is not met at the end of the form. */
export function FileField({
  uploaded,
  pickers,
  onChange,
  onBusy,
  ...field
}: FieldProps & {
  uploaded: boolean;
  pickers: { title: string; pick(): Promise<PickedFile | null> }[];
  onChange(fileId: string | undefined): void;
  /** So the form can wait for the upload. */
  onBusy?(busy: boolean): void;
}) {
  const [name, setName] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>();

  function report(next: boolean) {
    setBusy(next);
    onBusy?.(next);
  }

  async function choose(pick: () => Promise<PickedFile | null>) {
    setProblem(undefined);
    try {
      const file = await pick();
      if (file) {
        await upload(file);
      }
    } catch (error) {
      setProblem(errorMessage(error, "This file couldn't be opened. Choose another one."));
    }
  }

  async function upload(file: PickedFile) {
    report(true);
    try {
      onChange(await uploadOwnFile(file));
      setName(file.name);
    } finally {
      report(false);
    }
  }

  return (
    <Field {...field} error={problem ?? field.error}>
      {uploaded && !busy ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <Icon name="file" />
          <Text style={{ flex: 1 }} numberOfLines={1}>
            {name ?? 'File attached'}
          </Text>
          <Button
            title="Remove"
            variant="plain"
            onPress={() => {
              setName(undefined);
              onChange(undefined);
            }}
          />
        </View>
      ) : (
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          {pickers.map(({ title, pick }, index) => (
            <Button
              key={title}
              title={title}
              variant="secondary"
              loading={busy && index === 0}
              disabled={busy}
              onPress={() => void choose(pick)}
              style={{ flex: 1 }}
            />
          ))}
        </View>
      )}
    </Field>
  );
}
