'use client';

import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  confirmLabel?: string;
  /** Use "default" when confirming is not destructive. */
  confirmVariant?: 'default' | 'destructive';
  onConfirm: () => void;
  /** SRS §35: high-impact/irreversible actions (refund, decision recording) require typing this string. */
  requireTypedConfirmation?: string;
  isConfirming?: boolean;
  /** Extra content (e.g. a reason field) rendered between the description and the confirmation controls. */
  children?: ReactNode;
}

export function ConfirmDialog({ open, onOpenChange, ...body }: ConfirmDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <ConfirmDialogBody onCancel={() => onOpenChange(false)} {...body} />
      </DialogContent>
    </Dialog>
  );
}

/** Separate so that the typed confirmation is forgotten when the dialog closes. */
function ConfirmDialogBody({
  onCancel,
  title,
  description,
  confirmLabel = 'Confirm',
  confirmVariant = 'destructive',
  onConfirm,
  requireTypedConfirmation,
  isConfirming = false,
  children,
}: Omit<ConfirmDialogProps, 'open' | 'onOpenChange'> & { onCancel: () => void }) {
  const [typedValue, setTypedValue] = useState('');
  const typedConfirmationSatisfied = !requireTypedConfirmation || typedValue === requireTypedConfirmation;

  return (
    <>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        {description ? <DialogDescription>{description}</DialogDescription> : null}
      </DialogHeader>
      {children}
      {requireTypedConfirmation ? (
        <div className="space-y-2">
          <label htmlFor="confirm-typed-value" className="block text-sm text-muted-foreground">
            Type <span className="font-mono font-semibold">{requireTypedConfirmation}</span> to confirm.
          </label>
          <Input
            id="confirm-typed-value"
            value={typedValue}
            onChange={(event) => setTypedValue(event.target.value)}
            autoComplete="off"
          />
        </div>
      ) : null}
      <DialogFooter>
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button variant={confirmVariant} disabled={!typedConfirmationSatisfied || isConfirming} onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </DialogFooter>
    </>
  );
}
