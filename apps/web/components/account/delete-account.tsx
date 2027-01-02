'use client';

import { useMutation } from '@tanstack/react-query';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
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
import { apiPost } from '@/lib/api/client';
import { errorMessage } from '@/lib/api/error-message';
import { logOut } from '@/lib/auth/log-out';
import { formatDate } from '@/lib/format/date';

export function DeleteAccount() {
  const [isOpen, setIsOpen] = useState(false);
  const [deletesAt, setDeletesAt] = useState<string | null>(null);

  return (
    <section className="space-y-3 border-t pt-6">
      <h2 className="text-lg font-semibold">Delete account</h2>
      <p className="max-w-prose text-sm text-muted-foreground">
        Your account is closed at once. For 30 days you can still log in and keep it. After that your name and email
        address are removed for good. Payments, invoices and the abstracts you submitted stay with the organizers.{' '}
        <Link href="/privacy#deletion" className="underline underline-offset-4">
          What exactly is deleted
        </Link>
      </p>
      <Button variant="destructive" onClick={() => setIsOpen(true)}>
        Delete account…
      </Button>
      {/* Once the account is closed there is nothing to go back to. */}
      <Dialog open={isOpen} onOpenChange={(open) => (deletesAt ? void logOut() : setIsOpen(open))}>
        <DialogContent>
          {deletesAt ? <Closed deletesAt={deletesAt} /> : <PasswordStep onCancel={() => setIsOpen(false)} onClosed={setDeletesAt} />}
        </DialogContent>
      </Dialog>
    </section>
  );
}

function PasswordStep({ onCancel, onClosed }: { onCancel: () => void; onClosed: (deletesAt: string) => void }) {
  const [password, setPassword] = useState('');
  const deletion = useMutation({
    mutationFn: () => apiPost<{ deletesAt: string }>('auth/account-deletion', { password }),
    onSuccess: ({ deletesAt }) => onClosed(deletesAt),
  });

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    deletion.mutate();
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-4">
      <DialogHeader>
        <DialogTitle>Delete your account?</DialogTitle>
        <DialogDescription>You are logged out on all devices. Enter your password to confirm.</DialogDescription>
      </DialogHeader>
      <FormField
        label="Password"
        htmlFor="delete-account-password"
        error={
          deletion.isError ? errorMessage(deletion.error, 'Your account was not deleted. Please try again.') : undefined
        }
      >
        <Input
          id="delete-account-password"
          type="password"
          autoComplete="current-password"
          required
          aria-invalid={deletion.isError}
          aria-describedby={deletion.isError ? 'delete-account-password-error' : undefined}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </FormField>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" variant="destructive" disabled={!password || deletion.isPending}>
          {deletion.isPending ? 'Deleting…' : 'Delete account'}
        </Button>
      </DialogFooter>
    </form>
  );
}

function Closed({ deletesAt }: { deletesAt: string }) {
  return (
    <>
      <DialogHeader>
        <DialogTitle>Your account is closed</DialogTitle>
        <DialogDescription>
          It is deleted on {formatDate(deletesAt)}. To keep it, log in before then.
        </DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <Button onClick={() => void logOut()}>Done</Button>
      </DialogFooter>
    </>
  );
}
