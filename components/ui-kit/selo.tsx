import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';
import { SELO_TONE_CLASS, letraDoEstado, seloLetter, type SeloTone } from './carne';

type SeloProps = Omit<HTMLAttributes<HTMLSpanElement>, 'children'> & {
  tone?: SeloTone;
  label: string;
  letter?: string;
};

/**
 * Selo de estado em pílula: TEXTO por extenso primeiro e a LETRA vira apoio no chip ao fim.
 * A cor reforça o estado, nunca é a única pista.
 */
export function Selo({ tone = 'neutral', label, letter, className, ...props }: SeloProps) {
  const classes = SELO_TONE_CLASS[tone];
  return (
    <span
      className={cn(
        'inline-flex items-stretch overflow-hidden rounded-full border text-xs font-semibold leading-4',
        classes.frame,
        className,
      )}
      {...props}
    >
      <span className="px-2 py-0.5">{label}</span>
      <span
        aria-hidden="true"
        className={cn('flex w-5 items-center justify-center font-semibold', classes.box)}
      >
        {letter ? seloLetter(letter) : letraDoEstado(label)}
      </span>
    </span>
  );
}
