import { useState, type FormEvent } from 'react';
import { ArrowUpRight, Mail, MessageSquare, Send } from 'lucide-react';
import { CHANNEL } from '../data/channelData';
import { BRAND_INFO, PageId } from '../data/iatxPortalData';
import { submitEnquiry, submitFeedback, type FeedbackCategory } from '../services/support';
import { THEME_CLASSES } from '../theme/cardTheme';
import { useFirebase } from './FirebaseProvider';
import { Reveal } from './Reveal';
import { IatxLogo } from './Logo';
import { YouTubeLogo } from './YouTubeIcons';

interface ContactFooterProps {
  onNavigatePage: (page: PageId) => void;
  /** Shifts footer cleanly right of the fixed 248px desktop sidebar on light workspace pages. */
  offsetForSidebar?: boolean;
  /** Visual surface theme; defaults to dark for editorial pages and light for Rank Predictor / College Decider. */
  theme?: 'dark' | 'light';
}

export function ContactFooter({
  onNavigatePage,
  offsetForSidebar = false,
  theme = 'dark',
}: ContactFooterProps) {
  const isLight = theme === 'light';
  const { user } = useFirebase();
  const [formOpen, setFormOpen] = useState<'enquiry' | 'feedback' | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [category, setCategory] = useState<FeedbackCategory>('counselling');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formStatus, setFormStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleSubmitForm = async (e: FormEvent) => {
    e.preventDefault();
    setFormStatus(null);
    setSubmitting(true);
    try {
      if (formOpen === 'enquiry') {
        await submitEnquiry({ name, email, message });
        setFormStatus({ type: 'ok', text: 'Enquiry sent! We received your message securely.' });
      } else if (formOpen === 'feedback') {
        await submitFeedback({ userId: user?.uid ?? null, category, message });
        setFormStatus({ type: 'ok', text: 'Thank you for your feedback!' });
      }
      setName('');
      setEmail('');
      setMessage('');
    } catch (err) {
      setFormStatus({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to send right now. Please try again shortly.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer
      id="contact"
      className={`relative overflow-x-clip ${
        isLight
          ? 'bg-transparent text-[#0F171E]'
          : 'bg-[#09090B] fixed-bg-transparent-target text-[#FAFAFA]'
      } ${
        offsetForSidebar
          ? 'z-0 [@media(min-width:1024px)_and_(min-height:500px)]:ml-[248px] print:ml-0'
          : 'z-10'
      }`}
    >
      <div className={`${THEME_CLASSES.container} py-16 sm:py-24`}>
        <Reveal variant="scale">
          <div
            className={`${
              isLight
                ? 'rounded-3xl bg-white/88 backdrop-blur-md border border-[#0F171E]/[0.07] shadow-[0_18px_46px_-22px_rgba(30,27,75,0.12),inset_0_1px_0_rgba(255,255,255,0.95)]'
                : 'obsidian-card'
            } p-5 sm:p-10 ${offsetForSidebar ? 'xl:p-12' : 'lg:p-12'} overflow-hidden`}
          >
            <div className={`flex flex-col ${offsetForSidebar ? 'xl:flex-row xl:items-center' : 'lg:flex-row lg:items-center'} justify-between gap-6 sm:gap-8`}>
              <div className="space-y-3 max-w-xl min-w-0">
                <div className="flex items-center gap-3 sm:gap-3.5 min-w-0">
                  <span
                    className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shrink-0 border ${
                      isLight
                        ? 'bg-[#F1F5F9] border-[#0F171E]/[0.08]'
                        : 'bg-white/[0.06] border-white/[0.12]'
                    }`}
                  >
                    <YouTubeLogo className="w-6 h-4 sm:w-7 sm:h-5" />
                  </span>
                  <h2
                    className={`font-display text-xl sm:text-4xl font-bold tracking-[-0.025em] [text-wrap:balance] min-w-0 ${
                      isLight ? 'text-[#0F171E]' : 'text-white'
                    }`}
                  >
                    Need Guidance or Have a Question?
                  </h2>
                </div>
                <p
                  className={`text-sm sm:text-[15px] leading-relaxed ${
                    isLight ? 'text-[#475569]' : 'text-zinc-300/85'
                  }`}
                >
                  Reach out for IAT/NEST counselling queries, College Space feedback, or campus &amp; educational collaborations — backed by{' '}
                  <strong
                    className={`font-bold tabular-nums ${
                      isLight ? 'text-[#047857]' : 'text-emerald-400'
                    }`}
                  >
                    356K+
                  </strong>{' '}
                  views across students and families across India.
                </p>
              </div>

              <div
                className={`w-52 sm:w-56 ${offsetForSidebar ? 'xl:w-60' : 'lg:w-60'} aspect-[16/10] shrink-0 self-center ${offsetForSidebar ? 'xl:self-auto' : 'lg:self-auto'} rounded-2xl overflow-hidden border ${
                  isLight
                    ? 'border-[#0F171E]/[0.1] bg-[#F1F5F9] shadow-[0_12px_28px_-14px_rgba(15,23,42,0.22)]'
                    : 'border-white/[0.12] bg-[#16171C] shadow-[0_16px_34px_-16px_rgba(0,0,0,0.85)]'
                }`}
              >
                <img
                  src="/assets/aistudio/image_dd0acdc8.png"
                  alt="Student having a guidance conversation with a counsellor"
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover object-center"
                />
              </div>

              <div className={`flex flex-col gap-2.5 sm:gap-3 shrink-0 w-full ${offsetForSidebar ? 'xl:w-auto' : 'lg:w-auto'} min-w-0`}>
                <a
                  href={`mailto:${CHANNEL.email}?subject=IATX%20Edge%20Student%20Enquiry`}
                  className={`w-full inline-flex items-center justify-center gap-2 px-4 sm:px-6 py-3 text-sm font-semibold min-h-[46px] text-center ${
                    isLight
                      ? 'rounded-full bg-[#0F171E] text-white hover:bg-[#16202A] hover:ring-2 hover:ring-[#1a38ff]/25 shadow-[0_8px_20px_-8px_rgba(15,23,42,0.45)] transition-all'
                      : 'btn-yt-pill'
                  }`}
                >
                  <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">Ask / Contact Us</span>
                </a>

                <a
                  href={CHANNEL.channelUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`w-full inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 text-xs sm:text-sm font-medium min-h-[42px] rounded-full border transition-colors ${
                    isLight
                      ? 'bg-white border-[#CBD5E1] text-[#0F171E] hover:bg-[#F1F5F9] hover:border-[#94A3B8]'
                      : 'border-white/[0.14] text-zinc-200 hover:text-white hover:border-white/30'
                  }`}
                >
                  <YouTubeLogo className="w-4 h-3 shrink-0" />
                  <span className="truncate">Visit Channel on YouTube</span>
                  <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </a>
                <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setFormStatus(null);
                      setFormOpen((prev) => (prev === 'enquiry' ? null : 'enquiry'));
                    }}
                    className={`w-full inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2 text-xs font-medium rounded-full border cursor-pointer min-w-0 transition-colors ${
                      isLight
                        ? 'bg-[#F8FAFC] border-[#CBD5E1] text-[#1E293B] hover:bg-[#EEF2F6] hover:border-[#94A3B8]'
                        : 'bg-white/[0.06] border-white/[0.12] text-zinc-200 hover:bg-white/[0.12]'
                    }`}
                  >
                    <Send className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">Send Enquiry</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFormStatus(null);
                      setFormOpen((prev) => (prev === 'feedback' ? null : 'feedback'));
                    }}
                    className={`w-full inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2 text-xs font-medium rounded-full border cursor-pointer min-w-0 transition-colors ${
                      isLight
                        ? 'bg-[#F8FAFC] border-[#CBD5E1] text-[#1E293B] hover:bg-[#EEF2F6] hover:border-[#94A3B8]'
                        : 'bg-white/[0.06] border-white/[0.12] text-zinc-200 hover:bg-white/[0.12]'
                    }`}
                  >
                    <MessageSquare className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">Give Feedback</span>
                  </button>
                </div>
              </div>
            </div>

            {formOpen && (
              <form
                onSubmit={(e) => void handleSubmitForm(e)}
                className={`mt-6 pt-6 border-t grid grid-cols-1 sm:grid-cols-2 gap-3 ${
                  isLight ? 'border-[#0F171E]/[0.08]' : 'border-white/[0.1]'
                }`}
              >
                <div className="sm:col-span-2 flex items-center justify-between gap-2">
                  <h3
                    className={`font-display text-sm font-bold ${
                      isLight ? 'text-[#0F171E]' : 'text-white'
                    }`}
                  >
                    {formOpen === 'enquiry' ? 'Submit a Student Enquiry' : 'Share Feedback'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setFormOpen(null)}
                    className={`text-xs cursor-pointer transition-colors ${
                      isLight
                        ? 'text-[#475569] hover:text-[#0F171E]'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    Close
                  </button>
                </div>

                {formOpen === 'enquiry' ? (
                  <>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      maxLength={100}
                      placeholder="Your name (optional)"
                      className={`px-3.5 py-2.5 rounded-xl border text-xs focus:outline-none ${
                        isLight
                          ? 'bg-[#F8FAFC] border-[#CBD5E1] text-[#0F171E] placeholder:text-[#64748B] focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15'
                          : 'bg-white/[0.04] border-white/[0.12] text-white placeholder:text-zinc-500 focus:border-white/35'
                      }`}
                    />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      maxLength={254}
                      placeholder="Your email (required)"
                      className={`px-3.5 py-2.5 rounded-xl border text-xs focus:outline-none ${
                        isLight
                          ? 'bg-[#F8FAFC] border-[#CBD5E1] text-[#0F171E] placeholder:text-[#64748B] focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15'
                          : 'bg-white/[0.04] border-white/[0.12] text-white placeholder:text-zinc-500 focus:border-white/35'
                      }`}
                    />
                  </>
                ) : (
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as FeedbackCategory)}
                    className={`sm:col-span-2 px-3.5 py-2.5 rounded-xl border text-xs focus:outline-none ${
                      isLight
                        ? 'bg-[#F8FAFC] border-[#CBD5E1] text-[#0F171E] focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15'
                        : 'bg-[#111114] border-white/[0.12] text-white focus:border-white/35'
                    }`}
                  >
                    <option value="counselling">Counselling &amp; Guides</option>
                    <option value="content">Degree / Institute Content</option>
                    <option value="feature">Feature Suggestion</option>
                    <option value="bug">Bug / Broken Link</option>
                    <option value="other">Other</option>
                  </select>
                )}

                <textarea
                  required
                  minLength={5}
                  maxLength={2000}
                  rows={3}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={
                    formOpen === 'enquiry'
                      ? 'Ask your IAT/NEST/IISER question…'
                      : 'Tell us what we can improve…'
                  }
                  className={`sm:col-span-2 px-3.5 py-2.5 rounded-xl border text-xs focus:outline-none resize-y ${
                    isLight
                      ? 'bg-[#F8FAFC] border-[#CBD5E1] text-[#0F171E] placeholder:text-[#64748B] focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15'
                      : 'bg-white/[0.04] border-white/[0.12] text-white placeholder:text-zinc-500 focus:border-white/35'
                  }`}
                />

                {formStatus && (
                  <p
                    className={`sm:col-span-2 text-xs ${
                      formStatus.type === 'ok'
                        ? isLight
                          ? 'text-[#047857]'
                          : 'text-emerald-400'
                        : isLight
                          ? 'text-[#B91C1C]'
                          : 'text-red-300'
                    }`}
                  >
                    {formStatus.text}
                  </p>
                )}

                <div className="sm:col-span-2 flex justify-end">
                  <button
                    type="submit"
                    disabled={submitting}
                    className={`px-5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer disabled:opacity-50 ${
                      isLight
                        ? 'bg-[#0F171E] text-white hover:bg-[#16202A] hover:ring-2 hover:ring-[#1a38ff]/25'
                        : 'bg-white text-zinc-950 hover:bg-zinc-200'
                    }`}
                  >
                    {submitting
                      ? 'Sending…'
                      : formOpen === 'enquiry'
                        ? 'Send Enquiry'
                        : 'Submit Feedback'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </Reveal>

        {/* Quiet Editorial Footer Row */}
        <div
          className={`mt-10 pt-6 border-t flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs sm:text-[13px] ${
            isLight
              ? 'border-[#0F171E]/[0.08] text-[#334155]'
              : 'border-white/[0.06] text-zinc-500'
          }`}
        >
          <span className="inline-flex items-center gap-2.5">
            <IatxLogo size={24} title="" />
            <span>
              {BRAND_INFO.platformName}
              {BRAND_INFO.trademark} · {CHANNEL.name} · {CHANNEL.institution}
            </span>
          </span>
          <div className="flex flex-wrap items-center gap-5 sm:gap-6">
            <button
              type="button"
              onClick={() => onNavigatePage('home')}
              className={`transition-colors cursor-pointer ${
                isLight ? 'hover:text-[#0F171E]' : 'hover:text-white'
              }`}
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => onNavigatePage('counselling')}
              className={`transition-colors cursor-pointer ${
                isLight ? 'hover:text-[#0F171E]' : 'hover:text-white'
              }`}
            >
              Counselling Help
            </button>
            <button
              type="button"
              onClick={() => onNavigatePage('institutes')}
              className={`transition-colors cursor-pointer ${
                isLight ? 'hover:text-[#0F171E]' : 'hover:text-white'
              }`}
            >
              Institutes
            </button>
            <button
              type="button"
              onClick={() => onNavigatePage('internship-hunt')}
              className={`transition-colors cursor-pointer ${
                isLight ? 'hover:text-[#0F171E]' : 'hover:text-white'
              }`}
            >
              Internship Hunt
            </button>
            <button
              type="button"
              onClick={() => onNavigatePage('notice-board')}
              className={`transition-colors cursor-pointer ${
                isLight ? 'hover:text-[#0F171E]' : 'hover:text-white'
              }`}
            >
              Notice Board
            </button>
            <button
              type="button"
              onClick={() => onNavigatePage('college-space')}
              className={`transition-colors cursor-pointer ${
                isLight ? 'hover:text-[#0F171E]' : 'hover:text-white'
              }`}
            >
              College Space
            </button>
            <button
              type="button"
              onClick={() => onNavigatePage('subscription')}
              className={`transition-colors cursor-pointer ${
                isLight ? 'hover:text-[#0F171E]' : 'hover:text-white'
              }`}
            >
              Subscription
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
