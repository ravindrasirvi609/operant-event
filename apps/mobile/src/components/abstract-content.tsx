import { useMutation } from '@tanstack/react-query';
import { Linking } from 'react-native';
import { errorMessage } from '@/api/errors';
import { openFile } from '@/api/files';
import type { AbstractContent as Content } from '@/api/types';
import { Notice } from './notice';
import { Detail, Row, Section } from './section';
import { Text } from './text';

/** What the author submitted, for the people who judge it. */
export function AbstractContent({
  content: { track, authors, fields },
  filesPath,
  organizationId,
}: {
  content: Content;
  /** The API path its files are under. */
  filesPath: string;
  organizationId?: string;
}) {
  const open = useMutation({
    mutationFn: ({ key, label }: { key: string; label: string }) =>
      openFile(`${filesPath}/${encodeURIComponent(key)}`, label, { organizationId }),
  });
  return (
    <>
      {open.isError ? <Notice tone="danger">{errorMessage(open.error)}</Notice> : null}
      <Section title="Abstract">
        {track ? <Detail label="Track">{track.name}</Detail> : null}
        {authors?.length ? (
          <Detail label="Authors">
            {authors
              .map(({ firstName, lastName, institution, isPresenting, isCorresponding }) => {
                const roles = [isPresenting && 'presenting', isCorresponding && 'contact'].filter(Boolean);
                return (
                  [`${firstName} ${lastName}`, institution].filter(Boolean).join(', ') +
                  (roles.length ? ` (${roles.join(', ')})` : '')
                );
              })
              .join('\n')}
          </Detail>
        ) : null}
        {fields.map(({ key, label, type, value }) =>
          type === 'FILE' ? (
            <Row
              key={key}
              icon="file"
              title={label}
              detail={open.isPending && open.variables.key === key ? 'Opening…' : 'Open the PDF'}
              onPress={() => open.mutate({ key, label })}
            />
          ) : type === 'URL' && /^https?:\/\//i.test(String(value)) ? (
            <Detail key={key} label={label}>
              <Text
                color="link"
                accessibilityRole="link"
                onPress={() => void Linking.openURL(String(value)).catch(() => undefined)}
              >
                {String(value)}
              </Text>
            </Detail>
          ) : (
            <Detail key={key} label={label}>
              {typeof value === 'boolean'
                ? value
                  ? 'Yes'
                  : 'No'
                : Array.isArray(value)
                  ? value.join(', ')
                  : String(value ?? '')}
            </Detail>
          ),
        )}
        {fields.length === 0 ? <Detail label="Content">Nothing was written yet.</Detail> : null}
      </Section>
    </>
  );
}
