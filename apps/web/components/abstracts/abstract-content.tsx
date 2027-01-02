import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { AbstractContentData, AbstractContentField } from '@/lib/abstracts/types';

interface AbstractContentProps {
  content: AbstractContentData;
  /** API path that serves a file field: `<filesPath>/<field key>`. */
  filesPath: string;
}

/** What the author submitted, read-only. */
export function AbstractContent({ content, filesPath }: AbstractContentProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Abstract</h2>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">

        {content.track ? <Entry label="Track">{content.track.name}</Entry> : null}

        {content.authors ? (
          <Entry label="Authors">
            {content.authors.length === 0 ? 'None added' : null}
            <ul>
              {content.authors.map((author) => (
                <li key={author.id}>
                  {[`${author.firstName} ${author.lastName}`, author.institution].filter(Boolean).join(', ')}
                  {author.isPresenting ? ' (presenting)' : ''}
                  {author.isCorresponding ? ' (corresponding)' : ''}
                </li>
              ))}
            </ul>
          </Entry>
        ) : null}

        {content.fields.map((field) => (
          <Entry key={field.key} label={field.label}>
            <FieldValue field={field} filesPath={filesPath} />
          </Entry>
        ))}

        {content.fields.length === 0 ? (
          <p className="text-sm text-muted-foreground">No content has been saved for this abstract.</p>
        ) : null}
      </CardContent>
    </Card>
  );
}

function Entry({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="text-sm text-muted-foreground">{label}</h3>
      <div className="mt-1 max-w-prose whitespace-pre-wrap break-words text-sm leading-6">{children}</div>
    </div>
  );
}

function FieldValue({ field, filesPath }: { field: AbstractContentField; filesPath: string }) {
  const { type, value } = field;
  if (type === 'FILE') {
    return (
      <a className="font-medium underline" href={`/api/proxy/${filesPath}/${encodeURIComponent(field.key)}`} download>
        Download {field.label}
      </a>
    );
  }
  if (typeof value === 'boolean') {
    return value ? 'Yes' : 'No';
  }
  if (Array.isArray(value)) {
    return value.join(', ');
  }
  // Authors can type any address, including javascript: ones.
  if (type === 'URL' && /^https?:\/\//i.test(String(value))) {
    return (
      <a className="underline" href={String(value)} target="_blank" rel="noopener noreferrer">
        {String(value)}
      </a>
    );
  }
  return String(value);
}
