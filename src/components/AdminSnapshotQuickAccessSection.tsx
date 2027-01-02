import { useEffect, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  Briefcase,
  Building2,
  Calculator,
  Check,
  Compass,
  Layers,
  LayoutGrid,
  ListVideo,
  Palette,
  RotateCcw,
  Save,
  Send,
  Sliders,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { OTHER_VIDEOS } from '../data/channelData';
import {
  ALTERNATE_TELEGRAM_BOTTOM,
  ALTERNATE_TILE_1,
  ALTERNATE_TILE_2,
  DEFAULT_BOTTOM_BUTTON,
  DEFAULT_SNAPSHOT_QUICK_ACCESS,
  DEFAULT_TILE_1,
  DEFAULT_TILE_2,
  SNAPSHOT_AUTO_GRADIENT_THEMES,
  SNAPSHOT_TARGET_PAGE_OPTIONS,
  adminSaveSnapshotQuickAccessConfig,
  getTileGridFrWeight,
  normalizeTelegramUrl,
  pickNextAutoThemeId,
  resolveBottomButtonAppearance,
  resolveQuickTileAppearance,
  type SnapshotAutoGradientThemeId,
  type SnapshotBottomButtonConfig,
  type SnapshotBottomColorMode,
  type SnapshotQuickAccessConfig,
  type SnapshotQuickAccessTargetPage,
  type SnapshotQuickTileConfig,
  type SnapshotTilePreset,
  type SnapshotTileSize,
  type SnapshotTilesShape,
} from '../services/snapshotQuickAccess';

interface AdminSnapshotQuickAccessSectionProps {
  adminUid: string;
  initialConfig: SnapshotQuickAccessConfig;
  onConfigSaved: (saved: SnapshotQuickAccessConfig) => void;
  onNotify: (msg: string, kind?: 'ok' | 'err') => void;
}

function TilePreviewIcon({
  page,
  lightSurface = false,
}: {
  page: SnapshotQuickAccessTargetPage;
  lightSurface?: boolean;
}) {
  const cls = lightSurface
    ? 'w-3.5 h-3.5 text-zinc-900 shrink-0'
    : 'w-3.5 h-3.5 text-zinc-200 shrink-0';
  switch (page) {
    case 'internship-hunt':
      return <Briefcase className={cls} aria-hidden="true" />;
    case 'college-decider':
      return <Sparkles className={cls} aria-hidden="true" />;
    case 'institutes':
      return <Building2 className={cls} aria-hidden="true" />;
    case 'counselling':
      return <Check className={cls} aria-hidden="true" />;
    case 'rank-predictor':
      return <Calculator className={cls} aria-hidden="true" />;
    case 'notice-board':
      return <Bell className={cls} aria-hidden="true" />;
    case 'subscription':
      return <Layers className={cls} aria-hidden="true" />;
    case 'college-space':
    default:
      return (
        <Compass
          className={`w-3.5 h-3.5 ${lightSurface ? 'text-zinc-900' : 'text-blue-200'} shrink-0`}
          aria-hidden="true"
        />
      );
  }
}

function AutoThemeShortcutPicker({
  active,
  selectedTheme,
  label,
  onSelectTheme,
  onAutoPick,
}: {
  active: boolean;
  selectedTheme: SnapshotAutoGradientThemeId;
  label: string;
  onSelectTheme: (themeId: SnapshotAutoGradientThemeId) => void;
  onAutoPick: () => void;
}) {
  return (
    <div className="space-y-2 rounded-xl bg-[#09090d] border border-white/[0.09] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-mono text-zinc-300">{label}</span>
        <button
          type="button"
          onClick={onAutoPick}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/[0.08] hover:bg-white/[0.16] border border-white/[0.15] text-[10.5px] font-semibold text-white cursor-pointer transition-colors"
        >
          <Wand2 className="w-3 h-3 text-cyan-300" aria-hidden="true" />
          <span>Auto Select Gradient</span>
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {SNAPSHOT_AUTO_GRADIENT_THEMES.map((theme) => {
          const isPicked = active && selectedTheme === theme.id;
          const shortLabel =
            theme.id === 'obsidian-blue-shimmer-auto'
              ? 'Obsidian Blue'
              : theme.id === 'obsidian-supra-green-shimmer-auto'
                ? 'Supra Green'
                : theme.id === 'simple-frosted-glass-auto'
                  ? 'Frosted'
                  : theme.label.split(' ')[0];

          if (theme.shimmerShellClass) {
            return (
              <div
                key={theme.id}
                className={`${theme.shimmerShellClass} transition-all ${
                  isPicked
                    ? 'ring-2 ring-emerald-400 ring-offset-2 ring-offset-[#09090d] scale-[1.02]'
                    : 'opacity-90 hover:opacity-100'
                }`}
                style={{ borderRadius: '9999px' }}
              >
                <button
                  type="button"
                  onClick={() => onSelectTheme(theme.id)}
                  title={`${theme.label} — ${theme.tagline}`}
                  className="group relative z-10 overflow-hidden w-full rounded-full px-2.5 py-2 flex items-center justify-between gap-1.5 text-[10.5px] font-bold transition-all cursor-pointer text-white"
                  style={{
                    ...theme.style,
                    borderWidth: 0,
                    borderStyle: 'none',
                    borderColor: 'transparent',
                    boxShadow: 'none',
                    borderRadius: '9999px',
                  }}
                >
                  <span
                    aria-hidden="true"
                    className={`${theme.shimmerSheenClass} z-0`}
                  />
                  <span className="relative z-10 truncate">{shortLabel}</span>
                  <ArrowUpRight className="relative z-10 w-3 h-3 shrink-0" aria-hidden="true" />
                </button>
              </div>
            );
          }

          return (
            <button
              key={theme.id}
              type="button"
              onClick={() => onSelectTheme(theme.id)}
              title={`${theme.label} — ${theme.tagline}`}
              className={`group rounded-full px-2.5 py-2 flex items-center justify-between gap-1.5 text-[10.5px] font-bold transition-all cursor-pointer ${
                isPicked
                  ? 'ring-2 ring-emerald-400 ring-offset-2 ring-offset-[#09090d] scale-[1.02]'
                  : 'opacity-85 hover:opacity-100'
              } ${theme.isLightSurface ? 'text-zinc-950' : 'text-white'}`}
              style={theme.style}
            >
              <span className="truncate">{shortLabel}</span>
              <ArrowUpRight className="w-3 h-3 shrink-0" aria-hidden="true" />
            </button>
          );
        })}
      </div>
      <p className="text-[10.5px] text-zinc-400">
        Selected theme:{' '}
        <span className="text-zinc-200 font-medium">
          {SNAPSHOT_AUTO_GRADIENT_THEMES.find((t) => t.id === selectedTheme)?.label}
        </span>{' '}
        ({SNAPSHOT_AUTO_GRADIENT_THEMES.find((t) => t.id === selectedTheme)?.tagline})
      </p>
    </div>
  );
}

interface TileEditorProps {
  slotLabel: string;
  slotIndex: 1 | 2;
  tilesShape: SnapshotTilesShape;
  tile: SnapshotQuickTileConfig;
  defaultPreset: SnapshotQuickTileConfig;
  alternatePreset: SnapshotQuickTileConfig;
  alternateButtonLabel: string;
  defaultButtonLabel: string;
  onChange: (next: SnapshotQuickTileConfig) => void;
}

function TileEditorCard({
  slotLabel,
  slotIndex,
  tilesShape,
  tile,
  defaultPreset,
  alternatePreset,
  alternateButtonLabel,
  defaultButtonLabel,
  onChange,
}: TileEditorProps) {
  const applyPreset = (preset: SnapshotTilePreset) => {
    if (preset === 'default') {
      onChange({ ...defaultPreset, size: tile.size });
    } else if (preset === 'alternate') {
      onChange({ ...alternatePreset, size: tile.size });
    } else {
      onChange({
        ...tile,
        preset: 'custom',
        colorMode: tile.colorMode === 'default' ? 'custom' : tile.colorMode,
      });
    }
  };

  return (
    <div className="rounded-2xl bg-[#111114] border border-white/[0.12] p-4 sm:p-5 space-y-4">
      <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
        <div>
          <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-400 block">
            Quick Access Button {slotIndex}
          </span>
          <h3 className="font-display text-sm sm:text-base font-bold text-white">
            {slotLabel}
          </h3>
        </div>
        <span className="px-2.5 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.1] font-mono text-[10px] text-zinc-300">
          {tile.preset === 'default'
            ? 'Default'
            : tile.preset === 'alternate'
              ? 'Alternate'
              : 'Custom'}
        </span>
      </div>

      {/* Preset Selector */}
      <div className="space-y-1.5">
        <label className="text-[11px] font-mono uppercase tracking-wider text-zinc-400 block">
          Quick Preset Mode
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => applyPreset('default')}
            className={`px-3 py-2 rounded-xl border text-left text-xs font-semibold transition-all cursor-pointer ${
              tile.preset === 'default'
                ? 'bg-white text-zinc-950 border-white'
                : 'bg-white/[0.04] text-zinc-300 border-white/[0.1] hover:bg-white/[0.08]'
            }`}
          >
            {defaultButtonLabel}
          </button>
          <button
            type="button"
            onClick={() => applyPreset('alternate')}
            className={`px-3 py-2 rounded-xl border text-left text-xs font-semibold transition-all cursor-pointer ${
              tile.preset === 'alternate'
                ? 'bg-emerald-400 text-zinc-950 border-emerald-300'
                : 'bg-white/[0.04] text-zinc-300 border-white/[0.1] hover:bg-white/[0.08]'
            }`}
          >
            {alternateButtonLabel}
          </button>
          <button
            type="button"
            onClick={() => applyPreset('custom')}
            className={`px-3 py-2 rounded-xl border text-left text-xs font-semibold transition-all cursor-pointer ${
              tile.preset === 'custom'
                ? 'bg-blue-400 text-zinc-950 border-blue-300'
                : 'bg-white/[0.04] text-zinc-300 border-white/[0.1] hover:bg-white/[0.08]'
            }`}
          >
            Custom Text &amp; Page
          </button>
        </div>
      </div>

      {/* Size Selector (Card Proportions) */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">
            Button Width / Size
          </label>
          {tilesShape === 'pill' && (
            <span className="text-[10px] font-mono text-cyan-300">
              50% Pill shape active (adjusts pill width)
            </span>
          )}
        </div>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { id: 'sm', label: 'Small' },
              { id: 'md', label: 'Medium (Default)' },
              { id: 'lg', label: 'Large' },
            ] as { id: SnapshotTileSize; label: string }[]
          ).map((sz) => (
            <button
              key={sz.id}
              type="button"
              onClick={() => onChange({ ...tile, size: sz.id })}
              className={`px-2.5 py-2 rounded-lg border text-xs font-semibold transition-all cursor-pointer ${
                tile.size === sz.id
                  ? 'bg-white/[0.16] border-white/60 text-white'
                  : 'bg-white/[0.03] border-white/[0.08] text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {sz.label}
            </button>
          ))}
        </div>
      </div>

      {/* Editable Labels + Target Page */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <label className="space-y-1 block">
          <span className="text-[11px] font-mono text-zinc-400">Top Tag Text</span>
          <input
            type="text"
            maxLength={40}
            value={tile.kickerLabel}
            onChange={(e) =>
              onChange({
                ...tile,
                kickerLabel: e.target.value,
              })
            }
            placeholder={defaultPreset.kickerLabel}
            className="w-full px-3 py-2 rounded-lg bg-[#09090d] border border-white/[0.14] text-xs text-white focus:outline-none focus:border-white/40"
          />
        </label>

        <label className="space-y-1 block">
          <span className="text-[11px] font-mono text-zinc-400">Target Page</span>
          <select
            value={tile.targetPage}
            onChange={(e) =>
              onChange({
                ...tile,
                preset: 'custom',
                targetPage: e.target.value as SnapshotQuickAccessTargetPage,
              })
            }
            className="w-full px-3 py-2 rounded-lg bg-[#09090d] border border-white/[0.14] text-xs text-white focus:outline-none focus:border-white/40"
          >
            {SNAPSHOT_TARGET_PAGE_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1 block">
          <span className="text-[11px] font-mono text-zinc-400">Main Button Title</span>
          <input
            type="text"
            maxLength={48}
            value={tile.title}
            onChange={(e) =>
              onChange({
                ...tile,
                title: e.target.value,
              })
            }
            placeholder={defaultPreset.title}
            className="w-full px-3 py-2 rounded-lg bg-[#09090d] border border-white/[0.14] text-xs text-white focus:outline-none focus:border-white/40"
          />
        </label>

        <label className="space-y-1 block">
          <span className="text-[11px] font-mono text-zinc-400">Subtitle</span>
          <input
            type="text"
            maxLength={80}
            value={tile.subtitle}
            onChange={(e) =>
              onChange({
                ...tile,
                subtitle: e.target.value,
              })
            }
            placeholder={defaultPreset.subtitle}
            className="w-full px-3 py-2 rounded-lg bg-[#09090d] border border-white/[0.14] text-xs text-white focus:outline-none focus:border-white/40"
          />
        </label>

        <label className="space-y-1 block sm:col-span-2">
          <span className="text-[11px] font-mono text-zinc-400">Bottom Action Text</span>
          <input
            type="text"
            maxLength={40}
            value={tile.ctaLabel}
            onChange={(e) =>
              onChange({
                ...tile,
                ctaLabel: e.target.value,
              })
            }
            placeholder={defaultPreset.ctaLabel}
            className="w-full px-3 py-2 rounded-lg bg-[#09090d] border border-white/[0.14] text-xs text-white focus:outline-none focus:border-white/40"
          />
        </label>
      </div>

      {/* Independent Color / Complex Gradient Shortcut Controls */}
      <div className="pt-2 border-t border-white/[0.08] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
            <Palette className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
            <span>Button Theme &amp; Color</span>
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onChange({ ...tile, colorMode: 'default' })}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border cursor-pointer transition-colors ${
                tile.colorMode === 'default'
                  ? 'bg-white text-zinc-950 border-white'
                  : 'bg-white/[0.04] text-zinc-300 border-white/[0.1]'
              }`}
            >
              Default
            </button>
            <button
              type="button"
              onClick={() => onChange({ ...tile, colorMode: 'auto-theme' })}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border cursor-pointer transition-colors ${
                tile.colorMode === 'auto-theme'
                  ? 'bg-cyan-300 text-zinc-950 border-cyan-200'
                  : 'bg-white/[0.04] text-zinc-300 border-white/[0.1]'
              }`}
            >
              Auto Themes ({SNAPSHOT_AUTO_GRADIENT_THEMES.length})
            </button>
            <button
              type="button"
              onClick={() => onChange({ ...tile, colorMode: 'custom' })}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border cursor-pointer transition-colors ${
                tile.colorMode === 'custom'
                  ? 'bg-emerald-400 text-zinc-950 border-emerald-300'
                  : 'bg-white/[0.04] text-zinc-300 border-white/[0.1]'
              }`}
            >
              Color Slider
            </button>
          </div>
        </div>

        <AutoThemeShortcutPicker
          active={tile.colorMode === 'auto-theme'}
          selectedTheme={tile.autoTheme}
          label="Complex Gradient Theme Shortcuts"
          onSelectTheme={(autoTheme) =>
            onChange({
              ...tile,
              colorMode: 'auto-theme',
              autoTheme,
            })
          }
          onAutoPick={() =>
            onChange({
              ...tile,
              colorMode: 'auto-theme',
              autoTheme: pickNextAutoThemeId(tile.autoTheme),
            })
          }
        />

        {tile.colorMode === 'custom' && (
          <div className="space-y-2.5 rounded-xl bg-[#09090d] border border-white/[0.08] p-3">
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400">
                <span>Hue Slider</span>
                <span className="inline-flex items-center gap-1.5 text-zinc-200">
                  <span
                    aria-hidden="true"
                    className="w-3.5 h-3.5 rounded-sm border border-white/30 inline-block"
                    style={{
                      backgroundColor: `hsl(${tile.colorHue}, ${tile.colorIntensity}%, 42%)`,
                    }}
                  />
                  {tile.colorHue}°
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={360}
                value={tile.colorHue}
                onChange={(e) =>
                  onChange({
                    ...tile,
                    colorMode: 'custom',
                    colorHue: Number(e.target.value),
                  })
                }
                aria-label={`${slotLabel} color hue slider`}
                className="w-full h-2.5 rounded-full appearance-none cursor-pointer"
                style={{
                  background:
                    'linear-gradient(to right, #ef4444, #f59e0b, #eab308, #22c55e, #06b6d4, #3b82f6, #8b5cf6, #ec4899, #ef4444)',
                }}
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400">
                <span>Color Intensity</span>
                <span className="text-zinc-200">{tile.colorIntensity}%</span>
              </div>
              <input
                type="range"
                min={20}
                max={95}
                value={tile.colorIntensity}
                onChange={(e) =>
                  onChange({
                    ...tile,
                    colorMode: 'custom',
                    colorIntensity: Number(e.target.value),
                  })
                }
                aria-label={`${slotLabel} color intensity slider`}
                className="w-full h-2 rounded-full appearance-none cursor-pointer bg-zinc-700 accent-white"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function AdminSnapshotQuickAccessSection({
  adminUid,
  initialConfig,
  onConfigSaved,
  onNotify,
}: AdminSnapshotQuickAccessSectionProps) {
  const [tilesShape, setTilesShape] = useState<SnapshotTilesShape>(initialConfig.tilesShape);
  const [tile1, setTile1] = useState<SnapshotQuickTileConfig>(initialConfig.tile1);
  const [tile2, setTile2] = useState<SnapshotQuickTileConfig>(initialConfig.tile2);
  const [bottom, setBottom] = useState<SnapshotBottomButtonConfig>(initialConfig.bottom);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setTilesShape(initialConfig.tilesShape);
    setTile1(initialConfig.tile1);
    setTile2(initialConfig.tile2);
    setBottom(initialConfig.bottom);
  }, [initialConfig]);

  const handleAutoStyleAll = () => {
    const next1 = pickNextAutoThemeId(tile1.autoTheme);
    const next2 = pickNextAutoThemeId(next1);
    const nextBot = pickNextAutoThemeId(next2);
    setTile1((prev) => ({ ...prev, colorMode: 'auto-theme', autoTheme: next1 }));
    setTile2((prev) => ({ ...prev, colorMode: 'auto-theme', autoTheme: next2 }));
    setBottom((prev) => ({ ...prev, colorMode: 'auto-theme', autoTheme: nextBot }));
  };

  const handleSave = async () => {
    if (bottom.mode === 'telegram' && !normalizeTelegramUrl(bottom.telegramUrl)) {
      onNotify('Enter a valid Telegram group URL starting with https:// before saving.', 'err');
      return;
    }
    setSaving(true);
    try {
      const saved = await adminSaveSnapshotQuickAccessConfig(adminUid, {
        tilesShape,
        tile1,
        tile2,
        bottom,
      });
      onConfigSaved(saved);
      onNotify('Snapshot Quick Access & bottom button settings saved live.');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Unable to save Snapshot Quick Access settings.',
        'err'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleResetAll = async () => {
    setSaving(true);
    try {
      const saved = await adminSaveSnapshotQuickAccessConfig(
        adminUid,
        DEFAULT_SNAPSHOT_QUICK_ACCESS
      );
      setTilesShape(saved.tilesShape);
      setTile1(saved.tile1);
      setTile2(saved.tile2);
      setBottom(saved.bottom);
      onConfigSaved(saved);
      onNotify('Snapshot Quick Access buttons reset to original defaults.');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Unable to reset Snapshot Quick Access settings.',
        'err'
      );
    } finally {
      setSaving(false);
    }
  };

  const gridTemplateColumns =
    tile1.size === tile2.size
      ? 'repeat(2, minmax(0, 1fr))'
      : `${getTileGridFrWeight(tile1.size)}fr ${getTileGridFrWeight(tile2.size)}fr`;

  const bottomAppearance = resolveBottomButtonAppearance(bottom);

  return (
    <div className="space-y-5 pt-4 border-t border-white/[0.1]">
      {/* Header Banner */}
      <div className="rounded-2xl bg-[#111114] border border-white/[0.12] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <h2 className="font-display text-base sm:text-lg font-bold text-white flex items-center gap-2">
            <Sliders className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
            <span>Quick Access Buttons &amp; Bottom Action Control</span>
          </h2>
          <p className="text-xs text-zinc-400 leading-relaxed max-w-2xl">
            Customize the two Quick Access buttons inside <strong className="text-zinc-200">Platform &amp; Channel Snapshot</strong> (switch between standard cards or compact 50% rounded pills, apply any of the {SNAPSHOT_AUTO_GRADIENT_THEMES.length} gradient themes or custom sliders separately on all 3 buttons, or swap bottom Archive to Telegram).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleAutoStyleAll}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-cyan-400/15 border border-cyan-300/40 text-xs font-semibold text-cyan-200 hover:bg-cyan-400/25 cursor-pointer disabled:opacity-50"
          >
            <Wand2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Auto Theme All 3</span>
          </button>

          <button
            type="button"
            onClick={() => void handleResetAll()}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.06] border border-white/[0.12] text-xs font-medium text-zinc-200 hover:bg-white/[0.12] cursor-pointer disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset Buttons</span>
          </button>

          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-zinc-950 font-display text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-50 transition-colors"
          >
            <Save className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{saving ? 'Saving...' : 'Save Quick Access'}</span>
          </button>
        </div>
      </div>

      {/* Quick Access Shape Mode Selector (Affects BOTH buttons together) */}
      <div className="rounded-2xl bg-[#111114] border border-white/[0.12] p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <LayoutGrid className="w-4 h-4 text-cyan-300 shrink-0" aria-hidden="true" />
            <div>
              <h3 className="font-display text-sm font-bold text-white">
                Quick Access Button Shape (Applies to Both Buttons)
              </h3>
              <p className="text-[11px] text-zinc-400">
                Keep full rectangular tile cards or switch both Quick Access buttons to sleek 50% border-radius normal pill buttons.
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setTilesShape('cards')}
            className={`rounded-xl border p-3.5 text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
              tilesShape === 'cards'
                ? 'bg-white/[0.12] border-white/60 text-white'
                : 'bg-[#09090d] border-white/[0.1] text-zinc-300 hover:bg-white/[0.05]'
            }`}
          >
            <div className="space-y-0.5">
              <span className="font-display text-xs sm:text-sm font-bold block">
                Standard Rectangular Cards
              </span>
              <span className="text-[11px] text-zinc-400 block">
                Uses Small / Medium / Large tile card layout with subtitle &amp; action footer
              </span>
            </div>
            <span className="w-10 h-7 rounded-[8px] border border-white/40 bg-white/[0.08] shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => setTilesShape('pill')}
            className={`rounded-xl border p-3.5 text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
              tilesShape === 'pill'
                ? 'bg-cyan-500/15 border-cyan-300/70 text-white'
                : 'bg-[#09090d] border-white/[0.1] text-zinc-300 hover:bg-white/[0.05]'
            }`}
          >
            <div className="space-y-0.5">
              <span className="font-display text-xs sm:text-sm font-bold block">
                Compact 50% Rounded Pill Buttons (Both)
              </span>
              <span className="text-[11px] text-zinc-400 block">
                Converts both tiles into normal-height capsule pill buttons matching theme shortcuts
              </span>
            </div>
            <span className="w-12 h-6 rounded-full border border-cyan-300/70 bg-gradient-to-r from-sky-400/80 to-indigo-500/80 shrink-0" />
          </button>
        </div>
      </div>

      {/* Tile 1 + Tile 2 Editors */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        <TileEditorCard
          slotLabel="Left Button (Default: IN-HUNT)"
          slotIndex={1}
          tilesShape={tilesShape}
          tile={tile1}
          defaultPreset={DEFAULT_TILE_1}
          alternatePreset={ALTERNATE_TILE_1}
          defaultButtonLabel="Default: IN-HUNT"
          alternateButtonLabel="Alt: College Decider"
          onChange={setTile1}
        />

        <TileEditorCard
          slotLabel="Right Button (Default: Free Hub / College Space)"
          slotIndex={2}
          tilesShape={tilesShape}
          tile={tile2}
          defaultPreset={DEFAULT_TILE_2}
          alternatePreset={ALTERNATE_TILE_2}
          defaultButtonLabel="Default: College Space"
          alternateButtonLabel="Alt: Research Institutes"
          onChange={setTile2}
        />
      </div>

      {/* Bottom Action Button Editor + Live Snapshot Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 rounded-2xl bg-[#111114] border border-white/[0.12] p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
            <div>
              <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-400 block">
                Bottom Full-Width Button (Button 3)
              </span>
              <h3 className="font-display text-sm sm:text-base font-bold text-white">
                Other Videos Archive / Telegram Group
              </h3>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.1] font-mono text-[10px] text-zinc-300">
              {bottom.mode === 'telegram' ? 'Telegram Group' : 'Videos Archive'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() =>
                setBottom({
                  ...DEFAULT_BOTTOM_BUTTON,
                  telegramUrl: bottom.telegramUrl,
                  autoTheme: bottom.autoTheme,
                })
              }
              className={`rounded-xl border p-3 text-left transition-all cursor-pointer space-y-1 ${
                bottom.mode === 'archive'
                  ? 'bg-emerald-500/15 border-emerald-400/60 text-white'
                  : 'bg-white/[0.03] border-white/[0.1] text-zinc-300 hover:bg-white/[0.06]'
              }`}
            >
              <div className="flex items-center gap-2 font-display text-xs sm:text-sm font-bold">
                <ListVideo className="w-4 h-4 text-emerald-300 shrink-0" aria-hidden="true" />
                <span>Default: Other Videos Archive</span>
              </div>
              <p className="text-[11px] text-zinc-400">
                Opens the Other Videos Archive popup with direct YouTube links.
              </p>
            </button>

            <button
              type="button"
              onClick={() =>
                setBottom({
                  ...ALTERNATE_TELEGRAM_BOTTOM,
                  telegramUrl: bottom.telegramUrl || ALTERNATE_TELEGRAM_BOTTOM.telegramUrl,
                  autoTheme: bottom.autoTheme,
                })
              }
              className={`rounded-xl border p-3 text-left transition-all cursor-pointer space-y-1 ${
                bottom.mode === 'telegram'
                  ? 'bg-sky-500/15 border-sky-400/60 text-white'
                  : 'bg-white/[0.03] border-white/[0.1] text-zinc-300 hover:bg-white/[0.06]'
              }`}
            >
              <div className="flex items-center gap-2 font-display text-xs sm:text-sm font-bold">
                <Send className="w-4 h-4 text-sky-300 shrink-0" aria-hidden="true" />
                <span>Alt: Visit us on Telegram</span>
              </div>
              <p className="text-[11px] text-zinc-400">
                Redirects visitors directly to your general Telegram group link.
              </p>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label className="space-y-1 block">
              <span className="text-[11px] font-mono text-zinc-400">
                Button Headline {bottom.mode === 'archive' ? '(blank = auto count)' : ''}
              </span>
              <input
                type="text"
                maxLength={60}
                value={bottom.label}
                onChange={(e) => setBottom({ ...bottom, label: e.target.value })}
                placeholder={
                  bottom.mode === 'telegram'
                    ? 'Visit us on Telegram'
                    : `Other Videos Archive (${OTHER_VIDEOS.length})`
                }
                className="w-full px-3 py-2 rounded-lg bg-[#09090d] border border-white/[0.14] text-xs text-white focus:outline-none focus:border-white/40"
              />
            </label>

            <label className="space-y-1 block">
              <span className="text-[11px] font-mono text-zinc-400">Subtitle</span>
              <input
                type="text"
                maxLength={120}
                value={bottom.subtitle}
                onChange={(e) => setBottom({ ...bottom, subtitle: e.target.value })}
                placeholder="Join our general Telegram group & live updates"
                className="w-full px-3 py-2 rounded-lg bg-[#09090d] border border-white/[0.14] text-xs text-white focus:outline-none focus:border-white/40"
              />
            </label>

            {bottom.mode === 'telegram' && (
              <label className="space-y-1 block sm:col-span-2">
                <span className="text-[11px] font-mono text-sky-300">
                  General Telegram Group Link (Required)
                </span>
                <input
                  type="url"
                  maxLength={512}
                  value={bottom.telegramUrl}
                  onChange={(e) => setBottom({ ...bottom, telegramUrl: e.target.value })}
                  placeholder="https://t.me/your_group_link"
                  className="w-full px-3 py-2 rounded-lg bg-[#09090d] border border-sky-400/40 text-xs text-white focus:outline-none focus:border-sky-300"
                />
              </label>
            )}
          </div>

          {/* Bottom button color modes + Auto Themes + Slider */}
          <div className="pt-2 border-t border-white/[0.08] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">
                Bottom Button Theme &amp; Color
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'default', label: 'Default' },
                    { id: 'telegram-blue', label: 'Telegram Blue' },
                    { id: 'auto-theme', label: `Auto Themes (${SNAPSHOT_AUTO_GRADIENT_THEMES.length})` },
                    { id: 'custom', label: 'Color Slider' },
                  ] as { id: SnapshotBottomColorMode; label: string }[]
                ).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setBottom({ ...bottom, colorMode: c.id })}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border cursor-pointer transition-colors ${
                      bottom.colorMode === c.id
                        ? 'bg-white text-zinc-950 border-white'
                        : 'bg-white/[0.04] text-zinc-300 border-white/[0.1]'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            <AutoThemeShortcutPicker
              active={bottom.colorMode === 'auto-theme'}
              selectedTheme={bottom.autoTheme}
              label="Bottom Button Gradient Theme Shortcuts"
              onSelectTheme={(autoTheme) =>
                setBottom({
                  ...bottom,
                  colorMode: 'auto-theme',
                  autoTheme,
                })
              }
              onAutoPick={() =>
                setBottom({
                  ...bottom,
                  colorMode: 'auto-theme',
                  autoTheme: pickNextAutoThemeId(bottom.autoTheme),
                })
              }
            />

            {bottom.colorMode === 'custom' && (
              <div className="space-y-2 rounded-xl bg-[#09090d] border border-white/[0.08] p-3">
                <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400">
                  <span>Hue: {bottom.colorHue}°</span>
                  <span>Intensity: {bottom.colorIntensity}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={360}
                  value={bottom.colorHue}
                  onChange={(e) =>
                    setBottom({
                      ...bottom,
                      colorMode: 'custom',
                      colorHue: Number(e.target.value),
                    })
                  }
                  aria-label="Bottom button color hue slider"
                  className="w-full h-2.5 rounded-full appearance-none cursor-pointer"
                  style={{
                    background:
                      'linear-gradient(to right, #ef4444, #f59e0b, #eab308, #22c55e, #06b6d4, #3b82f6, #8b5cf6, #ec4899, #ef4444)',
                  }}
                />
                <input
                  type="range"
                  min={20}
                  max={95}
                  value={bottom.colorIntensity}
                  onChange={(e) =>
                    setBottom({
                      ...bottom,
                      colorMode: 'custom',
                      colorIntensity: Number(e.target.value),
                    })
                  }
                  aria-label="Bottom button color intensity slider"
                  className="w-full h-2 rounded-full appearance-none cursor-pointer bg-zinc-700 accent-white"
                />
              </div>
            )}
          </div>
        </div>

        {/* Live Snapshot Footer Preview */}
        <div className="lg:col-span-5 rounded-2xl bg-[#111114] border border-white/[0.12] p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span className="font-mono uppercase tracking-wider text-[10.5px]">
              Live Quick Access Preview
            </span>
            <span className="font-mono text-[10.5px] text-emerald-400">
              {tilesShape === 'pill'
                ? '50% PILL MODE'
                : `${tile1.size.toUpperCase()} / ${tile2.size.toUpperCase()}`}
            </span>
          </div>

          <div className="rounded-2xl bg-[#09090d] border border-white/[0.1] p-3.5 space-y-3">
            <div className="flex items-center justify-between text-[11px] text-zinc-500">
              <span>Quick Access</span>
              <span className="font-mono">Live</span>
            </div>

            <div className="grid gap-2 items-stretch" style={{ gridTemplateColumns }}>
              {[tile1, tile2].map((tile, idx) => {
                const {
                  style: customStyle,
                  isLightSurface,
                  shimmerShellClass,
                  shimmerSheenClass,
                } = resolveQuickTileAppearance(tile);
                const isDefaultCsp = idx === 1 && tile.colorMode === 'default';

                if (tilesShape === 'pill') {
                  const pillInner = (
                    <div
                      style={
                        shimmerShellClass
                          ? {
                              ...customStyle,
                              borderWidth: 0,
                              borderStyle: 'none',
                              borderColor: 'transparent',
                              boxShadow: 'none',
                              borderRadius: '9999px',
                            }
                          : customStyle
                      }
                      className={`relative z-10 overflow-hidden w-full rounded-full px-3.5 py-2.5 min-h-[44px] flex items-center justify-between gap-2 transition-all min-w-0 ${
                        shimmerShellClass ? '' : 'border'
                      } ${
                        customStyle
                          ? ''
                          : isDefaultCsp
                            ? 'bg-gradient-to-r from-violet-900/75 via-indigo-900/65 to-sky-900/75 border-white/25'
                            : 'bg-white/[0.06] border-white/[0.16]'
                      } ${isLightSurface ? 'text-zinc-950' : 'text-white'}`}
                    >
                      {shimmerSheenClass && (
                        <span aria-hidden="true" className={`${shimmerSheenClass} z-0`} />
                      )}
                      <span className="relative z-10 inline-flex items-center gap-1.5 min-w-0">
                        <TilePreviewIcon page={tile.targetPage} lightSurface={isLightSurface} />
                        <span className="font-display text-xs font-bold truncate">
                          {tile.title}
                        </span>
                      </span>
                      <ArrowUpRight
                        className={`relative z-10 w-3.5 h-3.5 shrink-0 ${
                          isLightSurface ? 'text-zinc-800' : 'text-zinc-200'
                        }`}
                        aria-hidden="true"
                      />
                    </div>
                  );

                  if (shimmerShellClass) {
                    return (
                      <div
                        key={idx}
                        className={`${shimmerShellClass} min-w-0`}
                        style={{ borderRadius: '9999px' }}
                      >
                        {pillInner}
                      </div>
                    );
                  }
                  return <div key={idx} className="min-w-0">{pillInner}</div>;
                }

                const sizePad =
                  tile.size === 'sm'
                    ? 'p-2.5 gap-1.5'
                    : tile.size === 'lg'
                      ? 'p-3.5 gap-2.5'
                      : 'p-3 gap-2';
                const titleSize =
                  tile.size === 'sm'
                    ? 'text-[14px]'
                    : tile.size === 'lg'
                      ? 'text-[21px]'
                      : 'text-[17px]';

                const cardInner = (
                  <div
                    style={
                      shimmerShellClass
                        ? {
                            ...customStyle,
                            borderWidth: 0,
                            borderStyle: 'none',
                            borderColor: 'transparent',
                            boxShadow: 'none',
                            borderRadius: '12px',
                          }
                        : customStyle
                    }
                    className={`relative z-10 overflow-hidden w-full h-full flex flex-col justify-between transition-all min-w-0 ${sizePad} ${
                      shimmerShellClass ? '' : 'rounded-[14px] border'
                    } ${
                      customStyle
                        ? ''
                        : isDefaultCsp
                          ? 'bg-gradient-to-br from-violet-900/70 via-indigo-900/60 to-sky-900/65 border-white/25'
                          : 'bg-white/[0.05] border-white/[0.12]'
                    }`}
                  >
                    {shimmerSheenClass && (
                      <span aria-hidden="true" className={`${shimmerSheenClass} z-0`} />
                    )}
                    <div className="relative z-10 space-y-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`inline-flex items-center gap-1 font-mono text-[10px] font-medium truncate ${
                            isLightSurface ? 'text-zinc-800' : 'text-zinc-200'
                          }`}
                        >
                          <TilePreviewIcon page={tile.targetPage} lightSurface={isLightSurface} />
                          <span className="truncate">{tile.kickerLabel}</span>
                        </span>
                        <ArrowUpRight
                          className={`w-3 h-3 shrink-0 ${
                            isLightSurface ? 'text-zinc-700' : 'text-zinc-300'
                          }`}
                          aria-hidden="true"
                        />
                      </div>
                      <span
                        className={`font-display font-extrabold block leading-tight truncate ${titleSize} ${
                          isLightSurface ? 'text-zinc-950' : 'text-white'
                        }`}
                      >
                        {tile.title}
                      </span>
                      <span
                        className={`text-[10.5px] block leading-tight truncate ${
                          isLightSurface ? 'text-zinc-800/90' : 'text-zinc-200/90'
                        }`}
                      >
                        {tile.subtitle}
                      </span>
                    </div>
                    <div
                      className={`relative z-10 pt-1.5 border-t flex items-center justify-between gap-1 text-[10px] font-mono font-semibold ${
                        isLightSurface
                          ? 'border-zinc-950/15 text-zinc-900'
                          : 'border-white/[0.12] text-zinc-200'
                      }`}
                    >
                      <span className="truncate">{tile.ctaLabel}</span>
                      <ArrowRight className="w-3 h-3 shrink-0" aria-hidden="true" />
                    </div>
                  </div>
                );

                if (shimmerShellClass) {
                  return (
                    <div
                      key={idx}
                      className={`${shimmerShellClass} h-full min-w-0`}
                      style={{ borderRadius: '14px' }}
                    >
                      {cardInner}
                    </div>
                  );
                }
                return <div key={idx} className="h-full min-w-0">{cardInner}</div>;
              })}
            </div>

            {(() => {
              const bottomInner = (
                <div
                  style={
                    bottomAppearance.shimmerShellClass
                      ? {
                          ...bottomAppearance.style,
                          borderWidth: 0,
                          borderStyle: 'none',
                          borderColor: 'transparent',
                          boxShadow: 'none',
                          borderRadius: '9999px',
                        }
                      : bottomAppearance.style
                  }
                  className={`relative z-10 overflow-hidden w-full px-3.5 py-2.5 rounded-full flex items-center justify-between gap-3 ${
                    bottomAppearance.shimmerShellClass ? '' : 'border'
                  } ${
                    !bottomAppearance.style
                      ? 'btn-quick-green-pill'
                      : bottomAppearance.isLightSurface
                        ? 'text-zinc-950'
                        : 'text-white'
                  }`}
                >
                  {bottomAppearance.shimmerSheenClass && (
                    <span
                      aria-hidden="true"
                      className={`${bottomAppearance.shimmerSheenClass} z-0`}
                    />
                  )}
                  <div className="relative z-10 flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                        bottomAppearance.isLightSurface
                          ? 'bg-zinc-950 text-white'
                          : 'bg-zinc-200/90 text-[#09090B]'
                      }`}
                    >
                      {bottom.mode === 'telegram' ? (
                        <Send className="w-3.5 h-3.5" strokeWidth={2.3} aria-hidden="true" />
                      ) : (
                        <ListVideo className="w-3.5 h-3.5" strokeWidth={2.4} aria-hidden="true" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <span
                        className={`text-[12.5px] font-semibold block leading-tight truncate ${
                          bottomAppearance.isLightSurface ? 'text-zinc-950' : 'text-white'
                        }`}
                      >
                        {bottom.label.trim()
                          ? bottom.label
                          : bottom.mode === 'telegram'
                            ? 'Visit us on Telegram'
                            : `Other Videos Archive (${OTHER_VIDEOS.length})`}
                      </span>
                      <span
                        className={`text-[10px] block truncate ${
                          bottomAppearance.isLightSurface ? 'text-zinc-800/90' : 'text-zinc-300/85'
                        }`}
                      >
                        {bottom.subtitle}
                      </span>
                    </div>
                  </div>
                  <ArrowUpRight
                    className={`relative z-10 w-4 h-4 shrink-0 ${
                      bottomAppearance.isLightSurface ? 'text-zinc-800' : 'text-zinc-200'
                    }`}
                    aria-hidden="true"
                  />
                </div>
              );

              if (bottomAppearance.shimmerShellClass) {
                return (
                  <div
                    className={`${bottomAppearance.shimmerShellClass} w-full`}
                    style={{ borderRadius: '9999px' }}
                  >
                    {bottomInner}
                  </div>
                );
              }
              return bottomInner;
            })()}
          </div>
        </div>
      </div>
    </div>
  );
}
