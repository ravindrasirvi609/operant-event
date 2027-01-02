import type { Metadata } from 'next';
import { RegistrationCategoryList } from '@/components/registrations/registration-category-list';

export const metadata: Metadata = { title: 'Registration categories' };

export default async function RegistrationCategoriesPage({
  params,
}: {
  params: Promise<{ conferenceId: string }>;
}) {
  const { conferenceId } = await params;
  return <RegistrationCategoryList conferenceId={conferenceId} />;
}
