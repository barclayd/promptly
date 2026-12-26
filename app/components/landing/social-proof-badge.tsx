import { IconStarFilled } from '@tabler/icons-react';
import { cn } from '~/lib/utils';
import first from './hero-demo/avatars/user-1.webp?no-inline';
import second from './hero-demo/avatars/user-2.webp?no-inline';
import third from './hero-demo/avatars/user-3.webp?no-inline';
import fourth from './hero-demo/avatars/user-4.webp?no-inline';
import fifth from './hero-demo/avatars/user-5.webp?no-inline';

const avatars = [first, second, third, fourth, fifth];
const stars = [1, 2, 3, 4, 5];

export const SocialProofBadge = ({ className }: { className?: string }) => (
  <div
    className={cn('flex flex-col sm:flex-row items-center gap-4', className)}
  >
    <div className="flex -space-x-2">
      {avatars.map((avatar) => (
        <img
          key={avatar}
          src={avatar}
          alt=""
          width={33}
          height={33}
          fetchPriority="low"
          loading="lazy"
          decoding="async"
          className="size-[30px] sm:size-[33px] rounded-full ring-2 ring-zinc-900 dark:ring-zinc-950 object-cover"
        />
      ))}
    </div>

    <div className="flex flex-col items-center sm:items-start gap-1">
      <div className="flex gap-0.5">
        <span className="sr-only">Rated 5 out of 5 stars</span>
        {stars.map((star) => (
          <IconStarFilled
            key={star}
            aria-hidden="true"
            className="size-4 text-yellow-400"
          />
        ))}
      </div>
      <p className="text-sm text-muted-foreground">
        <span className="font-semibold text-foreground">122</span> teams ship AI
        faster
      </p>
    </div>
  </div>
);
