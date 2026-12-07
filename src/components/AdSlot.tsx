import { useApp } from '../context/AppContext.tsx';

export function AdSlot({ slotKey, className = '' }: { slotKey: string; className?: string }) {
  const { settings, ads } = useApp();
  if (!settings.ads_enabled) return null;

  const slot = ads.find((a) => a.slot_key === slotKey);
  if (!slot || !slot.is_enabled) return null;

  const hasLivePublisher = Boolean(settings.adsense_publisher_id?.trim());

  return (
    <aside
      aria-label="Sponsored placement"
      className={`w-full rounded-[var(--st-radius)] border border-[var(--st-border)] bg-[var(--st-surface-alt)] px-4 py-3 text-center ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--st-muted)]">
        <span className="font-medium">Advertisement · {slot.format}</span>
        <span className="font-mono-tabular opacity-75">
          {hasLivePublisher
            ? `${settings.adsense_publisher_id} / ${slot.ad_slot_id}`
            : `AdSense Ready · Slot ${slot.ad_slot_id || slot.slot_key}`}
        </span>
      </div>
      <div className="mt-2 flex min-h-[68px] flex-col items-center justify-center rounded border border-dashed border-[var(--st-border)] bg-[var(--st-surface)] px-4 py-3">
        <p className="text-sm font-medium text-[var(--st-text)]">
          {slot.label}
        </p>
        <p className="mt-0.5 text-xs text-[var(--st-muted)]">
          {hasLivePublisher
            ? 'Live AdSense publisher connected. Display creative renders in production.'
            : 'Configure your Google AdSense Publisher ID in Stark Admin → Ad Monetization.'}
        </p>
      </div>
    </aside>
  );
}
