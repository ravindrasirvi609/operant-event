import type { Metadata } from 'next';
import { FormFieldBuilder } from '@/components/conferences/form-field-builder';

export const metadata: Metadata = { title: 'Form builder' };

export default async function ConferenceFormBuilderPage({ params }: { params: Promise<{ conferenceId: string }> }) {
  const { conferenceId } = await params;

  return <FormFieldBuilder conferenceId={conferenceId} />;
}
