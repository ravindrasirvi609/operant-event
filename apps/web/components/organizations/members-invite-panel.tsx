'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { useInviteMember } from '@/hooks/use-members';
import { useRoles } from '@/hooks/use-roles';
import { AsyncBoundary } from '@/components/query/async-boundary';
import { roleChoicesError, toRoleGrants, type RoleChoice } from '@/lib/organizations/role-choices';
import { RolePicker } from './role-picker';

// Mirrors apps/api/src/organizations/dto/invite-member.dto.ts, without the roles.
const inviteSchema = z.object({
  email: z.string().email('Enter a valid email address.'),
  firstName: z.string().min(1, 'Enter a first name.'),
  lastName: z.string().min(1, 'Enter a last name.'),
});

type InviteValues = z.infer<typeof inviteSchema>;

export function MembersInvitePanel({ organizationId }: { organizationId: string }) {
  const rolesQuery = useRoles(organizationId);
  const inviteMember = useInviteMember(organizationId);
  const [roleChoices, setRoleChoices] = useState<RoleChoice[]>([]);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [invited, setInvited] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<InviteValues>({ resolver: zodResolver(inviteSchema) });

  async function onSubmit(values: InviteValues) {
    const rolesError = roleChoicesError(roleChoices);
    setSubmitError(rolesError);
    if (rolesError) return;
    try {
      await inviteMember.mutateAsync({ ...values, roles: toRoleGrants(roleChoices) });
      setInvited(true);
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Invitation failed.');
    }
  }

  return (
    <div className="max-w-md space-y-6">
      {invited ? (
        <p className="text-sm text-muted-foreground" role="status">
          Invitation sent. They will get an email with a link to join. Someone who is new here sets a password first.
        </p>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="First name" htmlFor="invite-first-name" error={errors.firstName?.message}>
              <Input id="invite-first-name" {...register('firstName')} />
            </FormField>
            <FormField label="Last name" htmlFor="invite-last-name" error={errors.lastName?.message}>
              <Input id="invite-last-name" {...register('lastName')} />
            </FormField>
          </div>
          <FormField label="Email" htmlFor="invite-email" error={errors.email?.message}>
            <Input id="invite-email" type="email" {...register('email')} />
          </FormField>
          <AsyncBoundary query={rolesQuery} empty={<p className="text-sm text-muted-foreground">No roles exist yet.</p>}>
            {(roles) => <RolePicker roles={roles} value={roleChoices} onChange={setRoleChoices} />}
          </AsyncBoundary>
          {submitError ? (
            <p role="alert" className="text-sm text-destructive">
              {submitError}
            </p>
          ) : null}
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Sending invitation…' : 'Send invitation'}
          </Button>
        </form>
      )}
    </div>
  );
}
