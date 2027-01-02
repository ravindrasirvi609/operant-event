
'use client';

import { use, useState } from 'react';
import { BrandingForm } from '@/components/organizations/branding-form';
import { OrganizationForm, organizationToFormValues, type OrganizationFormValues } from '@/components/organizations/organization-form';
import { PlanOverview } from '@/components/organizations/plan-overview';
import { useCurrentUser } from '@/hooks/use-current-user';
import { errorMessage } from '@/lib/api/error-message';
import {
  useOrganization,
  useAllOrganizations,
  useUpdateOrganization,
} from '@/hooks/use-organizations';

export default function OrganizationSettingsPage({
  params,
}: {
  params: Promise<{ orgId: string }>;
}) {
  const { orgId } = use(params);
  const { data: currentUser, isPending: userPending, isError: userError } = useCurrentUser();

  const organizationQuery = useOrganization(orgId);
  const isSuperAdmin = currentUser?.isSuperAdmin === true;
  const allOrganizationsQuery = useAllOrganizations(isSuperAdmin);
  const updateOrganization = useUpdateOrganization(orgId);

  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const organization = isSuperAdmin
    ? allOrganizationsQuery.data?.find((org) => org.id === orgId)
    : organizationQuery.data;

  const isPending =
    userPending ||
    (isSuperAdmin ? allOrganizationsQuery.isPending : organizationQuery.isPending);

  const queryError = userError
    ? 'Unable to verify your account.'
    : isSuperAdmin && allOrganizationsQuery.isError
      ? errorMessage(allOrganizationsQuery.error, 'The organization could not be loaded.')
      : !isSuperAdmin && organizationQuery.isError
        ? errorMessage(organizationQuery.error, 'The organization could not be loaded.')
        : null;

  async function handleSubmit(values: OrganizationFormValues) {
    setSaveError(null);
    setSaved(false);

    try {
      await updateOrganization.mutateAsync(values);
      setSaved(true);
    } catch (error) {
      setSaveError(errorMessage(error, 'The changes could not be saved. Please try again.'));
    }
  }

  if (isPending) {
    return <p role="status">Loading organization settings...</p>;
  }

  if (queryError) {
    return (
      <div role="alert" className="space-y-2">
        <p>{queryError}</p>
      </div>
    );
  }

  if (!organization) {
    return <p>Organization not found.</p>;
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Organization settings</h1>

      <OrganizationForm
        mode="update"
        defaultValues={organizationToFormValues(organization)}
        onSubmit={handleSubmit}
        submitLabel="Save changes"
      />

      {saved ? (
        <p role="status" className="text-sm text-muted-foreground">
          Saved.
        </p>
      ) : null}

      {saveError ? (
        <p role="alert" className="text-sm text-destructive">
          {saveError}
        </p>
      ) : null}

      <h2 className="border-t pt-6 text-lg font-semibold">Branding</h2>
      <BrandingForm organization={organization} />

      <h2 className="border-t pt-6 text-lg font-semibold">Plan</h2>
      <PlanOverview organizationId={organization.id} />
    </div>
  );
}
