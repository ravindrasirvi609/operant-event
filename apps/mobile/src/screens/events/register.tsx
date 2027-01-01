import { useRouter } from 'expo-router';
import { useState } from 'react';
import { errorMessage } from '@/api/errors';
import { useRegister, useRegistrationOptions } from '@/api/registrations';
import type { RegistrationCategory } from '@/api/types';
import { Button } from '@/components/button';
import { Choices } from '@/components/choices';
import { EmptyState } from '@/components/empty-state';
import { Notice } from '@/components/notice';
import { QueryScreen } from '@/components/query-view';
import { formatMoney } from '@/lib/format';

/** The price on sale right now; a category can have an early and a regular one. */
export function currentType({ types }: RegistrationCategory, now = new Date()) {
  return types.find(({ startDate, endDate }) => new Date(startDate) <= now && now <= new Date(endDate));
}

export function RegisterScreen({ conferenceId }: { conferenceId: string }) {
  const router = useRouter();
  const query = useRegistrationOptions(conferenceId);
  const register = useRegister(conferenceId);
  const [categoryId, setCategoryId] = useState<string>();

  async function submit() {
    if (!categoryId) {
      return;
    }
    const registration = await register.mutateAsync(categoryId).catch(() => null);
    if (registration) {
      // Replaced, so that going back does not lead to registering again.
      router.replace({
        pathname:
          registration.status === 'PENDING'
            ? '/registrations/[registrationId]/checkout'
            : '/registrations/[registrationId]',
        params: { registrationId: registration.id },
      });
    }
  }

  return (
    <QueryScreen query={query}>
      {(categories) => {
        const options = categories.map((category) => {
          const type = currentType(category);
          const price = type ? formatMoney(type.price, type.currency) : 'Not on sale now';
          return {
            value: category.id,
            label: category.name,
            detail: [price, category.description].filter(Boolean).join('\n'),
            disabled: !type,
          };
        });
        return options.some(({ disabled }) => !disabled) ? (
          <>
            {register.isError ? <Notice tone="danger">{errorMessage(register.error)}</Notice> : null}
            <Choices
              label="How are you attending?"
              options={options}
              selected={categoryId ? [categoryId] : []}
              onToggle={setCategoryId}
            />
            <Button
              title="Continue to payment"
              disabled={!categoryId}
              loading={register.isPending}
              onPress={() => void submit()}
            />
          </>
        ) : (
          <EmptyState icon="ticket" title="Nothing on sale right now">
            Registration for this event has not started, or it is over.
          </EmptyState>
        );
      }}
    </QueryScreen>
  );
}
