import type { Metadata } from 'next';
import { MyRegistrations } from '@/components/registrations/my-registrations';

export const metadata: Metadata = { title: 'My registrations' };

export default function MyRegistrationsPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">My registrations</h1>
      <MyRegistrations />
    </div>
  );
}
