'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { useSaveBranding } from '@/hooks/use-organizations';
import type { Organization } from '@/lib/organizations/types';

/** Logo and colour of the public event pages. */
export function BrandingForm({
  organization,
}: {
  organization: Pick<Organization, 'id' | 'slug' | 'logoFileId' | 'brandColor'>;
}) {
  const [logo, setLogo] = useState<File | null>(null);
  const [brandColor, setBrandColor] = useState(organization.brandColor);
  const saveBranding = useSaveBranding(organization.id);

  return (
    <form
      className="max-w-md space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        saveBranding.mutate({ logo, brandColor });
      }}
    >
      <p className="text-sm text-muted-foreground">
        Shown on{' '}
        <Link href={`/events/${organization.slug}`} className="underline">
          your public events page
        </Link>
        .
      </p>
      <FormField label="Logo (PNG, JPG or WebP)" htmlFor="brand-logo">
        <Input
          id="brand-logo"
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={(event) => setLogo(event.target.files?.[0] ?? null)}
        />
      </FormField>
      {organization.logoFileId ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={saveBranding.isPending}
          onClick={() => saveBranding.mutate({ logo: null, brandColor, removeLogo: true })}
        >
          Remove current logo
        </Button>
      ) : null}
      <FormField label="Brand colour" htmlFor="brand-color">
        <div className="flex items-center gap-3">
          <input
            id="brand-color"
            type="color"
            className="h-9 w-14 rounded border"
            value={brandColor ?? '#171717'}
            onChange={(event) => setBrandColor(event.target.value)}
          />
          {brandColor ? (
            <Button type="button" size="sm" variant="ghost" onClick={() => setBrandColor(null)}>
              Use default
            </Button>
          ) : (
            <span className="text-sm text-muted-foreground">Default</span>
          )}
        </div>
      </FormField>
      <Button type="submit" disabled={saveBranding.isPending}>
        {saveBranding.isPending ? 'Saving…' : 'Save branding'}
      </Button>
      {saveBranding.isSuccess ? (
        <p role="status" className="text-sm text-muted-foreground">
          Saved.
        </p>
      ) : null}
      {saveBranding.isError ? (
        <p role="alert" className="text-sm text-destructive">
          {saveBranding.error.message}
        </p>
      ) : null}
    </form>
  );
}
