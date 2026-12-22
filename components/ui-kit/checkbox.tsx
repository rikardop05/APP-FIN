import type { InputHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

type CheckboxProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & {
  label?: string;
};

export function Checkbox({ className, label, ...props }: CheckboxProps) {
  return (
    <label className="inline-flex min-h-11 cursor-pointer items-center gap-2.5 text-sm text-foreground sm:min-h-9 [@media(pointer:fine)]:min-h-0">
      <input
        type="checkbox"
        className={cn(
          'h-5 w-5 shrink-0 cursor-pointer rounded-md border-2 border-input bg-card accent-primary transition-colors',
          className,
        )}
        {...props}
      />
      {label ? <span>{label}</span> : null}
    </label>
  );
}
