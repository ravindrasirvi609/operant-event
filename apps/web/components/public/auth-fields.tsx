'use client';

import { AlertCircle } from 'lucide-react';
import { useState } from 'react';
import { Shape } from '@/components/events/event-art';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { HUES } from '@/lib/events/brand';
import { SHAPES } from '@/lib/events/pattern';
import { cn } from '@/lib/utils';
import { MAIN_ACTION } from './main-action';

interface TextFieldProps extends React.ComponentProps<'input'> {
  id: string;
  label: string;
  error?: string;
  /** Stands inside the field, at its end. Comes after it for the keyboard. */
  end?: React.ReactNode;
}

const describedBy = (...ids: (string | false | undefined)[]) => ids.filter(Boolean).join(' ') || undefined;

export function TextField({ label, error, end, className, ...input }: TextFieldProps) {
  return (
    <FormField label={label} htmlFor={input.id} error={error}>
      <div className="relative">
        <Input
          required
          aria-invalid={Boolean(error)}
          {...input}
          aria-describedby={describedBy(input['aria-describedby'], error && `${input.id}-error`)}
          className={cn('h-13 rounded-xl bg-card px-4 text-base md:text-base', className)}
        />
        {end}
      </div>
    </FormField>
  );
}

export function EmailField(props: Omit<TextFieldProps, 'id' | 'label'>) {
  return <TextField id="email" label="Email" type="email" autoComplete="username" spellCheck={false} {...props} />;
}

const NEW_PASSWORD_LENGTH = 10;
const METER_COLORS = [HUES.blue, HUES.coral, HUES.mint, HUES.violet, HUES.pink].map(({ solid }) => solid);

/** A password that can be shown. With `length`, a shape appears for each character a new password still needs. */
export function PasswordField({ length, ...props }: TextFieldProps & { length?: number }) {
  const [shown, setShown] = useState(false);
  const hintId = `${props.id}-hint`;
  return (
    <div className="space-y-3">
      <TextField
        {...props}
        type={shown ? 'text' : 'password'}
        spellCheck={false}
        autoCapitalize="none"
        aria-describedby={length === undefined ? undefined : hintId}
        className="pe-18"
        end={
          <button
            type="button"
            aria-pressed={shown}
            aria-label="Show password"
            onClick={() => setShown(!shown)}
            className="absolute inset-y-0 end-1 rounded-xl px-4 text-sm font-medium text-primary underline-offset-4 hover:underline"
          >
            {shown ? 'Hide' : 'Show'}
          </button>
        }
      />
      {length === undefined ? null : (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <div aria-hidden="true" className="flex gap-1">
            {Array.from({ length: NEW_PASSWORD_LENGTH }, (_, index) => (
              <svg key={index} viewBox="0 0 60 60" className="size-5 bg-muted">
                {index < length ? (
                  <g className="tile">
                    <rect width={60} height={60} fill="transparent" />
                    <Shape
                      shape={SHAPES[index % SHAPES.length]}
                      fill={METER_COLORS[index % METER_COLORS.length]}
                    />
                  </g>
                ) : null}
              </svg>
            ))}
          </div>
          <p id={hintId} className="text-sm text-muted-foreground">
            At least {NEW_PASSWORD_LENGTH} characters
          </p>
        </div>
      )}
    </div>
  );
}

export function FormError({ children }: { children: string | null }) {
  return children ? (
    <p role="alert" className="flex gap-3 rounded-xl bg-destructive/10 p-4 text-sm font-medium text-destructive">
      <AlertCircle aria-hidden="true" className="size-5 shrink-0" />
      {children}
    </p>
  ) : null;
}

export function SubmitButton({ busy, busyLabel, children }: { busy: boolean; busyLabel: string; children: string }) {
  return (
    <Button type="submit" className={cn(MAIN_ACTION, 'w-full')} disabled={busy}>
      {busy ? busyLabel : children}
    </Button>
  );
}
