import { Calendar, Globe2, Heart, MessageCircle, Share2, Users } from 'lucide-react';
import { AUDIENCE_PROFILE, CHANNEL_STATS } from '../data/channelData';
import { THEME_CLASSES } from '../theme/cardTheme';
import { Reveal } from './Reveal';

export function AudienceSection() {
  const { location, gender, ageHighlights, positioning } = AUDIENCE_PROFILE;
  const { lifetime, recent28Days } = CHANNEL_STATS;

  return (
    <section
      id="audience"
      className="py-16 sm:py-24 bg-[#09090B] fixed-bg-transparent-target border-b border-white/[0.06]"
    >
      <div className={THEME_CLASSES.container}>
        <Reveal variant="editorial">
          <div className="mb-10 sm:mb-12 max-w-2xl space-y-2.5">
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.025em] text-white [text-wrap:balance]">
              Student &amp; Family Community
            </h2>
            <p className="text-[15px] sm:text-base text-zinc-400 leading-relaxed">
              Supporting college aspirants and parents side by side with verified admissions clarity, campus ground truth, and beginner coding roadmaps across India.
            </p>
          </div>
        </Reveal>

        {/* Demographics Split Row */}
        <Reveal delay={60} variant="scale">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
            {/* Location Card */}
            <div className="framed-card p-2.5 flex flex-col justify-between">
              <div className="framed-card-inner p-5 sm:p-6 flex flex-col gap-6 flex-1">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <span className="font-mono text-xs text-zinc-400">Primary Geography</span>
                    <h3 className="font-display text-2xl font-bold text-white tracking-tight">
                      Audience Location
                    </h3>
                  </div>
                  <span className="w-10 h-10 rounded-full bg-white/[0.06] border border-white/[0.12] flex items-center justify-center text-emerald-400 shrink-0">
                    <Globe2 className="w-5 h-5" aria-hidden="true" />
                  </span>
                </div>

                <div className="space-y-3">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-base font-semibold text-white">India</span>
                    <span className="font-display text-3xl sm:text-4xl font-bold text-emerald-400 tabular-nums leading-none">
                      {location.indiaPercent}%
                    </span>
                  </div>
                  <div className="h-[5px] w-full rounded-full bg-white/[0.1] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-400"
                      style={{ width: `${location.indiaPercent}%` }}
                    />
                  </div>
                  <p className="text-sm text-zinc-300/85">
                    <span className="font-mono font-bold text-emerald-400 tabular-nums">
                      {location.indiaViews}
                    </span>{' '}
                    views from India, followed by smaller audiences in{' '}
                    <span className="text-white">{location.otherCountries.join(', ')}</span>.
                  </p>
                </div>
              </div>

              {/* Lifetime Engagement Totals Footer */}
              <div className="framed-card-footer px-4 sm:px-5 pt-4 pb-2 grid grid-cols-3 gap-3">
                <div className="space-y-1">
                  <span className="inline-flex items-center gap-1.5 text-xs text-zinc-400">
                    <Heart className="w-3.5 h-3.5 text-red-400" aria-hidden="true" />
                    <span>Likes</span>
                  </span>
                  <span className="font-display text-xl sm:text-2xl font-bold text-emerald-400 tabular-nums block leading-tight">
                    {lifetime.likes}
                  </span>
                </div>
                <div className="space-y-1">
                  <span className="inline-flex items-center gap-1.5 text-xs text-zinc-400">
                    <MessageCircle className="w-3.5 h-3.5 text-zinc-300" aria-hidden="true" />
                    <span>Comments</span>
                  </span>
                  <span className="font-display text-xl sm:text-2xl font-bold text-white tabular-nums block leading-tight">
                    {lifetime.comments}
                  </span>
                </div>
                <div className="space-y-1">
                  <span className="inline-flex items-center gap-1.5 text-xs text-zinc-400">
                    <Share2 className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                    <span>Shares</span>
                  </span>
                  <span className="font-display text-xl sm:text-2xl font-bold text-emerald-400 tabular-nums block leading-tight">
                    {lifetime.shares}
                  </span>
                </div>
              </div>
            </div>

            {/* Age & Gender Split Card */}
            <div className="framed-card p-2.5 flex flex-col justify-between">
              <div className="framed-card-inner p-5 sm:p-6 flex flex-col gap-6 flex-1">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <span className="font-mono text-xs text-zinc-400">Learners &amp; Families</span>
                    <h3 className="font-display text-2xl font-bold text-white tracking-tight">
                      Student &amp; Parent Mix
                    </h3>
                  </div>
                  <span className="w-10 h-10 rounded-full bg-white/[0.06] border border-white/[0.12] flex items-center justify-center text-white shrink-0">
                    <Users className="w-5 h-5" aria-hidden="true" />
                  </span>
                </div>

                {/* Age Bars */}
                <div className="space-y-4">
                  {ageHighlights.map((item, idx) => (
                    <div key={item.group} className="space-y-1.5">
                      <div className="flex items-baseline justify-between gap-3">
                        <div>
                          <span className="text-sm font-semibold text-white">{item.group}</span>
                          <span aria-hidden="true" className="mx-2 text-zinc-600">·</span>
                          <span className="text-xs text-zinc-400">{item.persona}</span>
                        </div>
                        <span className="font-display text-2xl font-bold text-emerald-400 tabular-nums leading-none">
                          {item.percent}%
                        </span>
                      </div>
                      <div className="h-[5px] w-full rounded-full bg-white/[0.1] overflow-hidden">
                        <div
                          className={`h-full rounded-full ${idx === 0 ? 'bg-red-400' : 'bg-emerald-400'}`}
                          style={{ width: `${item.percent}%` }}
                        />
                      </div>
                      <p className="text-xs text-zinc-400">{item.note}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Gender Bar Footer */}
              <div className="framed-card-footer px-4 sm:px-5 pt-4 pb-2 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-zinc-200">
                    Male <strong className="text-emerald-400 font-bold tabular-nums">{gender.malePercent}%</strong>
                  </span>
                  <span className="text-zinc-200">
                    Female <strong className="text-white font-bold tabular-nums">{gender.femalePercent}%</strong>
                  </span>
                </div>
                <div className="flex h-[5px] w-full rounded-full overflow-hidden bg-white/[0.1]">
                  <div
                    className="h-full bg-emerald-400"
                    style={{ width: `${gender.malePercent}%` }}
                  />
                  <div
                    className="h-full bg-white/70"
                    style={{ width: `${gender.femalePercent}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </Reveal>

        {/* Offer Match Positioning + Recent 28-Day Pulse */}
        <Reveal delay={100} variant="editorial">
          <div className="mt-6 grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5">
            {positioning.map((item) => (
              <div
                key={item.pillar}
                className="framed-card p-2.5 flex flex-col h-full"
              >
                <div className="framed-card-inner p-5 space-y-2.5 flex-1">
                  <span className="font-mono text-[11px] text-zinc-400 block">
                    How IATX Edge™ Helps
                  </span>
                  <h3 className="font-display text-lg font-bold text-white leading-snug">
                    {item.pillar}
                  </h3>
                  <p className="text-sm font-semibold text-emerald-400 leading-snug">
                    {item.bestMatch}
                  </p>
                  <p className="text-xs text-zinc-400 leading-relaxed pt-1">
                    {item.whyItConverts}
                  </p>
                </div>
              </div>
            ))}

            {/* Recent 28-Day Pulse */}
            <div className="framed-card p-2.5 flex flex-col justify-between h-full">
              <div className="framed-card-inner p-5 space-y-1 flex-1">
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-zinc-400">
                  <Calendar className="w-3.5 h-3.5 text-red-400" aria-hidden="true" />
                  <span>Last 28 Days ({recent28Days.period})</span>
                </span>
                <h3 className="font-display text-lg font-bold text-white">
                  Recent Channel Pulse
                </h3>
                <p className="text-xs text-zinc-400 pt-1">
                  Typical off-peak range: <span className="text-white font-mono tabular-nums">{recent28Days.typicalRange}</span> views.
                </p>
              </div>

              <div className="framed-card-footer px-3 pt-4 pb-2 grid grid-cols-3 gap-2">
                <div>
                  <span className="font-display text-xl font-bold text-emerald-400 tabular-nums block leading-tight">
                    {recent28Days.views}
                  </span>
                  <span className="text-[11px] text-zinc-400">Views</span>
                </div>
                <div>
                  <span className="font-display text-xl font-bold text-emerald-400 tabular-nums block leading-tight">
                    {recent28Days.watchHours}h
                  </span>
                  <span className="text-[11px] text-zinc-400">Watch hrs</span>
                </div>
                <div>
                  <span className="font-display text-xl font-bold text-white tabular-nums block leading-tight">
                    {recent28Days.impressions}
                  </span>
                  <span className="text-[11px] text-zinc-400">Impr.</span>
                </div>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
