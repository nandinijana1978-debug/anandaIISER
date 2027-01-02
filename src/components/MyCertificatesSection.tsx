import { useEffect, useRef, useState } from 'react';
import { Award, CheckCircle2, Clock, Loader2 } from 'lucide-react';
import { useFirebase } from './FirebaseProvider';
import {
  CareerCertRequest,
  loadMyCareerCertRequests,
} from '../services/career';
import { CertificateCard } from './CertificateCard';

interface MyCertificatesSectionProps {
  autoFocusScroll?: boolean;
  onDidAutoScroll?: () => void;
}

/**
 * Permanently accessible certificates section rendered inside My Account.
 * Queries `careerCertRequests` ONLY when the student opens My Account (0 reads on site load).
 * Granted certificates remain downloadable as landscape PDF/PNG even when Career is disabled/expired.
 */
export function MyCertificatesSection({
  autoFocusScroll = false,
  onDidAutoScroll,
}: MyCertificatesSectionProps) {
  const { user, careerCertUnread, clearCareerCertUnread } = useFirebase();
  const [requests, setRequests] = useState<CareerCertRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [openId, setOpenId] = useState<string | null>(null);
  const sectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!user?.uid) {
      setRequests([]);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    loadMyCareerCertRequests(user.uid)
      .then((list) => {
        if (!cancelled) {
          setRequests(list);
          const firstGranted = list.find((r) => r.status === 'granted' && r.websiteAccessGranted);
          if (firstGranted) setOpenId(firstGranted.requestId);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user?.uid]);

  useEffect(() => {
    if (!autoFocusScroll || !user?.uid) return;
    const raf = window.requestAnimationFrame(() => {
      sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    if (!loading) {
      const doneTimer = window.setTimeout(() => {
        sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        onDidAutoScroll?.();
      }, 120);
      return () => {
        window.cancelAnimationFrame(raf);
        window.clearTimeout(doneTimer);
      };
    }
    return () => {
      window.cancelAnimationFrame(raf);
    };
  }, [autoFocusScroll, loading, user?.uid, onDidAutoScroll]);

  if (!user) return null;

  const granted = requests.filter((r) => r.status === 'granted' && r.websiteAccessGranted);
  const pending = requests.filter((r) => r.status === 'pending');

  return (
    <section
      id="my-certificates"
      ref={sectionRef}
      className="scroll-mt-24 rounded-2xl border border-white/10 bg-[#111116] p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/15 border border-sky-400/25">
            <Award className="w-5 h-5 text-sky-300" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white">My Career Certificates</h2>
            <p className="text-xs text-neutral-400">
              Granted internship &amp; workshop certificates stay downloadable here permanently.
            </p>
          </div>
        </div>

        {careerCertUnread && (
          <button
            type="button"
            onClick={() => void clearCareerCertUnread()}
            className="rounded-lg border border-rose-400/35 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/25 transition"
          >
            Mark alert read
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex items-center gap-2 py-4 text-xs text-neutral-400">
          <Loader2 className="w-4 h-4 animate-spin" />
          Loading your certificates…
        </div>
      ) : granted.length === 0 && pending.length === 0 ? (
        <p className="text-xs text-neutral-500 py-2">
          You have not requested any internship or workshop certificates yet.
        </p>
      ) : (
        <div className="space-y-4">
          {granted.map((cert) => {
            const isOpen = openId === cert.requestId;
            return (
              <div
                key={cert.requestId}
                className="rounded-xl border border-emerald-500/25 bg-[#0d0d12] overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setOpenId(isOpen ? null : cert.requestId)}
                  className="w-full px-4 py-3.5 flex flex-wrap items-center justify-between gap-2 text-left hover:bg-white/[0.03] transition"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span className="text-sm font-semibold text-white">{cert.trackTitle}</span>
                    </div>
                    <p className="text-[11px] text-neutral-400 pl-6">
                      {cert.trackType === 'internship' ? 'Internship' : 'Workshop'} · ID:{' '}
                      <span className="font-mono text-neutral-300">{cert.certificateId || 'ISSUED'}</span>
                    </p>
                  </div>
                  <span className="rounded-md bg-emerald-500/15 border border-emerald-400/25 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
                    {isOpen ? 'Hide Certificate' : 'View & Download'}
                  </span>
                </button>

                {isOpen && (
                  <div className="border-t border-white/10 p-4 sm:p-5">
                    <CertificateCard
                      mode="issued"
                      requestId={cert.requestId}
                      certificateId={cert.certificateId}
                      issuedAt={cert.issuedAt}
                      studentName={cert.studentName}
                      trackType={cert.trackType}
                      trackTitle={cert.trackTitle}
                      customCertificateText={cert.customCertificateText}
                      allowDownload
                    />
                  </div>
                )}
              </div>
            );
          })}

          {pending.length > 0 && (
            <div className="space-y-2 pt-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                Pending Admin Verification
              </div>
              {pending.map((req) => (
                <div
                  key={req.requestId}
                  className="rounded-xl border border-amber-500/25 bg-amber-950/20 px-4 py-3 flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 text-xs text-amber-200">
                    <Clock className="w-4 h-4 shrink-0 text-amber-400" />
                    <span className="font-medium">{req.trackTitle}</span>
                  </div>
                  <span className="text-[11px] text-amber-300/90">
                    Your certificate request is sent to the admin.
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
