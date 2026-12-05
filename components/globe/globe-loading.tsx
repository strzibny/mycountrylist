import type { GlobeProgress } from './globe-loader'

/**
 * Covers the globe until its countries are drawn, then fades away, revealing it. The bar
 * shows only when loading takes a while (globe-loading-reveal in globals.css), so a
 * quick load (e.g. back to the globe, with the geometry already loaded) doesn't flash it.
 * A null progress (size unknown) runs an indeterminate bar.
 */
export function GlobeLoading({ progress, done }: { progress: GlobeProgress; done: boolean }) {
  const percent = progress === null ? null : Math.round(progress * 100)
  return (
    <div
      className={`absolute inset-0 z-10 flex items-center justify-center bg-gray-950 transition-[opacity,visibility] duration-300 ${done ? 'invisible opacity-0' : ''}`}
      aria-hidden={done}
      data-testid="globe-loading"
    >
      <div className="globe-loading-reveal flex w-48 flex-col items-center gap-3">
        <div className="text-sm text-white/70">Loading globe…</div>
        <div
          role="progressbar"
          aria-label="Loading globe"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent ?? undefined}
          className="relative h-1.5 w-full overflow-hidden rounded-full bg-white/10"
        >
          {percent === null ? (
            <div className="globe-loading-indeterminate absolute inset-y-0 w-1/3 rounded-full bg-blue-500" />
          ) : (
            <div
              className="h-full rounded-full bg-blue-500 transition-[width] duration-200 ease-out"
              style={{ width: `${Math.max(percent, 3)}%` }}
            />
          )}
        </div>
      </div>
    </div>
  )
}
