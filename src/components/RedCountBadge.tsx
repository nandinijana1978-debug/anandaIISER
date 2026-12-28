interface RedCountBadgeProps {
  count: number;
  maxDisplay?: number;
  ring?: 'dark' | 'light' | 'none';
  position?: 'corner' | 'inline';
  className?: string;
  label?: string;
}

export function RedCountBadge({
  count,
  maxDisplay = 99,
  ring = 'dark',
  position = 'corner',
  className = '',
  label,
}: RedCountBadgeProps) {
  if (!Number.isFinite(count) || count <= 0) return null;
  const text = count > maxDisplay ? `${maxDisplay}+` : String(Math.floor(count));
  const ringClass =
    ring === 'light'
      ? 'shadow-[0_0_0_1.5px_#ffffff,0_2px_6px_rgba(220,38,38,0.45)]'
      : ring === 'dark'
        ? 'shadow-[0_0_0_1.5px_#09090B,0_2px_6px_rgba(220,38,38,0.6)]'
        : '';
  const posClass =
    position === 'corner'
      ? 'absolute -top-1.5 -right-1.5 z-20 pointer-events-none'
      : 'inline-flex shrink-0';

  return (
    <>
      <span
        aria-hidden="true"
        className={`${posClass} min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold leading-none tabular-nums flex items-center justify-center ${ringClass} ${className}`}
      >
        {text}
      </span>
      <span className="sr-only">
        {' '}({text} {label || 'unread notification'}{count === 1 ? '' : 's'})
      </span>
    </>
  );
}
