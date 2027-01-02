import type { Metadata } from 'next';
import { RegistrationCategoryPicker } from '@/components/registrations/registration-category-picker';

export const metadata: Metadata = { title: 'Register' };

export default async function RegisterPage({ params }: { params: Promise<{ conferenceId: string }> }) {
  const { conferenceId } = await params;
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Register</h1>
      <RegistrationCategoryPicker conferenceId={conferenceId} />
    </div>
  );
}
