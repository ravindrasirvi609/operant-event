import { HUES, type Hue } from '@/lib/events/brand';
import { PatternWall } from './pattern-wall';

/** The title of a page in large letters, beside its shapes. */
export function PageBanner({ title, hue, seed, children }: { title: string; hue: Hue; seed: string; children?: React.ReactNode }) {
  const { solid, onSolid } = HUES[hue];
  return (
    <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
      <div
        className="leaf grid overflow-hidden [--leaf:4rem] md:grid-cols-[1.2fr_1fr]"
        style={{ backgroundColor: solid, color: onSolid }}
      >
        <div className="relative h-24 md:order-last md:h-full md:min-h-64">
          <PatternWall seed={seed} color={solid} columns={6} rows={3} className="absolute inset-0" />
        </div>
        <div className="flex flex-col justify-end gap-4 p-8 sm:p-10">
          <h1 className="display text-[clamp(3rem,1.5rem+5vw,5.5rem)]">{title}</h1>
          {children}
        </div>
      </div>
    </div>
  );
}
