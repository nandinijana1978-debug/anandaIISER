import { useEffect, useState } from 'react';
import {
  Calendar,
  Check,
  Gift,
  Palette,
  PartyPopper,
  RotateCcw,
  Save,
  Snowflake,
  Sparkles,
} from 'lucide-react';
import { CHANNEL, CHANNEL_STATS } from '../data/channelData';
import {
  DEFAULT_SNAPSHOT_THEME,
  SNAPSHOT_BG_PRESETS,
  adminSaveSnapshotThemeConfig,
  isSnapshotThemeActive,
  resolveSnapshotBackgroundStyle,
  type SnapshotBackgroundPreset,
  type SnapshotThemeConfig,
  type SnapshotThemeId,
} from '../services/snapshotTheme';
import { SnapshotThemeOverlay } from './SnapshotThemeOverlay';
import { GreenUpArrowCircle, YouTubeLogo } from './YouTubeIcons';

interface AdminSnapshotThemeSectionProps {
  adminUid: string;
  initialConfig: SnapshotThemeConfig;
  onConfigSaved: (saved: SnapshotThemeConfig) => void;
  onNotify: (msg: string) => void;
}

function toDateInputValue(ts: SnapshotThemeConfig['expiresAt']): string {
  if (!ts || typeof ts.toMillis !== 'function') return '';
  const d = new Date(ts.toMillis());
  if (!Number.isFinite(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

export function AdminSnapshotThemeSection({
  adminUid,
  initialConfig,
  onConfigSaved,
  onNotify,
}: AdminSnapshotThemeSectionProps) {
  const [themeId, setThemeId] = useState<SnapshotThemeId>(initialConfig.themeId);
  const [expiryDate, setExpiryDate] = useState<string>(() =>
    toDateInputValue(initialConfig.expiresAt)
  );
  const [backgroundPreset, setBackgroundPreset] = useState<SnapshotBackgroundPreset>(
    initialConfig.backgroundPreset
  );
  const [customFrom, setCustomFrom] = useState(
    initialConfig.customGradientFrom || DEFAULT_SNAPSHOT_THEME.customGradientFrom
  );
  const [customTo, setCustomTo] = useState(
    initialConfig.customGradientTo || DEFAULT_SNAPSHOT_THEME.customGradientTo
  );
  const [showSantaHat, setShowSantaHat] = useState(initialConfig.showSantaHat);
  const [showSnowCap, setShowSnowCap] = useState(initialConfig.showSnowCap);
  const [showGiftBoxes, setShowGiftBoxes] = useState(initialConfig.showGiftBoxes);
  const [showOrnaments, setShowOrnaments] = useState(initialConfig.showOrnaments);
  const [showPartyPopper, setShowPartyPopper] = useState(
    initialConfig.showPartyPopper !== undefined ? initialConfig.showPartyPopper : true
  );
  const [showConfetti, setShowConfetti] = useState(
    initialConfig.showConfetti !== undefined ? initialConfig.showConfetti : true
  );
  const [showFireworks, setShowFireworks] = useState(
    initialConfig.showFireworks !== undefined ? initialConfig.showFireworks : true
  );
  const [showYearBadge, setShowYearBadge] = useState(
    initialConfig.showYearBadge !== undefined ? initialConfig.showYearBadge : true
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setThemeId(initialConfig.themeId);
    setExpiryDate(toDateInputValue(initialConfig.expiresAt));
    setBackgroundPreset(initialConfig.backgroundPreset);
    setCustomFrom(initialConfig.customGradientFrom || DEFAULT_SNAPSHOT_THEME.customGradientFrom);
    setCustomTo(initialConfig.customGradientTo || DEFAULT_SNAPSHOT_THEME.customGradientTo);
    setShowSantaHat(initialConfig.showSantaHat);
    setShowSnowCap(initialConfig.showSnowCap);
    setShowGiftBoxes(initialConfig.showGiftBoxes);
    setShowOrnaments(initialConfig.showOrnaments);
    setShowPartyPopper(
      initialConfig.showPartyPopper !== undefined ? initialConfig.showPartyPopper : true
    );
    setShowConfetti(
      initialConfig.showConfetti !== undefined ? initialConfig.showConfetti : true
    );
    setShowFireworks(
      initialConfig.showFireworks !== undefined ? initialConfig.showFireworks : true
    );
    setShowYearBadge(
      initialConfig.showYearBadge !== undefined ? initialConfig.showYearBadge : true
    );
  }, [initialConfig]);

  const draftConfig: SnapshotThemeConfig = {
    themeId,
    expiresAt: null,
    backgroundPreset,
    customGradientFrom: customFrom,
    customGradientTo: customTo,
    showSantaHat,
    showSnowCap,
    showGiftBoxes,
    showOrnaments,
    showPartyPopper,
    showConfetti,
    showFireworks,
    showYearBadge,
  };

  const liveActive = isSnapshotThemeActive(initialConfig);
  const previewStyle =
    themeId !== 'default' ? resolveSnapshotBackgroundStyle(draftConfig) : undefined;
  const savedExpiryLabel = toDateInputValue(initialConfig.expiresAt);
  const { lifetime } = CHANNEL_STATS;

  const handleSave = async () => {
    setSaving(true);
    try {
      const expiresAtDate = expiryDate ? new Date(`${expiryDate}T23:59:59`) : null;
      const saved = await adminSaveSnapshotThemeConfig(adminUid, {
        themeId,
        expiresAtDate,
        backgroundPreset,
        customGradientFrom: customFrom,
        customGradientTo: customTo,
        showSantaHat,
        showSnowCap,
        showGiftBoxes,
        showOrnaments,
        showPartyPopper,
        showConfetti,
        showFireworks,
        showYearBadge,
      });
      onConfigSaved(saved);
      const themeLabel =
        saved.themeId === 'default'
          ? 'Homepage snapshot card reset to the default design.'
          : saved.themeId === 'new-year'
            ? `New Year festive card design saved live${expiryDate ? ` (auto-expires ${expiryDate})` : ''}.`
            : `Christmas card design saved live${expiryDate ? ` (auto-expires ${expiryDate})` : ''}.`;
      onNotify(themeLabel);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save card design.');
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefault = async () => {
    setSaving(true);
    try {
      const saved = await adminSaveSnapshotThemeConfig(adminUid, {
        themeId: 'default',
        expiresAtDate: null,
        backgroundPreset: 'midnight-gold',
        customGradientFrom: DEFAULT_SNAPSHOT_THEME.customGradientFrom,
        customGradientTo: DEFAULT_SNAPSHOT_THEME.customGradientTo,
        showSantaHat: true,
        showSnowCap: true,
        showGiftBoxes: true,
        showOrnaments: true,
        showPartyPopper: true,
        showConfetti: true,
        showFireworks: true,
        showYearBadge: true,
      });
      onConfigSaved(saved);
      onNotify('Homepage snapshot card reverted to default design.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to reset card design.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Live Status Banner */}
      <div className="rounded-2xl bg-[#111114] border border-white/[0.12] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-base sm:text-lg font-bold text-white flex items-center gap-2">
              <Gift className="w-4 h-4 text-emerald-300 shrink-0" aria-hidden="true" />
              <span>Snapshot Card Festive Design</span>
            </h2>
            <span
              className={`font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                liveActive
                  ? initialConfig.themeId === 'new-year'
                    ? 'bg-amber-500/20 border-amber-400/35 text-amber-200'
                    : 'bg-emerald-500/20 border-emerald-400/35 text-emerald-200'
                  : 'bg-white/[0.06] border-white/[0.12] text-zinc-300'
              }`}
            >
              {liveActive
                ? initialConfig.themeId === 'new-year'
                  ? 'New Year Live'
                  : 'Christmas Live'
                : 'Default Active'}
            </span>
          </div>
          <p className="text-xs text-zinc-400 leading-relaxed">
            Private admin controls for the homepage <strong className="text-zinc-200">Platform &amp; Channel Snapshot</strong> card.
            All card text and stats stay unchanged; festive decorations show publicly only when enabled and not expired.
            {savedExpiryLabel && liveActive && (
              <span className="text-emerald-300 font-mono"> · Auto-expires {savedExpiryLabel}</span>
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleResetDefault()}
          disabled={saving}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.06] border border-white/[0.12] text-xs font-medium text-zinc-200 hover:bg-white/[0.12] cursor-pointer disabled:opacity-50 shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Reset to Default</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Controls Column */}
        <div className="lg:col-span-7 rounded-2xl bg-[#111114] border border-white/[0.12] p-4 sm:p-5 space-y-5">
          {/* Active Design Mode */}
          <div className="space-y-2">
            <label className="font-mono text-[10.5px] uppercase tracking-wider text-zinc-400 block">
              Card Theme Selection
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => setThemeId('default')}
                className={`rounded-xl border p-3.5 text-left transition-all cursor-pointer space-y-1 ${
                  themeId === 'default'
                    ? 'bg-white/[0.09] border-white text-white shadow-sm'
                    : 'bg-white/[0.03] border-white/[0.1] text-zinc-300 hover:bg-white/[0.06]'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="font-display text-sm font-bold">Default</span>
                  {themeId === 'default' && <Check className="w-4 h-4 text-white shrink-0" />}
                </div>
                <p className="text-[11px] text-zinc-400">
                  Original smoked glass card without seasonal overlays.
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setThemeId('new-year');
                  if (backgroundPreset === 'pine-green' || backgroundPreset === 'crimson-night') {
                    setBackgroundPreset('midnight-gold');
                  }
                  if (!expiryDate) {
                    setExpiryDate('2027-01-15');
                  }
                }}
                className={`rounded-xl border p-3.5 text-left transition-all cursor-pointer space-y-1 ${
                  themeId === 'new-year'
                    ? 'border-amber-300/80 text-white shadow-[0_0_24px_-8px_rgba(251,191,36,0.5)]'
                    : 'bg-white/[0.03] border-white/[0.1] text-zinc-300 hover:bg-white/[0.06]'
                }`}
                style={
                  themeId === 'new-year'
                    ? {
                        background:
                          'linear-gradient(145deg, rgba(59,18,77,0.85) 0%, rgba(15,23,42,0.95) 100%)',
                      }
                    : undefined
                }
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="font-display text-sm font-bold flex items-center gap-1.5 text-amber-200">
                    <PartyPopper className="w-4 h-4 text-amber-300 shrink-0" />
                    <span>New Year</span>
                  </span>
                  {themeId === 'new-year' && (
                    <Check className="w-4 h-4 text-amber-300 shrink-0" />
                  )}
                </div>
                <p className="text-[11px] text-zinc-300">
                  Party hat, 2027 crest, fireworks &amp; gold midnight theme.
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setThemeId('christmas');
                  if (
                    backgroundPreset === 'midnight-gold' ||
                    backgroundPreset === 'royal-amethyst' ||
                    backgroundPreset === 'champagne-noir'
                  ) {
                    setBackgroundPreset('pine-green');
                  }
                  if (!expiryDate) {
                    setExpiryDate('2027-01-05');
                  }
                }}
                className={`rounded-xl border p-3.5 text-left transition-all cursor-pointer space-y-1 ${
                  themeId === 'christmas'
                    ? 'border-emerald-300/80 text-white shadow-[0_0_24px_-10px_rgba(52,211,153,0.45)]'
                    : 'bg-white/[0.03] border-white/[0.1] text-zinc-300 hover:bg-white/[0.06]'
                }`}
                style={
                  themeId === 'christmas'
                    ? {
                        background:
                          'linear-gradient(145deg, rgba(29,87,57,0.75) 0%, rgba(13,38,26,0.9) 100%)',
                      }
                    : undefined
                }
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="font-display text-sm font-bold flex items-center gap-1.5 text-emerald-200">
                    <Snowflake className="w-3.5 h-3.5 text-emerald-200 shrink-0" />
                    <span>Christmas</span>
                  </span>
                  {themeId === 'christmas' && (
                    <Check className="w-4 h-4 text-emerald-200 shrink-0" />
                  )}
                </div>
                <p className="text-[11px] text-zinc-300">
                  Santa hat, fallen snow, red gifts &amp; evergreen theme.
                </p>
              </button>
            </div>
          </div>

          {/* Individual Object Toggles */}
          <div
            className={`space-y-2.5 transition-opacity ${
              themeId === 'default' ? 'opacity-50' : 'opacity-100'
            }`}
          >
            <label className="font-mono text-[10.5px] uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {themeId === 'new-year'
                  ? 'New Year Celebratory Object Layers'
                  : themeId === 'christmas'
                    ? 'Christmas Festive Object Layers'
                    : 'Seasonal Object Layers (Select a theme above)'}
              </span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {themeId === 'new-year' ? (
                <>
                  {[
                    {
                      checked: showPartyPopper,
                      onChange: setShowPartyPopper,
                      title: 'Top-Right Party Hat',
                      desc: 'Gilded cone party hat with golden foil stripes & radiating streamers',
                    },
                    {
                      checked: showYearBadge,
                      onChange: setShowYearBadge,
                      title: 'Bottom-Left 2027 Crest',
                      desc: 'Opulent gold & obsidian medallion with 2027 and Happy New Year banner',
                    },
                    {
                      checked: showFireworks,
                      onChange: setShowFireworks,
                      title: 'Radiant Fireworks Bursts',
                      desc: 'Golden, cyan, and amethyst celebration starbursts and sparkler embers',
                    },
                    {
                      checked: showConfetti,
                      onChange: setShowConfetti,
                      title: 'Confetti & Golden Garland',
                      desc: 'Delicate top golden garland, starbursts, and colorful floating confetti',
                    },
                  ].map((item) => (
                    <label
                      key={item.title}
                      className={`flex items-start gap-2.5 rounded-xl border p-3 cursor-pointer transition-colors ${
                        item.checked
                          ? 'bg-amber-500/[0.08] border-amber-400/30'
                          : 'bg-white/[0.02] border-white/[0.08]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={item.checked}
                        onChange={(e) => item.onChange(e.target.checked)}
                        className="mt-0.5 accent-amber-400 w-4 h-4 cursor-pointer shrink-0"
                      />
                      <span className="min-w-0">
                        <span className="block text-xs font-semibold text-white">{item.title}</span>
                        <span className="block text-[11px] text-zinc-400 leading-snug mt-0.5">
                          {item.desc}
                        </span>
                      </span>
                    </label>
                  ))}
                </>
              ) : (
                <>
                  {[
                    {
                      checked: showSantaHat,
                      onChange: setShowSantaHat,
                      title: 'Top-Right Santa Hat',
                      desc: 'Tilted crimson velvet hat with fluffy white brim & pom-pom',
                    },
                    {
                      checked: showSnowCap,
                      onChange: setShowSnowCap,
                      title: 'Top-Edge Fallen Snow',
                      desc: 'Layered white snow drift draping across the top border',
                    },
                    {
                      checked: showGiftBoxes,
                      onChange: setShowGiftBoxes,
                      title: 'Bottom-Left Gift Boxes',
                      desc: 'Overflowing red gift boxes tied with golden-yellow ribbons',
                    },
                    {
                      checked: showOrnaments,
                      onChange: setShowOrnaments,
                      title: 'Snowflakes, Stars & Baubles',
                      desc: 'Subtle background evergreens sparkle without blocking text',
                    },
                  ].map((item) => (
                    <label
                      key={item.title}
                      className={`flex items-start gap-2.5 rounded-xl border p-3 cursor-pointer transition-colors ${
                        item.checked
                          ? 'bg-emerald-500/[0.08] border-emerald-400/30'
                          : 'bg-white/[0.02] border-white/[0.08]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={item.checked}
                        onChange={(e) => item.onChange(e.target.checked)}
                        className="mt-0.5 accent-emerald-400 w-4 h-4 cursor-pointer shrink-0"
                      />
                      <span className="min-w-0">
                        <span className="block text-xs font-semibold text-white">{item.title}</span>
                        <span className="block text-[11px] text-zinc-400 leading-snug mt-0.5">
                          {item.desc}
                        </span>
                      </span>
                    </label>
                  ))}
                </>
              )}
            </div>
          </div>

          {/* Background Color / Gradient */}
          <div
            className={`space-y-2.5 transition-opacity ${
              themeId === 'default' ? 'opacity-50' : 'opacity-100'
            }`}
          >
            <label className="font-mono text-[10.5px] uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Card Background Gradient</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {SNAPSHOT_BG_PRESETS.map((preset) => {
                const selected = backgroundPreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setBackgroundPreset(preset.id)}
                    className={`rounded-xl border p-2.5 text-left cursor-pointer transition-all flex items-center gap-2.5 ${
                      selected
                        ? 'border-white bg-white/[0.08]'
                        : 'border-white/[0.1] bg-white/[0.03] hover:bg-white/[0.06]'
                    }`}
                  >
                    <span
                      className="w-7 h-7 rounded-lg border border-white/25 shrink-0"
                      style={{
                        background:
                          preset.id === 'default'
                            ? 'linear-gradient(155deg, #1b1b20 0%, #09090b 100%)'
                            : preset.id === 'custom'
                              ? `linear-gradient(155deg, ${customFrom} 0%, ${customTo} 100%)`
                              : `linear-gradient(155deg, ${preset.from} 0%, ${preset.to} 100%)`,
                      }}
                    />
                    <span className="text-xs font-semibold text-white truncate">
                      {preset.label}
                    </span>
                  </button>
                );
              })}
            </div>

            {backgroundPreset === 'custom' && (
              <div className="grid grid-cols-2 gap-3 pt-1">
                <label className="space-y-1 text-xs">
                  <span className="text-zinc-400 text-[11px] block">Top-Left Color</span>
                  <div className="flex items-center gap-2 rounded-xl bg-white/[0.04] border border-white/[0.12] px-2.5 py-1.5">
                    <input
                      type="color"
                      value={customFrom}
                      onChange={(e) => setCustomFrom(e.target.value)}
                      className="w-7 h-7 rounded border-0 bg-transparent cursor-pointer shrink-0"
                    />
                    <input
                      type="text"
                      value={customFrom}
                      maxLength={7}
                      onChange={(e) => setCustomFrom(e.target.value)}
                      className="w-full bg-transparent font-mono text-xs text-white focus:outline-none"
                    />
                  </div>
                </label>

                <label className="space-y-1 text-xs">
                  <span className="text-zinc-400 text-[11px] block">Bottom-Right Color</span>
                  <div className="flex items-center gap-2 rounded-xl bg-white/[0.04] border border-white/[0.12] px-2.5 py-1.5">
                    <input
                      type="color"
                      value={customTo}
                      onChange={(e) => setCustomTo(e.target.value)}
                      className="w-7 h-7 rounded border-0 bg-transparent cursor-pointer shrink-0"
                    />
                    <input
                      type="text"
                      value={customTo}
                      maxLength={7}
                      onChange={(e) => setCustomTo(e.target.value)}
                      className="w-full bg-transparent font-mono text-xs text-white focus:outline-none"
                    />
                  </div>
                </label>
              </div>
            )}
          </div>

          {/* Auto-Expiry Date */}
          <div className="space-y-2 pt-1 border-t border-white/[0.08]">
            <label className="font-mono text-[10.5px] uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Optional Auto-Expiry Date</span>
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="px-3 py-2 rounded-xl bg-[#0b0b0e] border border-white/[0.12] text-xs text-white"
              />
              <button
                type="button"
                onClick={() => setExpiryDate('2027-01-05')}
                className="px-2.5 py-2 rounded-xl bg-white/[0.05] border border-white/[0.1] text-[11px] text-zinc-200 hover:bg-white/[0.1] cursor-pointer"
              >
                Jan 5, 2027
              </button>
              <button
                type="button"
                onClick={() => setExpiryDate('2027-01-10')}
                className="px-2.5 py-2 rounded-xl bg-white/[0.05] border border-white/[0.1] text-[11px] text-zinc-200 hover:bg-white/[0.1] cursor-pointer"
              >
                Jan 10, 2027
              </button>
              <button
                type="button"
                onClick={() => setExpiryDate('2027-01-15')}
                className="px-2.5 py-2 rounded-xl bg-white/[0.05] border border-white/[0.1] text-[11px] text-zinc-200 hover:bg-white/[0.1] cursor-pointer"
              >
                Jan 15, 2027
              </button>
              <button
                type="button"
                onClick={() => setExpiryDate('')}
                className="px-2.5 py-2 rounded-xl bg-white/[0.05] border border-white/[0.1] text-[11px] text-zinc-400 hover:text-white cursor-pointer"
              >
                No Expiry
              </button>
            </div>
            <p className="text-[11px] text-zinc-500">
              After the expiry date passes, the homepage card automatically reverts back to the default design with zero manual action.
            </p>
          </div>

          {/* Save Button */}
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-white text-zinc-950 hover:bg-zinc-200 text-xs font-bold cursor-pointer disabled:opacity-50 transition-colors"
          >
            <Save className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              {saving
                ? 'Saving Live Design…'
                : themeId === 'default'
                  ? 'Save Default Design'
                  : themeId === 'new-year'
                    ? 'Save & Publish New Year Card'
                    : 'Save & Publish Christmas Card'}
            </span>
          </button>
        </div>

        {/* Live Preview Column */}
        <div className="lg:col-span-5 rounded-2xl bg-[#111114] border border-white/[0.12] p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10.5px] uppercase tracking-wider text-zinc-400">
              Live Card Preview
            </span>
            <span className="font-mono text-[10px] text-zinc-500">
              {themeId === 'default'
                ? 'Original Default'
                : themeId === 'new-year'
                  ? 'New Year Overlay'
                  : 'Christmas Overlay'}
            </span>
          </div>

          <div className="pt-10 pb-6 px-4 sm:px-6 flex justify-center rounded-xl bg-[#07070a] border border-white/[0.06] overflow-hidden">
            <div
              className="relative glass-profile-card w-full max-w-[330px] p-4 flex flex-col gap-3"
              style={previewStyle}
            >
              {themeId !== 'default' && (
                <SnapshotThemeOverlay
                  config={draftConfig}
                  idPrefix="adminPreviewSnapshot"
                />
              )}

              <div className="relative z-10 flex items-center justify-between gap-2 pb-2 border-b border-white/[0.1]">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-zinc-200">
                  <YouTubeLogo className="w-4 h-3 shrink-0" />
                  <span>Platform &amp; Channel Snapshot</span>
                </span>
                <span className="font-mono text-[10.5px] font-semibold text-zinc-200 tabular-nums">
                  {lifetime.publishedTotal} published
                </span>
              </div>

              <div className="relative z-10 flex flex-col items-center text-center py-0.5">
                <div className="w-full max-w-[205px] aspect-[16/9] rounded-[9px] overflow-hidden border border-white/15 bg-zinc-900">
                  <img
                    src={CHANNEL.snapshotBannerUrl}
                    alt="Channel preview banner"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-center"
                  />
                </div>
                <p className="mt-2 font-display text-sm font-bold text-white leading-tight">
                  {CHANNEL.name}
                </p>
                <p className="text-[10.5px] text-zinc-300 mt-0.5">{CHANNEL.creatorName}</p>
                <div className="mt-2 flex items-center gap-2">
                  <span className="font-display text-3xl font-extrabold text-white tabular-nums leading-none">
                    {lifetime.netSubscribers}
                  </span>
                  <GreenUpArrowCircle className="w-6 h-6 shrink-0" />
                </div>
                <p className="mt-1 text-[10px] font-mono text-zinc-300">
                  net subscribers · {lifetime.totalViews} views
                </p>
              </div>

              <div className="relative z-10 grid grid-cols-2 gap-2 pt-2 border-t border-white/[0.1]">
                <div className="glass-tile p-2.5">
                  <p className="font-display text-base font-extrabold text-white leading-none">
                    IN-HUNT
                  </p>
                  <p className="text-[9.5px] text-zinc-300 mt-1">See open internships</p>
                </div>
                <div className="rounded-[12px] p-2.5 bg-gradient-to-br from-blue-600/60 via-pink-500/60 to-orange-400/60 border border-white/25">
                  <p className="font-display text-sm font-bold text-white leading-none">
                    College Space
                  </p>
                  <p className="text-[9.5px] font-mono text-white/90 mt-1">CSP · Hub</p>
                </div>
              </div>
            </div>
          </div>
          <p className="text-[11px] text-zinc-500 leading-relaxed">
            Changes remain preview-only until you click <strong className="text-zinc-300">Save</strong>. Visitors never see these admin controls.
          </p>
        </div>
      </div>
    </div>
  );
}
