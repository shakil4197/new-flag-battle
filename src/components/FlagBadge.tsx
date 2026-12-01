import { useMemo } from 'react';
import { FLAGS_BY_CODE } from '../data/flags';
import { FlagCountry } from '../types/game';
import { getRectFlagDataUrl } from '../utils/flagRenderer';

interface FlagBadgeProps {
  flag?: FlagCountry;
  code?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<FlagBadgeProps['size']>, string> = {
  xs: 'w-6 h-4 rounded-[3px]',
  sm: 'w-8 h-[22px] rounded-[4px]',
  md: 'w-10 h-7 rounded-[5px]',
  lg: 'w-16 h-11 rounded-md',
  xl: 'w-28 h-[74px] rounded-lg',
  '2xl': 'w-56 h-[148px] rounded-2xl',
};

export function FlagBadge({ flag, code, size = 'sm', className = '' }: FlagBadgeProps) {
  const resolved = flag ?? (code ? FLAGS_BY_CODE.get(code) : undefined);

  const src = useMemo(() => {
    if (!resolved) return '';
    return getRectFlagDataUrl(resolved);
  }, [resolved]);

  if (!resolved || !src) {
    return (
      <span
        className={`inline-flex items-center justify-center bg-slate-800 text-[10px] font-mono text-slate-300 border border-white/10 shrink-0 ${SIZE_CLASSES[size]} ${className}`}
      >
        {code ?? '??'}
      </span>
    );
  }

  return (
    <img
      src={src}
      alt={`${resolved.name} flag`}
      referrerPolicy="no-referrer"
      className={`object-cover shrink-0 border border-white/15 shadow-sm ${SIZE_CLASSES[size]} ${className}`}
    />
  );
}
