import { LogoMark } from '@/components/branding/logo';
import { EventArt } from '@/components/events/event-art';
import { hueOf } from '@/lib/events/brand';

/** A conference badge on its strap. The name decides its colour and its shapes. */
export function NameBadge({ name }: { name: string }) {
  const { solid } = hueOf(name);
  // Long names get smaller letters, so that they stay on the badge.
  const size = name.length > 28 ? 'text-3xl' : name.length > 14 ? 'text-4xl' : 'text-6xl';
  return (
    <div className="flex h-full justify-center">
      <div className="badge-swing flex h-full flex-col items-center">
        <div className="min-h-16 w-9 flex-1 bg-white/25" />
        <div className="h-5 w-14 rounded-t-lg bg-[#14163a]" />
        <div className="mb-[14vh] w-88 overflow-hidden rounded-[2rem] bg-white text-[#14163a] shadow-[0_2rem_4rem_-1rem_rgb(20_22_58/0.55)]">
          <div className="flex justify-center py-4">
            <div className="h-3 w-16 rounded-full bg-[#14163a]" />
          </div>
          <div className="h-44">
            <EventArt seed={name} color={solid} columns={6} rows={3} />
          </div>
          <div className="flex min-h-52 flex-col justify-between gap-6 p-7">
            <p className={`display line-clamp-4 ${size}`}>{name}</p>
            <div className="flex items-center gap-2 font-medium">
              <LogoMark className="size-7" />
              Operant Event
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
