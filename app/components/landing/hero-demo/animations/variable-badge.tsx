import { IconVariable } from '@tabler/icons-react';
import { cn } from '~/lib/utils';

type VariableBadgeProps = {
  name: string;
  variant: 'company' | 'user' | 'plan';
  visible?: boolean;
  className?: string;
};

const variantStyles = {
  company:
    'bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-400',
  user: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-400',
  plan: 'bg-purple-100 text-purple-700 dark:bg-purple-900/50 dark:text-purple-400',
};

export const VariableBadge = ({
  name,
  variant,
  visible = true,
  className,
}: VariableBadgeProps) => {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-xs font-medium motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-[cubic-bezier(0.34,1.56,0.64,1)]',
        variantStyles[variant],
        visible ? 'scale-100' : 'invisible scale-0',
        className,
      )}
    >
      <IconVariable className="size-3" />
      {name}
    </span>
  );
};
