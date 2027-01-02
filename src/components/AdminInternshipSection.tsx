import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Archive,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  FileEdit,
  FlaskConical,
  Image as ImageIcon,
  PlusCircle,
  Search,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import {
  CAREER_ICON_LIBRARY,
  CareerStickerIcon,
} from './CareerThumbnails';
import {
  ACADEMIC_DOMAINS,
  adminBulkSetInternshipExpiryDate,
  adminDeleteInternship,
  adminSaveInternship,
  adminSaveOrganizationLogo,
  adminSeedAllIits,
  adminSeedCompanyInternshipPortals,
  adminSeedVerifiedInstitutes,
  adminSeedVerifiedOngoingInternships,
  adminToggleOrganizationActive,
  adminUpdateInternshipDates,
  adminUpdateInternshipStatus,
  computeAvailabilityStatus,
  dateInputToEndTimestamp,
  dateInputToStartTimestamp,
  formatInternshipDate,
  isAdminExpiredInternship,
  isValidHttpsUrl,
  timestampToDateInput,
  validateInternshipForPublish,
  verifyImageLoads,
  type InternshipCategory,
  type InternshipInput,
  type InternshipMode,
  type InternshipRecord,
  type OrganizationLogoInput,
  type OrganizationLogoRecord,
  type OrganizationType,
  type PublicationStatus,
  type StipendType,
} from '../services/internships';
import {
  InternshipCard,
  InternshipDetailModal,
  OrganizationLogoBadge,
} from './InternshipHuntPage';

type SubTab = 'add' | 'manage' | 'drafts' | 'expired' | 'logos';

interface AdminInternshipSectionProps {
  adminUid: string;
  internships: InternshipRecord[];
  organizations: OrganizationLogoRecord[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
  standaloneLogosOnly?: boolean;
  onOpenInternships?: () => void;
  onOpenLogoInventory?: () => void;
}

interface InternshipFormState {
  title: string;
  organizationId: string;
  internshipCategory: InternshipCategory;
  role: string;
  mentorName: string;
  description: string;
  subjects: string[];
  eligibility: string;
  duration: string;
  stipendType: StipendType;
  stipendAmount: string;
  mode: InternshipMode;
  location: string;
  applicationUrl: string;
  applicationOpenDateStr: string;
  applicationDeadlineStr: string;
  expiryDateStr: string;
  closingSoonDays: string;
}

function makeEmptyForm(): InternshipFormState {
  const defaultExpiry = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  const yyyy = defaultExpiry.getFullYear();
  const mm = String(defaultExpiry.getMonth() + 1).padStart(2, '0');
  const dd = String(defaultExpiry.getDate()).padStart(2, '0');

  return {
    title: '',
    organizationId: '',
    internshipCategory: 'Research',
    role: '',
    mentorName: '',
    description: '',
    subjects: [],
    eligibility: '',
    duration: '',
    stipendType: 'Not specified',
    stipendAmount: '',
    mode: 'Offline',
    location: '',
    applicationUrl: '',
    applicationOpenDateStr: '',
    applicationDeadlineStr: '',
    expiryDateStr: `${yyyy}-${mm}-${dd}`,
    closingSoonDays: '7',
  };
}

function recordToForm(item: InternshipRecord): InternshipFormState {
  return {
    title: item.title,
    organizationId: item.organizationId,
    internshipCategory: item.internshipCategory,
    role: item.role,
    mentorName: item.mentorName,
    description: item.description,
    subjects: [...item.subjects],
    eligibility: item.eligibility,
    duration: item.duration,
    stipendType: item.stipendType,
    stipendAmount: item.stipendAmount,
    mode: item.mode,
    location: item.location,
    applicationUrl: item.applicationUrl,
    applicationOpenDateStr: timestampToDateInput(item.applicationOpenDate),
    applicationDeadlineStr: timestampToDateInput(item.applicationDeadline),
    expiryDateStr: timestampToDateInput(item.expiryDate),
    closingSoonDays: String(item.closingSoonDays || 7),
  };
}

export function AdminInternshipSection({
  adminUid,
  internships,
  organizations,
  onRefresh,
  onNotify,
  standaloneLogosOnly = false,
  onOpenInternships,
  onOpenLogoInventory,
}: AdminInternshipSectionProps) {
  const [subTab, setSubTab] = useState<SubTab>(standaloneLogosOnly ? 'logos' : 'manage');

  // Add / Edit Internship state
  const [editingInternship, setEditingInternship] = useState<InternshipRecord | null>(null);
  const [form, setForm] = useState<InternshipFormState>(() => makeEmptyForm());
  const [orgPickerQuery, setOrgPickerQuery] = useState('');
  const [formBusy, setFormBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Preview state
  const [previewRecord, setPreviewRecord] = useState<InternshipRecord | null>(null);
  const [previewModalOpen, setPreviewModalOpen] = useState(false);

  // Manage Existing filters
  const [manageQuery, setManageQuery] = useState('');
  const [manageCategory, setManageCategory] = useState<'all' | InternshipCategory>('all');
  const [manageStatus, setManageStatus] = useState<'all' | PublicationStatus | 'expired'>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);

  // Logo Inventory state
  const [logoSearch, setLogoSearch] = useState('');
  const [editingOrg, setEditingOrg] = useState<OrganizationLogoRecord | null>(null);
  const [orgName, setOrgName] = useState('');
  const [orgShort, setOrgShort] = useState('');
  const [orgAliasesText, setOrgAliasesText] = useState('');
  const [orgType, setOrgType] = useState<OrganizationType>('Research Institute');
  const [orgLogoUrl, setOrgLogoUrl] = useState('');
  const [orgWebsite, setOrgWebsite] = useState('');
  const [orgActive, setOrgActive] = useState(true);
  const [orgBusy, setOrgBusy] = useState(false);
  const [seedBusy, setSeedBusy] = useState(false);
  const [seedIitBusy, setSeedIitBusy] = useState(false);
  const [seedCompanyBusy, setSeedCompanyBusy] = useState(false);
  const [seedVerifiedBusy, setSeedVerifiedBusy] = useState(false);
  const [bulkExpiryDate, setBulkExpiryDate] = useState('2027-06-30');
  const [bulkExpiryBusy, setBulkExpiryBusy] = useState(false);
  const [dateEditorId, setDateEditorId] = useState<string | null>(null);
  const [dateEditorExpiry, setDateEditorExpiry] = useState('');
  const [dateEditorDeadline, setDateEditorDeadline] = useState('');
  const [logoTestState, setLogoTestState] = useState<{
    status: 'idle' | 'testing' | 'ok' | 'error';
    message?: string;
  }>({ status: 'idle' });

  const orgMap = useMemo(() => {
    const map: Record<string, OrganizationLogoRecord> = {};
    for (const o of organizations) map[o.id] = o;
    return map;
  }, [organizations]);

  const draftInternships = useMemo(
    () => internships.filter((item) => item.status === 'draft'),
    [internships]
  );

  const expiredInternships = useMemo(
    () => internships.filter((item) => isAdminExpiredInternship(item)),
    [internships]
  );

  const selectableOrgs = useMemo(() => {
    const q = orgPickerQuery.trim().toLowerCase();
    return organizations.filter((o) => {
      if (!o.isActive && o.id !== form.organizationId) return false;
      if (!q) return true;
      return (
        o.organizationName.toLowerCase().includes(q) ||
        o.shortName.toLowerCase().includes(q) ||
        o.aliases.some((a) => a.toLowerCase().includes(q))
      );
    });
  }, [organizations, orgPickerQuery, form.organizationId]);

  const filteredManage = useMemo(() => {
    const nowMs = Date.now();
    const q = manageQuery.trim().toLowerCase();
    return internships.filter((item) => {
      if (manageCategory !== 'all' && item.internshipCategory !== manageCategory) return false;
      if (manageStatus === 'expired') {
        if (!isAdminExpiredInternship(item, nowMs)) return false;
      } else if (manageStatus !== 'all' && item.status !== manageStatus) {
        return false;
      }
      if (!q) return true;
      const org = orgMap[item.organizationId];
      const hay = [
        item.title,
        item.role,
        item.mentorName,
        ...item.subjects,
        org?.organizationName || '',
        org?.shortName || '',
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [internships, manageQuery, manageCategory, manageStatus, orgMap]);

  const filteredLogos = useMemo(() => {
    const q = logoSearch.trim().toLowerCase();
    if (!q) return organizations;
    return organizations.filter(
      (o) =>
        o.organizationName.toLowerCase().includes(q) ||
        o.shortName.toLowerCase().includes(q) ||
        o.aliases.some((a) => a.toLowerCase().includes(q))
    );
  }, [organizations, logoSearch]);

  const buildInputFromForm = (targetStatus: PublicationStatus): InternshipInput => {
    const closingNum = Number(form.closingSoonDays);
    return {
      id: editingInternship?.id,
      title: form.title,
      organizationId: form.organizationId,
      internshipCategory: form.internshipCategory,
      role: form.role,
      mentorName: form.mentorName,
      description: form.description,
      subjects: form.subjects,
      eligibility: form.eligibility,
      duration: form.duration,
      stipendType: form.stipendType,
      stipendAmount: form.stipendAmount,
      mode: form.mode,
      location: form.location,
      applicationUrl: form.applicationUrl,
      applicationOpenDate: dateInputToStartTimestamp(form.applicationOpenDateStr),
      applicationDeadline: dateInputToEndTimestamp(form.applicationDeadlineStr),
      expiryDate: dateInputToEndTimestamp(form.expiryDateStr),
      closingSoonDays:
        Number.isFinite(closingNum) && closingNum >= 1 && closingNum <= 60
          ? Math.round(closingNum)
          : 7,
      status: targetStatus,
    };
  };

  const handleOpenPreviewFromForm = () => {
    const input = buildInputFromForm(editingInternship?.status || 'published');
    const preview: InternshipRecord = {
      id: editingInternship?.id || 'preview',
      ...input,
      listingDate: editingInternship?.listingDate || null,
      lastUpdated: editingInternship?.lastUpdated || null,
      createdBy: adminUid,
    };
    setPreviewRecord(preview);
    setPreviewModalOpen(false);
  };

  const handleSaveForm = async (targetStatus: PublicationStatus) => {
    setFormError(null);
    const input = buildInputFromForm(targetStatus);
    if (targetStatus === 'published') {
      const errMsg = validateInternshipForPublish(input);
      if (errMsg) {
        setFormError(errMsg);
        return;
      }
    }

    setFormBusy(true);
    try {
      await adminSaveInternship(adminUid, input, editingInternship || undefined);
      onNotify(
        targetStatus === 'published'
          ? 'Internship published to /internship-hunt.'
          : targetStatus === 'draft'
            ? 'Internship saved as draft.'
            : 'Internship saved as unpublished.'
      );
      setEditingInternship(null);
      setForm(makeEmptyForm());
      setOrgPickerQuery('');
      setSubTab(targetStatus === 'draft' ? 'drafts' : 'manage');
      await onRefresh();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save internship.');
    } finally {
      setFormBusy(false);
    }
  };

  const handleStartEdit = (item: InternshipRecord) => {
    setEditingInternship(item);
    setForm(recordToForm(item));
    setFormError(null);
    setOrgPickerQuery('');
    setSubTab('add');
  };

  const handleCancelForm = () => {
    setEditingInternship(null);
    setForm(makeEmptyForm());
    setFormError(null);
    setOrgPickerQuery('');
    setSubTab('manage');
  };

  const toggleDomain = (domain: string) => {
    setForm((prev) => {
      const exists = prev.subjects.includes(domain);
      return {
        ...prev,
        subjects: exists
          ? prev.subjects.filter((d) => d !== domain)
          : [...prev.subjects, domain].slice(0, 12),
      };
    });
  };

  const handleTestLogoImage = async () => {
    setLogoTestState({ status: 'testing' });
    const res = await verifyImageLoads(orgLogoUrl);
    if (res.ok) {
      setLogoTestState({ status: 'ok', message: 'Image loaded successfully.' });
    } else {
      setLogoTestState({
        status: 'error',
        message: res.error || 'Could not verify image.',
      });
    }
  };

  const resetOrgForm = () => {
    setEditingOrg(null);
    setOrgName('');
    setOrgShort('');
    setOrgAliasesText('');
    setOrgType('Research Institute');
    setOrgLogoUrl('');
    setOrgWebsite('');
    setOrgActive(true);
    setLogoTestState({ status: 'idle' });
  };

  const handleStartEditOrg = (org: OrganizationLogoRecord) => {
    setEditingOrg(org);
    setOrgName(org.organizationName);
    setOrgShort(org.shortName);
    setOrgAliasesText(org.aliases.join(', '));
    setOrgType(org.organizationType);
    setOrgLogoUrl(org.logoUrl);
    setOrgWebsite(org.officialWebsite);
    setOrgActive(org.isActive);
    setLogoTestState({ status: 'idle' });
  };

  const handleSaveOrg = async (e: FormEvent) => {
    e.preventDefault();
    setOrgBusy(true);
    try {
      const aliases = orgAliasesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const input: OrganizationLogoInput = {
        id: editingOrg?.id,
        organizationName: orgName,
        shortName: orgShort,
        aliases,
        organizationType: orgType,
        logoUrl: orgLogoUrl,
        officialWebsite: orgWebsite,
        isActive: orgActive,
      };
      await adminSaveOrganizationLogo(adminUid, input, editingOrg || undefined);
      onNotify(
        editingOrg
          ? `Updated organization "${orgName}".`
          : `Added organization "${orgName}" to Logo Inventory.`
      );
      resetOrgForm();
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save organization logo.');
    } finally {
      setOrgBusy(false);
    }
  };

  const handleSeedVerified = async () => {
    setSeedBusy(true);
    try {
      const res = await adminSeedVerifiedInstitutes(adminUid, organizations);
      if (res.addedCount === 0) {
        onNotify('All 12 verified research institutes are already in the Logo Inventory.');
      } else {
        onNotify(`Imported ${res.addedCount} verified institute logos into Logo Inventory.`);
      }
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not import verified institutes.');
    } finally {
      setSeedBusy(false);
    }
  };

  const handleSeedAllIits = async () => {
    setSeedIitBusy(true);
    try {
      const res = await adminSeedAllIits(adminUid, organizations);
      if (res.addedCount === 0) {
        onNotify('All 23 IITs are already present in the Logo Inventory.');
      } else {
        onNotify(
          `Imported ${res.addedCount} IIT logos into Logo Inventory${
            res.skippedCount > 0 ? ` (${res.skippedCount} already existed and were kept as-is)` : ''
          }. You can edit any entry anytime.`
        );
      }
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not import the 23 IITs.');
    } finally {
      setSeedIitBusy(false);
    }
  };

  const handleSeedCompanyPortals = async () => {
    setSeedCompanyBusy(true);
    try {
      const res = await adminSeedCompanyInternshipPortals(
        adminUid,
        organizations,
        internships
      );
      if (res.addedInternships === 0 && res.addedLogos === 0) {
        onNotify('All 10 company internship portals are already listed.');
      } else {
        onNotify(
          `Added ${res.addedInternships} company internship portals (6-month expiry)${
            res.addedLogos > 0 ? ` and ${res.addedLogos} company logos` : ''
          }${res.skippedInternships > 0 ? `; ${res.skippedInternships} already existed` : ''}. Click Edit on any listing to update details.`
        );
      }
      await onRefresh();
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Could not import the 10 company internship portals.'
      );
    } finally {
      setSeedCompanyBusy(false);
    }
  };

  const handleSeedVerifiedInternships = async () => {
    setSeedVerifiedBusy(true);
    try {
      const res = await adminSeedVerifiedOngoingInternships(
        adminUid,
        organizations,
        internships
      );
      if (res.addedInternships === 0 && res.addedLogos === 0) {
        onNotify('All 6 verified ongoing internships are already listed.');
      } else {
        onNotify(
          `Published ${res.addedInternships} verified ongoing internship(s)${
            res.addedLogos > 0 ? ` and added ${res.addedLogos} missing logo(s)` : ''
          }${res.skippedInternships > 0 ? `; ${res.skippedInternships} already existed` : ''}. Website expiry dates set 10 days after each deadline (Wayground defaulted to 2027-06-30).`
        );
      }
      await onRefresh();
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Could not import the 6 verified ongoing internships.'
      );
    } finally {
      setSeedVerifiedBusy(false);
    }
  };

  const handleBulkSetExpiry = async (targetDate: string) => {
    if (internships.length === 0) {
      onNotify('No existing internships to update yet.');
      return;
    }
    setBulkExpiryBusy(true);
    try {
      const res = await adminBulkSetInternshipExpiryDate(adminUid, internships, targetDate);
      if (res.updatedCount === 0) {
        onNotify(`All ${internships.length} existing internship(s) already expire on ${targetDate}.`);
      } else {
        onNotify(
          `Updated website expiry date to ${targetDate} for ${res.updatedCount} internship(s)${
            res.skippedCount > 0 ? ` (${res.skippedCount} already set)` : ''
          }.`
        );
      }
      await onRefresh();
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Could not update expiry dates for existing listings.'
      );
    } finally {
      setBulkExpiryBusy(false);
    }
  };

  const handleSaveRowDates = async (item: InternshipRecord) => {
    setActionBusyId(item.id);
    try {
      await adminUpdateInternshipDates(adminUid, item, dateEditorExpiry, dateEditorDeadline);
      setDateEditorId(null);
      onNotify(
        `Updated dates for "${item.title}" — website expiry: ${dateEditorExpiry}, company deadline: ${
          dateEditorDeadline.trim() || 'Unspecified'
        }.`
      );
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not update dates.');
    } finally {
      setActionBusyId(null);
    }
  };

  const renderInternshipRow = (item: InternshipRecord, showExpiryReason = false) => {
    const org = orgMap[item.organizationId];
    const availability = computeAvailabilityStatus(item);
    const expired = isAdminExpiredInternship(item);
    const isBusy = actionBusyId === item.id;
    const isConfirmingDelete = confirmDeleteId === item.id;

    return (
      <div
        key={item.id}
        className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-3.5 sm:p-4 text-xs min-w-0"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 min-w-0">
          <div className="flex items-start gap-3 min-w-0 flex-1">
          <OrganizationLogoBadge
            organization={org}
            fallbackName={org?.organizationName || 'ORG'}
            size="sm"
          />
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded-full bg-white/[0.07] border border-white/[0.12] text-zinc-200">
                {item.internshipCategory}
              </span>
              <span
                className={`font-mono text-[10px] uppercase px-2 py-0.5 rounded-full border ${
                  item.status === 'published'
                    ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                    : item.status === 'draft'
                      ? 'bg-amber-500/15 border-amber-400/35 text-amber-200'
                      : 'bg-zinc-700/40 border-white/15 text-zinc-300'
                }`}
              >
                {item.status}
              </span>
              <span
                className={`font-mono text-[10px] uppercase px-2 py-0.5 rounded-full border ${
                  availability === 'Expired'
                    ? 'bg-red-500/15 border-red-400/35 text-red-200'
                    : availability === 'Closing Soon'
                      ? 'bg-amber-500/15 border-amber-400/35 text-amber-200'
                      : availability === 'Upcoming'
                        ? 'bg-sky-500/15 border-sky-400/35 text-sky-200'
                        : 'bg-emerald-500/10 border-emerald-400/25 text-emerald-300'
                }`}
              >
                {availability}
              </span>
            </div>

            <p className="font-display text-sm sm:text-[15px] font-bold text-white break-words">
              {item.title}
            </p>
            <p className="text-zinc-300 break-words">
              {org?.organizationName || 'No organization linked'} ·{' '}
              <span className="text-zinc-400">{item.role || 'Role not specified'}</span>
            </p>
            <p className="font-mono text-[10.5px] text-zinc-400 break-words">
              Deadline: {formatInternshipDate(item.applicationDeadline)} · Expiry:{' '}
              {formatInternshipDate(item.expiryDate)} · Listed:{' '}
              {formatInternshipDate(item.listingDate)}
            </p>
            {showExpiryReason && expired && (
              <p className="text-[11px] text-red-300">
                Hidden from students because{' '}
                {item.expiryDate && item.expiryDate.toMillis() <= Date.now()
                  ? 'listing expiry date passed'
                  : 'application deadline passed'}
                . Edit dates to republish.
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 lg:shrink-0">
          <button
            type="button"
            disabled={isBusy}
            onClick={() => {
              setPreviewRecord(item);
              setPreviewModalOpen(false);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] border border-white/[0.12] text-[11px] text-zinc-200 cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Preview</span>
          </button>

          <button
            type="button"
            disabled={isBusy}
            onClick={() => {
              if (dateEditorId === item.id) {
                setDateEditorId(null);
              } else {
                setDateEditorId(item.id);
                setDateEditorExpiry(timestampToDateInput(item.expiryDate) || '2027-06-30');
                setDateEditorDeadline(timestampToDateInput(item.applicationDeadline));
              }
            }}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
              dateEditorId === item.id
                ? 'bg-purple-500/25 border-purple-400/50 text-purple-100'
                : 'bg-white/[0.06] hover:bg-white/[0.14] border-white/[0.12] text-zinc-200'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Dates / Expiry</span>
          </button>

          <button
            type="button"
            disabled={isBusy}
            onClick={() => handleStartEdit(item)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.16] border border-white/[0.14] text-[11px] font-semibold text-white cursor-pointer"
          >
            <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{showExpiryReason ? 'Edit & Republish' : 'Edit'}</span>
          </button>

          {item.status !== 'published' ? (
            <button
              type="button"
              disabled={isBusy}
              onClick={async () => {
                setActionBusyId(item.id);
                try {
                  await adminUpdateInternshipStatus(adminUid, item, 'published');
                  onNotify(`Published "${item.title}".`);
                  await onRefresh();
                } catch (err) {
                  onNotify(
                    err instanceof Error
                      ? err.message
                      : 'Complete required fields in Edit before publishing.'
                  );
                } finally {
                  setActionBusyId(null);
                }
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/35 text-[11px] font-semibold text-emerald-200 cursor-pointer"
            >
              <Send className="w-3 h-3" aria-hidden="true" />
              <span>Publish</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={isBusy}
              onClick={async () => {
                setActionBusyId(item.id);
                try {
                  await adminUpdateInternshipStatus(adminUid, item, 'unpublished');
                  onNotify(`Unpublished "${item.title}".`);
                  await onRefresh();
                } catch (err) {
                  onNotify(err instanceof Error ? err.message : 'Unable to unpublish.');
                } finally {
                  setActionBusyId(null);
                }
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/30 text-[11px] font-semibold text-amber-200 cursor-pointer"
            >
              <span>Unpublish</span>
            </button>
          )}

          {isConfirmingDelete ? (
            <div className="inline-flex items-center gap-1 bg-red-500/15 border border-red-400/35 rounded-lg p-1">
              <button
                type="button"
                disabled={isBusy}
                onClick={async () => {
                  setActionBusyId(item.id);
                  try {
                    await adminDeleteInternship(adminUid, item);
                    setConfirmDeleteId(null);
                    onNotify(`Deleted "${item.title}".`);
                    await onRefresh();
                  } catch (err) {
                    onNotify(err instanceof Error ? err.message : 'Could not delete internship.');
                  } finally {
                    setActionBusyId(null);
                  }
                }}
                className="px-2 py-1 rounded bg-red-500 text-white text-[10.5px] font-semibold cursor-pointer"
              >
                Confirm Delete
              </button>
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="px-2 py-1 rounded text-[10.5px] text-zinc-200 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => setConfirmDeleteId(item.id)}
              aria-label={`Delete ${item.title}`}
              className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/25 border border-red-400/25 text-red-200 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {dateEditorId === item.id && (
        <div className="mt-3 pt-3 border-t border-white/[0.08] grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
          <div className="sm:col-span-4 space-y-1">
            <label className="text-[10.5px] font-medium text-zinc-300">
              Website Expiry Date <span className="text-red-300">*</span>
            </label>
            <input
              type="date"
              value={dateEditorExpiry}
              onChange={(e) => setDateEditorExpiry(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg bg-[#0b0b0e] border border-white/[0.14] text-xs text-white"
            />
          </div>
          <div className="sm:col-span-4 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <label className="text-[10.5px] font-medium text-zinc-300">
                Company Deadline (optional)
              </label>
              {dateEditorDeadline && (
                <button
                  type="button"
                  onClick={() => setDateEditorDeadline('')}
                  className="text-[10px] text-zinc-400 hover:text-white underline cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
            <input
              type="date"
              value={dateEditorDeadline}
              onChange={(e) => setDateEditorDeadline(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg bg-[#0b0b0e] border border-white/[0.14] text-xs text-white"
            />
          </div>
          <div className="sm:col-span-4 flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void handleSaveRowDates(item)}
              className="flex-1 px-3 py-1.5 rounded-lg bg-white text-zinc-950 text-[11px] font-bold hover:bg-zinc-200 cursor-pointer disabled:opacity-50"
            >
              {isBusy ? 'Saving…' : 'Save Dates'}
            </button>
            <button
              type="button"
              onClick={() => setDateEditorId(null)}
              className="px-2.5 py-1.5 rounded-lg bg-white/[0.06] border border-white/[0.12] text-[11px] text-zinc-300 hover:text-white cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {standaloneLogosOnly ? (
        <div className="rounded-2xl bg-[#111114] border border-white/[0.12] p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold text-white flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-purple-300" aria-hidden="true" />
              <span>Logo Inventory ({organizations.length})</span>
            </h2>
            <p className="text-[11.5px] text-zinc-400 mt-0.5">
              Inspect stored organization logos and save external <span className="font-mono text-zinc-300">https://</span> image links that fetch directly from the web.
            </p>
          </div>
          {onOpenInternships && (
            <button
              type="button"
              onClick={onOpenInternships}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-xs font-semibold text-zinc-200 cursor-pointer self-start sm:self-auto shrink-0"
            >
              <Briefcase className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Internship Hunt ({internships.length})</span>
            </button>
          )}
        </div>
      ) : (
        /* Sub-navigation bar inside Admin Internship Hunt */
        <div className="rounded-2xl bg-[#111114] border border-white/[0.12] p-3 sm:p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-white flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-purple-300" aria-hidden="true" />
                <span>Internship Hunt &amp; Logo Inventory</span>
              </h2>
              <p className="text-[11.5px] text-zinc-400 mt-0.5">
                Curate external research &amp; company internships, manage drafts/expiry, and reuse verified external organization logos.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingInternship(null);
                setForm(makeEmptyForm());
                setFormError(null);
                setSubTab('add');
              }}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white text-zinc-950 text-xs font-semibold hover:bg-zinc-200 cursor-pointer self-start sm:self-auto shrink-0"
            >
              <PlusCircle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>New Internship</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {(
              [
                { id: 'add', label: editingInternship ? 'Edit Internship' : 'Add Internship', icon: PlusCircle },
                { id: 'manage', label: `Manage (${internships.length})`, icon: Briefcase },
                { id: 'drafts', label: `Drafts (${draftInternships.length})`, icon: FileEdit },
                { id: 'expired', label: `Expired (${expiredInternships.length})`, icon: Archive },
                { id: 'logos', label: `Logo Inventory (${organizations.length})`, icon: ImageIcon },
              ] as { id: SubTab; label: string; icon: typeof Briefcase }[]
            ).map((item) => {
              const Icon = item.icon;
              const active = subTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSubTab(item.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                    active
                      ? 'bg-white text-zinc-950 border-white'
                      : 'bg-white/[0.04] text-zinc-300 border-white/[0.1] hover:text-white hover:bg-white/[0.09]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* A. ADD / EDIT INTERNSHIP */}
      {!standaloneLogosOnly && subTab === 'add' && (
        <div className="rounded-2xl bg-[#111114] border border-white/[0.12] p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
            <div>
              <h3 className="font-display text-base sm:text-lg font-bold text-white">
                {editingInternship ? `Editing: ${editingInternship.title}` : 'Add New Internship'}
              </h3>
              <p className="text-[11px] text-zinc-400">
                Save incomplete work as a Draft anytime. Publishing enforces all required student-facing details and a future expiry date.
              </p>
            </div>
            {editingInternship && (
              <div className="font-mono text-[10.5px] text-zinc-400 space-y-0.5 text-right">
                <p>Listed: {formatInternshipDate(editingInternship.listingDate)}</p>
                <p>Last Updated: {formatInternshipDate(editingInternship.lastUpdated)}</p>
              </div>
            )}
          </div>

          {formError && (
            <div className="rounded-xl bg-red-500/15 border border-red-400/35 p-3 text-xs text-red-200 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
            {/* Title */}
            <div className="space-y-1 lg:col-span-2">
              <label className="text-[11px] font-medium text-zinc-300">
                Internship Title <span className="text-red-300">*</span>
              </label>
              <input
                type="text"
                maxLength={180}
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="e.g. Summer Research Fellowship in Computational Biology"
                className="w-full px-3 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.12] text-xs text-white placeholder:text-zinc-500"
              />
            </div>

            {/* Organization Selector */}
            <div className="space-y-2 lg:col-span-2 rounded-xl bg-white/[0.02] border border-white/[0.08] p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-[11px] font-medium text-zinc-200">
                  Organization (from Logo Inventory) <span className="text-red-300">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => (onOpenLogoInventory ? onOpenLogoInventory() : setSubTab('logos'))}
                  className="text-[11px] text-purple-300 hover:text-purple-200 underline underline-offset-2 cursor-pointer"
                >
                  + Manage Logo Inventory ({organizations.length})
                </button>
              </div>

              {organizations.length === 0 ? (
                <div className="rounded-lg bg-amber-500/10 border border-amber-400/30 p-3 text-xs text-amber-200 flex flex-wrap items-center justify-between gap-2">
                  <span>
                    Logo Inventory is empty. Import the 12 verified research institutes or add an organization first.
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleSeedVerified()}
                    disabled={seedBusy}
                    className="px-3 py-1.5 rounded-lg bg-white text-zinc-950 font-semibold text-[11px] cursor-pointer"
                  >
                    {seedBusy ? 'Importing…' : 'Import 12 Verified Institutes'}
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={orgPickerQuery}
                        onChange={(e) => setOrgPickerQuery(e.target.value)}
                        placeholder="Filter organizations by name, short name, alias…"
                        className="w-full pl-8 pr-3 py-2 rounded-lg bg-[#0b0b0e] border border-white/[0.12] text-xs text-white placeholder:text-zinc-500"
                      />
                    </div>
                    <select
                      value={form.organizationId}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, organizationId: e.target.value }))
                      }
                      className="w-full px-3 py-2.5 rounded-lg bg-[#0b0b0e] border border-white/[0.12] text-xs text-white"
                    >
                      <option value="">-- Select Organization --</option>
                      {selectableOrgs.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.organizationName} ({o.shortName}) · {o.organizationType}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="rounded-lg bg-black/30 border border-white/[0.08] p-2.5 flex items-center gap-3">
                    {form.organizationId && orgMap[form.organizationId] ? (
                      <>
                        <OrganizationLogoBadge
                          organization={orgMap[form.organizationId]}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="font-semibold text-white truncate">
                            {orgMap[form.organizationId].organizationName}
                          </p>
                          <p className="text-[10.5px] text-zinc-400 truncate">
                            {orgMap[form.organizationId].organizationType} ·{' '}
                            {orgMap[form.organizationId].logoUrl ? 'External logo set' : 'Monogram fallback'}
                          </p>
                        </div>
                      </>
                    ) : (
                      <p className="text-[11px] text-zinc-500">
                        Select an organization to attach its verified logo and website.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Category */}
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-zinc-300">
                Internship Category <span className="text-red-300">*</span>
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(['Research', 'Company'] as InternshipCategory[]).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, internshipCategory: cat }))}
                    className={`inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                      form.internshipCategory === cat
                        ? 'bg-white text-zinc-950 border-white'
                        : 'bg-white/[0.04] text-zinc-300 border-white/[0.12]'
                    }`}
                  >
                    {cat === 'Research' ? (
                      <FlaskConical className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>{cat}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Role */}
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-zinc-300">Role / Position</label>
              <input
                type="text"
                maxLength={140}
                value={form.role}
                onChange={(e) => setForm((p) => ({ ...p, role: e.target.value }))}
                placeholder="e.g. Summer Research Intern / SDE Intern"
                className="w-full px-3 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.12] text-xs text-white placeholder:text-zinc-500"
              />
            </div>

            {/* Mentor */}
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-zinc-300">
                Mentor / Instructor / Program Lead <span className="text-red-300">*</span>
              </label>
              <input
                type="text"
                maxLength={160}
                value={form.mentorName}
                onChange={(e) => setForm((p) => ({ ...p, mentorName: e.target.value }))}
                placeholder="e.g. Prof. A. Sharma / Google STEP Engineering Team"
                className="w-full px-3 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.12] text-xs text-white placeholder:text-zinc-500"
              />
            </div>

            {/* Official Application URL */}
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-zinc-300">
                Official Application URL (https://) <span className="text-red-300">*</span>
              </label>
              <input
                type="url"
                maxLength={512}
                value={form.applicationUrl}
                onChange={(e) => setForm((p) => ({ ...p, applicationUrl: e.target.value }))}
                placeholder="https://admissions.example.edu/internship-portal"
                className="w-full px-3 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.12] text-xs text-white placeholder:text-zinc-500"
              />
            </div>

            {/* Academic Domains multi-select */}
            <div className="space-y-2 lg:col-span-2">
              <label className="text-[11px] font-medium text-zinc-300">
                Academic Domains / Subjects (Select one or more)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {ACADEMIC_DOMAINS.map((domain) => {
                  const selected = form.subjects.includes(domain);
                  return (
                    <button
                      key={domain}
                      type="button"
                      onClick={() => toggleDomain(domain)}
                      className={`px-3 py-1.5 rounded-full text-[11px] font-medium border cursor-pointer transition-colors ${
                        selected
                          ? 'bg-purple-500/25 border-purple-400/55 text-white'
                          : 'bg-white/[0.04] border-white/[0.1] text-zinc-300 hover:text-white'
                      }`}
                    >
                      {selected ? '✓ ' : ''}
                      {domain}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Description */}
            <div className="space-y-1 lg:col-span-2">
              <label className="text-[11px] font-medium text-zinc-300">
                Description <span className="text-red-300">*</span>
              </label>
              <textarea
                rows={4}
                maxLength={4000}
                value={form.description}
                onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                placeholder="Describe the internship scope, research areas, selection expectations, or program highlights…"
                className="w-full px-3 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.12] text-xs text-white placeholder:text-zinc-500 resize-y"
              />
            </div>

            {/* Eligibility & Duration */}
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-zinc-300">Eligibility</label>
              <input
                type="text"
                maxLength={600}
                value={form.eligibility}
                onChange={(e) => setForm((p) => ({ ...p, eligibility: e.target.value }))}
                placeholder="e.g. UG / BS-MS / M.Sc students (2nd year onwards)"
                className="w-full px-3 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.12] text-xs text-white placeholder:text-zinc-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-medium text-zinc-300">Duration</label>
              <input
                type="text"
                maxLength={100}
                value={form.duration}
                onChange={(e) => setForm((p) => ({ ...p, duration: e.target.value }))}
                placeholder="e.g. 8 Weeks (May – July) or Leave blank if not specified"
                className="w-full px-3 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.12] text-xs text-white placeholder:text-zinc-500"
              />
            </div>

            {/* Stipend */}
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-zinc-300">Stipend Type</label>
              <div className="grid grid-cols-3 gap-1.5">
                {(['Paid', 'Unpaid', 'Not specified'] as StipendType[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() =>
                      setForm((p) => ({
                        ...p,
                        stipendType: st,
                        stipendAmount: st === 'Paid' ? p.stipendAmount : '',
                      }))
                    }
                    className={`py-2 rounded-xl border text-[11px] font-semibold cursor-pointer ${
                      form.stipendType === st
                        ? 'bg-white text-zinc-950 border-white'
                        : 'bg-white/[0.04] text-zinc-300 border-white/[0.12]'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-medium text-zinc-300">
                Stipend Amount {form.stipendType === 'Paid' ? '(e.g. ₹15,000/month)' : '(disabled unless Paid)'}
              </label>
              <input
                type="text"
                disabled={form.stipendType !== 'Paid'}
                maxLength={100}
                value={form.stipendAmount}
                onChange={(e) => setForm((p) => ({ ...p, stipendAmount: e.target.value }))}
                placeholder={
                  form.stipendType === 'Paid' ? 'e.g. ₹12,500/month + hostel' : form.stipendType
                }
                className="w-full px-3 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.12] text-xs text-white placeholder:text-zinc-500 disabled:opacity-45"
              />
            </div>

            {/* Mode & Location */}
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-zinc-300">Mode</label>
              <div className="grid grid-cols-3 gap-1.5">
                {(['Online', 'Offline', 'Hybrid'] as InternshipMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, mode: m }))}
                    className={`py-2 rounded-xl border text-[11px] font-semibold cursor-pointer ${
                      form.mode === m
                        ? 'bg-white text-zinc-950 border-white'
                        : 'bg-white/[0.04] text-zinc-300 border-white/[0.12]'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-medium text-zinc-300">Location</label>
              <input
                type="text"
                maxLength={160}
                value={form.location}
                onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
                placeholder="e.g. Bengaluru, India / Remote"
                className="w-full px-3 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.12] text-xs text-white placeholder:text-zinc-500"
              />
            </div>

            {/* Dates: Open Date, Deadline, Expiry Date, Closing Soon Days */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 lg:col-span-2 rounded-xl bg-white/[0.02] border border-white/[0.08] p-3.5">
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-zinc-300">
                  Opens On (optional, for Upcoming)
                </label>
                <input
                  type="date"
                  value={form.applicationOpenDateStr}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, applicationOpenDateStr: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-[#0b0b0e] border border-white/[0.12] text-xs text-white"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[11px] font-medium text-zinc-300">
                    Company Deadline (optional)
                  </label>
                  {form.applicationDeadlineStr && (
                    <button
                      type="button"
                      onClick={() =>
                        setForm((p) => ({ ...p, applicationDeadlineStr: '' }))
                      }
                      className="text-[10.5px] text-zinc-400 hover:text-white underline cursor-pointer"
                    >
                      Clear (Unspecified)
                    </button>
                  )}
                </div>
                <input
                  type="date"
                  value={form.applicationDeadlineStr}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, applicationDeadlineStr: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-[#0b0b0e] border border-white/[0.12] text-xs text-white"
                />
                <p className="text-[10px] text-zinc-500">
                  Leave blank if the company has not specified a last date to apply.
                </p>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[11px] font-medium text-zinc-300">
                    Website Expiry Date <span className="text-red-300">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, expiryDateStr: '2027-06-30' }))}
                    className="text-[10.5px] text-purple-300 hover:text-purple-200 underline cursor-pointer"
                  >
                    Jun 30, 2027
                  </button>
                </div>
                <input
                  type="date"
                  value={form.expiryDateStr}
                  onChange={(e) => setForm((p) => ({ ...p, expiryDateStr: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl bg-[#0b0b0e] border border-white/[0.12] text-xs text-white"
                />
                <p className="text-[10px] text-zinc-500">
                  After this date, the listing automatically expires from our site.
                </p>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-medium text-zinc-300">
                  Closing Soon Window (days)
                </label>
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={form.closingSoonDays}
                  onChange={(e) => setForm((p) => ({ ...p, closingSoonDays: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl bg-[#0b0b0e] border border-white/[0.12] text-xs text-white"
                />
              </div>
            </div>
          </div>

          {/* Read-only System Timestamps */}
          <div className="rounded-xl bg-black/30 border border-white/[0.07] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 font-mono text-[10.5px] text-zinc-400">
            <span>
              Listing Date:{' '}
              <strong className="text-zinc-200">
                {editingInternship?.listingDate
                  ? formatInternshipDate(editingInternship.listingDate)
                  : 'Auto-set when saved'}
              </strong>
            </span>
            <span>
              Last Updated:{' '}
              <strong className="text-zinc-200">
                {editingInternship?.lastUpdated
                  ? formatInternshipDate(editingInternship.lastUpdated)
                  : 'Auto-set on save'}
              </strong>
            </span>
          </div>

          {/* Form Action Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-white/[0.08]">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={formBusy}
                onClick={handleCancelForm}
                className="px-3.5 py-2 rounded-xl bg-white/[0.05] border border-white/[0.12] text-xs font-medium text-zinc-300 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={formBusy}
                onClick={handleOpenPreviewFromForm}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.08] border border-white/[0.16] text-xs font-semibold text-white hover:bg-white/[0.15] cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Preview Listing</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 ml-auto">
              <button
                type="button"
                disabled={formBusy}
                onClick={() => void handleSaveForm('draft')}
                className="px-4 py-2 rounded-xl bg-amber-500/20 border border-amber-400/40 text-xs font-semibold text-amber-200 hover:bg-amber-500/30 cursor-pointer disabled:opacity-50"
              >
                {formBusy ? 'Saving…' : 'Save Draft'}
              </button>
              <button
                type="button"
                disabled={formBusy}
                onClick={() => void handleSaveForm('published')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-zinc-950 text-xs font-bold hover:bg-zinc-200 cursor-pointer disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{formBusy ? 'Publishing…' : 'Publish Internship'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* B. MANAGE EXISTING INTERNSHIPS */}
      {!standaloneLogosOnly && subTab === 'manage' && (
        <div className="rounded-2xl bg-[#111114] border border-white/[0.12] p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-white/[0.08]">
            <div>
              <p className="text-xs font-semibold text-white">Company Internship Portals &amp; Bulk Expiry</p>
              <p className="text-[11px] text-zinc-400">
                Import all 10 shortlisted companies (default website expiry: June 30, 2027), or update the website expiry date for all existing listings at once.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-auto">
              <div className="inline-flex items-center gap-1.5 rounded-xl bg-[#0b0b0e] border border-white/[0.12] p-1">
                <input
                  type="date"
                  aria-label="Bulk website expiry date"
                  value={bulkExpiryDate}
                  onChange={(e) => setBulkExpiryDate(e.target.value)}
                  className="bg-transparent px-2 py-1 text-[11px] text-white focus:outline-none"
                />
                <button
                  type="button"
                  disabled={bulkExpiryBusy || !bulkExpiryDate}
                  onClick={() => void handleBulkSetExpiry(bulkExpiryDate)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/35 text-[11px] font-semibold text-emerald-200 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  <Calendar className="w-3 h-3" aria-hidden="true" />
                  <span>
                    {bulkExpiryBusy
                      ? 'Updating…'
                      : bulkExpiryDate === '2027-06-30'
                        ? 'Set All → Jun 30, 2027'
                        : 'Set All Expiry'}
                  </span>
                </button>
              </div>
              <button
                type="button"
                disabled={seedVerifiedBusy}
                onClick={() => void handleSeedVerifiedInternships()}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-500/15 border border-blue-400/35 text-[11px] font-semibold text-blue-200 hover:bg-blue-500/25 cursor-pointer disabled:opacity-50 shrink-0"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{seedVerifiedBusy ? 'Importing…' : 'Import 6 Verified Internships'}</span>
              </button>
              <button
                type="button"
                disabled={seedCompanyBusy}
                onClick={() => void handleSeedCompanyPortals()}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-purple-500/15 border border-purple-400/35 text-[11px] font-semibold text-purple-200 hover:bg-purple-500/25 cursor-pointer disabled:opacity-50 shrink-0"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{seedCompanyBusy ? 'Importing…' : 'Import 10 Company Portals'}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
            <div className="relative md:col-span-6">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={manageQuery}
                onChange={(e) => setManageQuery(e.target.value)}
                placeholder="Search by title, organization, mentor, role…"
                className="w-full pl-8 pr-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.12] text-xs text-white placeholder:text-zinc-500"
              />
            </div>

            <select
              value={manageCategory}
              onChange={(e) => setManageCategory(e.target.value as 'all' | InternshipCategory)}
              className="md:col-span-3 px-3 py-2 rounded-xl bg-[#0b0b0e] border border-white/[0.12] text-xs text-white"
            >
              <option value="all">All Categories</option>
              <option value="Research">Research</option>
              <option value="Company">Company</option>
            </select>

            <select
              value={manageStatus}
              onChange={(e) =>
                setManageStatus(e.target.value as 'all' | PublicationStatus | 'expired')
              }
              className="md:col-span-3 px-3 py-2 rounded-xl bg-[#0b0b0e] border border-white/[0.12] text-xs text-white"
            >
              <option value="all">All Statuses</option>
              <option value="published">Published</option>
              <option value="draft">Draft</option>
              <option value="unpublished">Unpublished</option>
              <option value="expired">Expired</option>
            </select>
          </div>

          {filteredManage.length === 0 ? (
            <p className="text-xs text-zinc-400 py-4">
              No internship records matched this view. Click <strong>New Internship</strong> to add one.
            </p>
          ) : (
            <div className="space-y-2.5">{filteredManage.map((item) => renderInternshipRow(item))}</div>
          )}
        </div>
      )}

      {/* C. DRAFT LISTINGS */}
      {!standaloneLogosOnly && subTab === 'drafts' && (
        <div className="rounded-2xl bg-[#111114] border border-white/[0.12] p-4 sm:p-5 space-y-3">
          <h3 className="font-display text-base font-bold text-white">
            Draft Internships ({draftInternships.length})
          </h3>
          <p className="text-xs text-zinc-400">
            Drafts are hidden from students until completed and published.
          </p>
          {draftInternships.length === 0 ? (
            <p className="text-xs text-zinc-400 py-3">No draft internships saved.</p>
          ) : (
            <div className="space-y-2.5">
              {draftInternships.map((item) => renderInternshipRow(item))}
            </div>
          )}
        </div>
      )}

      {/* D. EXPIRED LISTINGS */}
      {!standaloneLogosOnly && subTab === 'expired' && (
        <div className="rounded-2xl bg-[#111114] border border-white/[0.12] p-4 sm:p-5 space-y-3">
          <h3 className="font-display text-base font-bold text-white">
            Expired Internships ({expiredInternships.length})
          </h3>
          <p className="text-xs text-zinc-400">
            Listings whose public expiry date or application deadline has passed are automatically hidden from students and kept here for record-keeping or republishing.
          </p>
          {expiredInternships.length === 0 ? (
            <p className="text-xs text-zinc-400 py-3">No expired internship listings right now.</p>
          ) : (
            <div className="space-y-2.5">
              {expiredInternships.map((item) => renderInternshipRow(item, true))}
            </div>
          )}
        </div>
      )}

      {/* E. LOGO INVENTORY */}
      {(standaloneLogosOnly || subTab === 'logos') && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Add / Edit Organization Logo Form */}
          <div className="lg:col-span-5 rounded-2xl bg-[#111114] border border-white/[0.12] p-4 sm:p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-display text-base sm:text-lg font-bold text-white">
                  {editingOrg ? `Edit: ${editingOrg.shortName}` : 'Add Organization Logo'}
                </h3>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  External HTTPS logo URLs only (no file upload). Verify the image loads cleanly before saving.
                </p>
              </div>
              {editingOrg && (
                <button
                  type="button"
                  onClick={resetOrgForm}
                  className="text-xs text-zinc-300 underline cursor-pointer"
                >
                  New
                </button>
              )}
            </div>

            <form onSubmit={(e) => void handleSaveOrg(e)} className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-zinc-300">
                  Organization Name <span className="text-red-300">*</span>
                </label>
                <input
                  required
                  minLength={2}
                  maxLength={160}
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  placeholder="e.g. Tata Institute of Fundamental Research"
                  className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.12] text-xs text-white placeholder:text-zinc-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-zinc-300">
                    Short Name <span className="text-red-300">*</span>
                  </label>
                  <input
                    required
                    minLength={1}
                    maxLength={60}
                    value={orgShort}
                    onChange={(e) => setOrgShort(e.target.value)}
                    placeholder="e.g. TIFR"
                    className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.12] text-xs text-white placeholder:text-zinc-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-zinc-300">Type</label>
                  <select
                    value={orgType}
                    onChange={(e) => setOrgType(e.target.value as OrganizationType)}
                    className="w-full px-2.5 py-2 rounded-xl bg-[#0b0b0e] border border-white/[0.12] text-xs text-white"
                  >
                    <option value="Research Institute">Research Institute</option>
                    <option value="University">University</option>
                    <option value="Company">Company</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-medium text-zinc-300">
                  Aliases / Keywords (comma-separated)
                </label>
                <input
                  value={orgAliasesText}
                  onChange={(e) => setOrgAliasesText(e.target.value)}
                  placeholder="e.g. TIFR Mumbai, Homi Bhabha"
                  className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.12] text-xs text-white placeholder:text-zinc-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-medium text-zinc-300">
                  External Logo URL (https://)
                </label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    maxLength={512}
                    value={orgLogoUrl}
                    onChange={(e) => {
                      setOrgLogoUrl(e.target.value);
                      setLogoTestState({ status: 'idle' });
                    }}
                    placeholder="https://upload.wikimedia.org/.../logo.svg"
                    className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.12] text-xs text-white placeholder:text-zinc-500"
                  />
                  <button
                    type="button"
                    disabled={!orgLogoUrl.trim() || logoTestState.status === 'testing'}
                    onClick={() => void handleTestLogoImage()}
                    className="px-3 py-2 rounded-xl bg-white/[0.08] border border-white/[0.14] text-[11px] font-semibold text-white hover:bg-white/[0.15] shrink-0 cursor-pointer disabled:opacity-45"
                  >
                    {logoTestState.status === 'testing' ? 'Testing…' : 'Verify Image'}
                  </button>
                </div>

                {/* Live Logo Preview */}
                <div className="rounded-xl bg-black/30 border border-white/[0.08] p-2.5 flex items-center gap-3">
                  <OrganizationLogoBadge
                    organization={{
                      id: 'preview',
                      organizationName: orgName || 'Organization',
                      shortName: orgShort || 'ORG',
                      aliases: [],
                      organizationType: orgType,
                      logoUrl: isValidHttpsUrl(orgLogoUrl) ? orgLogoUrl : '',
                      officialWebsite: '',
                      isActive: true,
                      createdBy: adminUid,
                      createdAt: null,
                      lastUpdated: null,
                    }}
                    fallbackName={orgName || 'ORG'}
                    size="card"
                  />
                  <div className="min-w-0 text-[11px]">
                    {logoTestState.status === 'ok' ? (
                      <p className="text-emerald-300 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>{logoTestState.message}</span>
                      </p>
                    ) : logoTestState.status === 'error' ? (
                      <p className="text-red-300">{logoTestState.message}</p>
                    ) : (
                      <p className="text-zinc-400">
                        Preview shown with monogram fallback if URL is blank or blocked.
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-medium text-zinc-300">
                  Official Website (optional https://)
                </label>
                <input
                  type="url"
                  maxLength={512}
                  value={orgWebsite}
                  onChange={(e) => setOrgWebsite(e.target.value)}
                  placeholder="https://www.tifr.res.in"
                  className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.12] text-xs text-white placeholder:text-zinc-500"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-zinc-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={orgActive}
                  onChange={(e) => setOrgActive(e.target.checked)}
                />
                <span>Active (available in Internship selector &amp; public directory)</span>
              </label>

              <button
                type="submit"
                disabled={orgBusy}
                className="w-full py-2.5 rounded-xl bg-white text-zinc-950 text-xs font-bold hover:bg-zinc-200 cursor-pointer disabled:opacity-50"
              >
                {orgBusy
                  ? 'Verifying & Saving…'
                  : editingOrg
                    ? 'Update Organization'
                    : 'Save to Logo Inventory'}
              </button>
            </form>
          </div>

          {/* Inventory List + Import 12 Verified Institutes */}
          <div className="lg:col-span-7 rounded-2xl bg-[#111114] border border-white/[0.12] p-4 sm:p-5 space-y-4 min-w-0">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <h3 className="font-display text-base sm:text-lg font-bold text-white">
                Stored Organizations ({organizations.length})
              </h3>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={seedIitBusy || seedBusy}
                  onClick={() => void handleSeedAllIits()}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-purple-500/15 border border-purple-400/35 text-[11px] font-semibold text-purple-200 hover:bg-purple-500/25 cursor-pointer disabled:opacity-50 shrink-0"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{seedIitBusy ? 'Importing IITs…' : 'Import 23 IITs'}</span>
                </button>
                <button
                  type="button"
                  disabled={seedBusy || seedIitBusy}
                  onClick={() => void handleSeedVerified()}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/25 cursor-pointer disabled:opacity-50 shrink-0"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{seedBusy ? 'Importing…' : 'Import 12 Verified Institutes'}</span>
                </button>
              </div>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={logoSearch}
                onChange={(e) => setLogoSearch(e.target.value)}
                placeholder="Search organization name, short name, or alias…"
                className="w-full pl-8 pr-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.12] text-xs text-white placeholder:text-zinc-500"
              />
            </div>

            {filteredLogos.length === 0 ? (
              <p className="text-xs text-zinc-400 py-3">
                No organizations found. Add one using the form or import the 12 verified institute logos.
              </p>
            ) : (
              <div className="space-y-2 max-h-[560px] overflow-y-auto pr-0.5">
                {filteredLogos.map((org) => (
                  <div
                    key={org.id}
                    className={`rounded-xl bg-white/[0.03] border border-white/[0.08] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
                      !org.isActive ? 'opacity-60' : ''
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <OrganizationLogoBadge organization={org} size="sm" />
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="font-semibold text-white truncate">{org.organizationName}</p>
                          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-white/[0.06] text-zinc-300">
                            {org.shortName}
                          </span>
                          <span
                            className={`font-mono text-[10px] px-1.5 py-0.5 rounded ${
                              org.isActive
                                ? 'bg-emerald-500/15 text-emerald-300'
                                : 'bg-zinc-700/40 text-zinc-400'
                            }`}
                          >
                            {org.isActive ? 'Active' : 'Inactive'}
                          </span>
                        </div>
                        <p className="text-[11px] text-zinc-400 truncate">
                          {org.organizationType}
                          {org.aliases.length > 0 ? ` · Aliases: ${org.aliases.join(', ')}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleStartEditOrg(org)}
                        className="px-2.5 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.16] border border-white/[0.14] text-[11px] font-semibold text-white cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await adminToggleOrganizationActive(adminUid, org, !org.isActive);
                            onNotify(
                              `${org.organizationName} ${!org.isActive ? 'activated' : 'deactivated'}.`
                            );
                            await onRefresh();
                          } catch (err) {
                            onNotify(
                              err instanceof Error ? err.message : 'Unable to update organization status.'
                            );
                          }
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.12] text-[11px] text-zinc-300 cursor-pointer"
                      >
                        {org.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Built-In Career & Certificate Icon Library (Replicated SVG Assets) */}
          <div className="lg:col-span-12 rounded-2xl bg-[#111114] border border-white/[0.12] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base sm:text-lg font-bold text-white">
                  Built-In Career &amp; Certificate Icon Inventory
                </h3>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  Pure SVG icons powering Workshop &amp; Internship thumbnails and subtle certificate margin accents — zero external files or Firestore reads.
                </p>
              </div>
              <span className="rounded-lg border border-white/[0.12] bg-white/[0.04] px-2.5 py-1 font-mono text-[10.5px] text-zinc-300">
                {CAREER_ICON_LIBRARY.length} Vector Icons
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
              {CAREER_ICON_LIBRARY.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-3 flex flex-col items-center gap-2 text-center"
                >
                  <div
                    className="h-16 w-16 rounded-xl flex items-center justify-center p-2 shadow-inner"
                    style={{ backgroundColor: item.bg }}
                  >
                    <CareerStickerIcon id={item.id} size={46} />
                  </div>
                  <div className="space-y-0.5">
                    <div className="text-[11px] font-semibold text-white leading-tight">
                      {item.label}
                    </div>
                    <div className="text-[9.5px] font-mono text-zinc-400">
                      {item.group}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Preview Card Overlay */}
      {previewRecord && !previewModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewRecord(null)}
        >
          <div
            className="w-full max-w-md space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between text-xs text-zinc-200 px-1">
              <span className="font-mono uppercase tracking-wider text-purple-200">
                Public Card Preview (click card for detail modal)
              </span>
              <button
                type="button"
                onClick={() => setPreviewRecord(null)}
                aria-label="Close preview"
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <InternshipCard
              internship={previewRecord}
              organization={orgMap[previewRecord.organizationId]}
              onOpenDetail={() => setPreviewModalOpen(true)}
            />
          </div>
        </div>
      )}

      {previewRecord && previewModalOpen && (
        <InternshipDetailModal
          internship={previewRecord}
          organization={orgMap[previewRecord.organizationId]}
          isPreview
          onClose={() => {
            setPreviewModalOpen(false);
            setPreviewRecord(null);
          }}
        />
      )}
    </div>
  );
}
