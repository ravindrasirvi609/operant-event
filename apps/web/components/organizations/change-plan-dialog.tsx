'use client';

import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useUpdatePlan } from '@/hooks/use-organization-plan';
import { errorMessage } from '@/lib/api/error-message';
import { PLAN_LIMITS, PLAN_NAMES, PLANS, type PlanSettings } from '@/lib/organizations/plan';

type Target = PlanSettings & { id: string; name: string };

/** Open while there is an `organization`. */
export function ChangePlanDialog({ organization, onClose }: { organization: Target | null; onClose: () => void }) {
  return (
    <Dialog open={organization !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        {organization ? <ChangePlanForm organization={organization} onClose={onClose} /> : null}
      </DialogContent>
    </Dialog>
  );
}

const LIMITS = [
  { name: 'maxActiveEvents', limit: 'activeEvents', label: 'Published events at a time' },
  { name: 'maxRegistrationsPerEvent', limit: 'registrationsPerEvent', label: 'Registrations per event' },
  { name: 'maxMembers', limit: 'members', label: 'Team members' },
] as const;

function ChangePlanForm({ organization, onClose }: { organization: Target; onClose: () => void }) {
  const [plan, setPlan] = useState(organization.plan);
  const [lastDay, setLastDay] = useState(organization.planExpiresAt?.slice(0, 10) ?? '');
  const [own, setOwn] = useState(() =>
    Object.fromEntries(LIMITS.map(({ name }) => [name, organization[name]?.toString() ?? ''])),
  );
  const updatePlan = useUpdatePlan(organization.id);
  const ownLimit = (name: string) => (own[name] ? Number(own[name]) : null);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    updatePlan.mutate(
      {
        plan,
        planExpiresAt: lastDay || null,
        maxActiveEvents: ownLimit('maxActiveEvents'),
        maxRegistrationsPerEvent: ownLimit('maxRegistrationsPerEvent'),
        maxMembers: ownLimit('maxMembers'),
      },
      {
        onSuccess: () => {
          toast.success(`${organization.name} is on the ${PLAN_NAMES[plan]} plan`);
          onClose();
        },
      },
    );
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-4">
      <DialogHeader>
        <DialogTitle>Plan of {organization.name}</DialogTitle>
        <DialogDescription>
          A smaller plan deletes nothing. It only stops them from adding more than it allows.
        </DialogDescription>
      </DialogHeader>
      <FormField label="Plan" htmlFor="plan">
        <Select value={plan} onValueChange={(value) => setPlan(value ?? plan)}>
          <SelectTrigger id="plan" className="w-full">
            <SelectValue>{PLAN_NAMES[plan]}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {PLANS.map((value) => (
              <SelectItem key={value} value={value}>
                {PLAN_NAMES[value]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </FormField>
      <FormField label="Last day (empty: no end)" htmlFor="plan-last-day">
        <Input id="plan-last-day" type="date" value={lastDay} onChange={(event) => setLastDay(event.target.value)} />
      </FormField>
      <fieldset className="grid gap-3">
        <legend className="mb-1 font-medium">Limits for this organization only</legend>
        <p className="text-muted-foreground">Leave a field empty to use the limit of the plan.</p>
        {LIMITS.map(({ name, limit, label }) => (
          <FormField key={name} label={label} htmlFor={name}>
            <Input
              id={name}
              type="number"
              inputMode="numeric"
              min={1}
              max={1_000_000}
              step={1}
              placeholder={PLAN_LIMITS[plan][limit]?.toString() ?? 'No limit'}
              value={own[name]}
              onChange={(event) => setOwn({ ...own, [name]: event.target.value })}
            />
          </FormField>
        ))}
      </fieldset>
      {updatePlan.isError ? (
        <p role="alert" className="text-destructive">
          {errorMessage(updatePlan.error, 'The plan was not saved. Please try again.')}
        </p>
      ) : null}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={updatePlan.isPending}>
          {updatePlan.isPending ? 'Saving…' : 'Save plan'}
        </Button>
      </DialogFooter>
    </form>
  );
}
