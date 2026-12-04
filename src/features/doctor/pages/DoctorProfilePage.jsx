/**
 * Doctor Phase 2 by Atharva —
 * Doctor self-service profile page against GET/PUT /doctor/profile + image APIs.
 * Editable vs admin read-only fields follow the frontend guide contract.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Briefcase,
  CalendarDays,
  Edit3,
  FlaskConical,
  LayoutDashboard,
  Lock,
  Phone,
  Shield,
  Trash2,
  Upload,
  User,
  Users,
  X,
  LogOut,
} from 'lucide-react';
import DoctorShell from '@/features/doctor/components/DoctorShell';
import {
  DOCTOR_PROFILE_EDITABLE_TOP_KEYS,
  resolveDoctorProfileImageUrl,
} from '@/features/doctor/api/profile';
import {
  useDeleteDoctorProfileImageMutation,
  useDoctorProfileQuery,
  useUpdateDoctorProfileMutation,
  useUploadDoctorProfileImageMutation,
} from '@/features/doctor/hooks/useDoctorProfileQuery';
import { useDoctorPermissionSet, useDoctorSectionAccess } from '@/features/doctor/hooks/useDoctorPermission';
import { withDoctorSection } from '@/features/doctor/utils/doctorSection';
import { ROUTES } from '@/shared/constants';
import { useAuthStore } from '@/shared/store/useAuthStore';
import useLogoutConfirmation from '@/shared/hooks/useLogoutConfirmation';
import {
  HospitalProfileHeader,
  HospitalProfileLoading,
} from '@/shared/components/hospitalProfile/HospitalProfileChrome';
import { Button, ConfirmDialog, DateInput, EmptyState, ProfilePhoneField, ProfilePhotoCropDialog } from '@/shared/components/common';
import ChangePasswordSection from '@/shared/components/ChangePasswordSection';
import { toast } from '@/shared/utils/toast';
import { rejectProfilePhoto } from '@/shared/utils/profilePhoto';
import { formatCurrency } from '@/shared/utils/formatCurrency';
import {
  formatPhoneCodeInput,
  formatPhoneDisplay,
  normalizePhoneCode,
  PHONE_CODE_PATTERN,
} from '@/shared/utils/phoneCountryCode';
import { formatPhoneInput } from '@/shared/utils/validators';
import {
  capitalizeFirst,
  displayProfileText,
  parseProfileLanguages,
} from '@/shared/utils/profileTextFormat';
import { formatPersonName } from '@/shared/utils/formatPersonName';
import '../styles/doctor-ui.css';
import '@/shared/styles/hospitalProfile.css';

const GENDER_OPTIONS = [
  { value: 1, label: 'Male' },
  { value: 2, label: 'Female' },
  { value: 3, label: 'Other' },
  { value: 4, label: 'Prefer not to say' },
];

const TEN_DIGIT_PHONE = /^\d{10}$/;
const VALID_GENDER_VALUES = GENDER_OPTIONS.map((o) => o.value);

/** Doctor Phase 2 by Atharva — phone / emergency phone must be exactly 10 digits */
function isStrictTenDigitPhone(value) {
  return TEN_DIGIT_PHONE.test(String(value ?? '').trim());
}

function isValidGender(value) {
  return VALID_GENDER_VALUES.includes(Number(value));
}

function genderLabel(code) {
  return GENDER_OPTIONS.find((o) => o.value === code)?.label ?? null;
}

function fmtShift(shift) {
  if (!shift) return null;
  return shift.name || null;
}

/** Doctor Phase 2 by Atharva — relative “updated ago” for hero status */
function formatUpdatedAgo(iso) {
  if (!iso) return null;
  const then = new Date(iso);
  if (Number.isNaN(then.getTime())) return null;
  const diffMs = Date.now() - then.getTime();
  if (diffMs < 0) return 'just now';
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks}w ago`;
  return then.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function buildEditableForm(profile) {
  return {
    qualification: capitalizeFirst(profile?.qualification ?? ''),
    experience_years:
      profile?.experience_years === null || profile?.experience_years === undefined
        ? ''
        : String(profile.experience_years),
    bio: capitalizeFirst(profile?.bio ?? ''),
    languages: Array.isArray(profile?.languages)
      ? profile.languages.map((l) => capitalizeFirst(l)).join(', ')
      : '',
    phone: formatPhoneInput(profile?.phone ?? ''),
    phone_code: normalizePhoneCode(profile?.phone_code),
    address_line: capitalizeFirst(profile?.address?.line ?? ''),
    city: capitalizeFirst(profile?.address?.city ?? ''),
    state: capitalizeFirst(profile?.address?.state ?? ''),
    date_of_birth: profile?.date_of_birth ?? '',
    gender: profile?.gender ?? '',
    emergency_contact_name: capitalizeFirst(profile?.emergency_contact?.name ?? ''),
    emergency_contact_phone: formatPhoneInput(profile?.emergency_contact?.phone ?? ''),
  };
}

/**
 * Doctor Phase 2 by Atharva —
 * Build dirty PUT payload; nest address / emergency_contact per v2.0 guide.
 */
function buildDirtyPayload(form, baseline) {
  const payload = {};

  DOCTOR_PROFILE_EDITABLE_TOP_KEYS.forEach((key) => {
    if (key === 'languages') {
      const next = parseProfileLanguages(form.languages);
      const prev = Array.isArray(baseline.languages) ? baseline.languages : [];
      if (JSON.stringify(next) !== JSON.stringify(prev)) payload.languages = next;
      return;
    }
    if (key === 'experience_years') {
      const next =
        form.experience_years === '' || form.experience_years === null
          ? null
          : Number(form.experience_years);
      const prev = baseline.experience_years ?? null;
      if (next !== prev) payload.experience_years = next;
      return;
    }
    if (key === 'gender') {
      const next = form.gender === '' || form.gender === null ? null : Number(form.gender);
      const prev = baseline.gender ?? null;
      if (next !== prev) payload.gender = next;
      return;
    }
    if (key === 'phone' || key === 'phone_code' || key === 'date_of_birth') {
      const next = form[key] === '' ? null : form[key];
      const prev = baseline[key] ?? null;
      if ((next ?? null) !== (prev ?? null)) payload[key] = next;
      return;
    }
    if (key === 'qualification' || key === 'bio') {
      const next = form[key] === '' ? null : capitalizeFirst(form[key]);
      const prev = baseline[key] ?? null;
      if ((next ?? null) !== (prev ?? null)) payload[key] = next;
    }
  });

  const nextAddress = {
    line: form.address_line === '' ? null : capitalizeFirst(form.address_line),
    city: form.city === '' ? null : capitalizeFirst(form.city),
    state: form.state === '' ? null : capitalizeFirst(form.state),
  };
  const prevAddress = baseline.address || {};
  const addressChanged =
    (nextAddress.line ?? null) !== (prevAddress.line ?? null) ||
    (nextAddress.city ?? null) !== (prevAddress.city ?? null) ||
    (nextAddress.state ?? null) !== (prevAddress.state ?? null);
  if (addressChanged) payload.address = nextAddress;

  const nextEmergency = {
    name:
      form.emergency_contact_name === ''
        ? null
        : capitalizeFirst(form.emergency_contact_name),
    phone: form.emergency_contact_phone === '' ? null : form.emergency_contact_phone,
  };
  const prevEmergency = baseline.emergency_contact || {};
  const emergencyChanged =
    (nextEmergency.name ?? null) !== (prevEmergency.name ?? null) ||
    (nextEmergency.phone ?? null) !== (prevEmergency.phone ?? null);
  if (emergencyChanged) payload.emergency_contact = nextEmergency;

  return payload;
}

function ReadField({ label, value }) {
  const display = displayProfileText(value);
  return (
    <div className="hospital-profile-field">
      <span className="hospital-profile-field__label">{label}</span>
      <p className={`hospital-profile-field__value${!display ? ' hospital-profile-field__value--empty' : ''}`}>
        {display || 'Not set'}
      </p>
    </div>
  );
}

export default function DoctorProfilePage() {
  const navigate = useNavigate();
  const { logout } = useAuthStore();
  const logoutConfirmation = useLogoutConfirmation(() => {
    logout();
    navigate(ROUTES.LOGIN);
  });
  const {
    canViewProfile,
    canUpdateProfile,
    canUploadProfileImage,
    canDeleteProfileImage,
  } = useDoctorPermissionSet();
  const { data, isLoading, isError, error, refetch } = useDoctorProfileQuery({
    enabled: canViewProfile,
  });
  const profile = data?.profile;
  const updateProfile = useUpdateDoctorProfileMutation();
  const uploadImage = useUploadDoctorProfileImageMutation();
  const deleteImage = useDeleteDoctorProfileImageMutation();

  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(null);
  const [langDraft, setLangDraft] = useState('');
  // Doctor Phase 2 by Atharva — tabs: show one section at a time; Account default
  const [activeTab, setActiveTab] = useState('account');
  const [avatarMenuOpen, setAvatarMenuOpen] = useState(false);
  const [removePhotoConfirmOpen, setRemovePhotoConfirmOpen] = useState(false);
  const [cropFile, setCropFile] = useState(null);
  const [cropUploading, setCropUploading] = useState(false);
  const avatarWrapRef = useRef(null);
  const fileInputRef = useRef(null);

  const startEdit = () => {
    if (!canUpdateProfile) {
      toast.error('You do not have permission to update profile');
      return;
    }
    // Doctor Phase 2 by Atharva — Account is read-only; edit opens Professional
    setEditing(true);
    if (activeTab === 'account') setActiveTab('professional');
  };

  useEffect(() => {
    if (profile && !editing) {
      setForm(buildEditableForm(profile));
    }
  }, [profile, editing]);

  // Doctor Phase 2 by Atharva — close avatar menu on outside click / Escape
  useEffect(() => {
    if (!avatarMenuOpen) return undefined;
    const onPointerDown = (e) => {
      if (avatarWrapRef.current && !avatarWrapRef.current.contains(e.target)) {
        setAvatarMenuOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setAvatarMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [avatarMenuOpen]);

  const displayName = useMemo(() => {
    if (!profile) return 'Doctor';
    const name = `${profile.first_name || ''} ${profile.last_name || ''}`.trim() || profile.email;
    return name.includes('@') ? name : formatPersonName(name);
  }, [profile]);

  const imageUrl = resolveDoctorProfileImageUrl(profile?.profile_image_url);

  const completionPct = Math.min(
    100,
    Math.max(0, Number(profile?.profile_completion_percentage) || 0)
  );

  const sectionAccess = useDoctorSectionAccess();
  const nav = useMemo(() => {
    const items = [
      { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard size={22} /> },
    ];
    if (sectionAccess.patients) {
      items.push({ id: 'patients', label: 'Patients', icon: <Users size={22} /> });
    }
    if (sectionAccess.labs) {
      items.push({ id: 'labs', label: 'Lab Tests', icon: <FlaskConical size={22} /> });
    }
    if (sectionAccess.schedule) {
      items.push({ id: 'schedule', label: 'Calendar', icon: <CalendarDays size={22} /> });
    }
    return items;
  }, [sectionAccess.labs, sectionAccess.patients, sectionAccess.schedule]);

  const handleNav = (id) => {
    const search = withDoctorSection(new URLSearchParams(), id).toString();
    navigate(
      {
        pathname: ROUTES.DOCTOR_DASHBOARD,
        search: search ? `?${search}` : '',
      },
      { state: { doctorSection: id } },
    );
  };

  const setField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const setTextField = (key, value) => {
    setField(key, capitalizeFirst(value));
  };

  const handleCancel = () => {
    setForm(buildEditableForm(profile));
    setEditing(false);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!canUpdateProfile) {
      toast.error('You do not have permission to update profile');
      return;
    }

    // Doctor Phase 2 by Atharva — phone & emergency_contact_phone must be exactly 10 digits
    const phone = formatPhoneInput(form?.phone);
    const emergencyPhone = formatPhoneInput(form?.emergency_contact_phone);
    const phoneCode = formatPhoneCodeInput(form?.phone_code);
    if (!PHONE_CODE_PATTERN.test(phoneCode)) {
      toast.error('Enter a valid phone code (e.g. +91)');
      setActiveTab('contact');
      return;
    }
    if (!isStrictTenDigitPhone(phone)) {
      toast.error('Phone must be a 10-digit number');
      setActiveTab('contact');
      return;
    }
    if (!isStrictTenDigitPhone(emergencyPhone)) {
      toast.error('Emergency phone must be a 10-digit number');
      setActiveTab('contact');
      return;
    }
    // Doctor Phase 2 by Atharva — gender must be one of the four options (not blank Select)
    if (!isValidGender(form?.gender)) {
      toast.error('Please select a gender');
      setActiveTab('contact');
      return;
    }

    const formForSave = {
      ...form,
      phone,
      phone_code: phoneCode,
      emergency_contact_phone: emergencyPhone,
      gender: Number(form.gender),
    };
    const payload = buildDirtyPayload(formForSave, profile);
    if (Object.keys(payload).length === 0) {
      toast.info('No changes to save');
      setEditing(false);
      return;
    }
    if (
      payload.experience_years != null &&
      (payload.experience_years < 0 || payload.experience_years > 99)
    ) {
      toast.error('Experience years must be between 0 and 99');
      return;
    }
    try {
      await updateProfile.mutateAsync(payload);
      toast.success('Profile updated');
      setEditing(false);
    } catch {
      /* toasted */
    }
  };

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!canUploadProfileImage) {
      toast.error('You do not have permission to upload profile image');
      return;
    }
    const photoError = rejectProfilePhoto(file);
    if (photoError) {
      toast.error(photoError);
      return;
    }
    setCropFile(file);
  };

  const handleCropConfirm = async (croppedFile) => {
    if (!canUploadProfileImage) {
      toast.error('You do not have permission to upload profile image');
      return;
    }
    setCropUploading(true);
    try {
      await uploadImage.mutateAsync(croppedFile);
      setCropFile(null);
      toast.success('Profile image uploaded');
    } catch {
      /* toasted */
    } finally {
      setCropUploading(false);
    }
  };

  const handleDeleteImage = async () => {
    if (!canDeleteProfileImage) {
      toast.error('You do not have permission to delete profile image');
      return;
    }
    try {
      await deleteImage.mutateAsync();
      toast.success('Profile image removed');
      setRemovePhotoConfirmOpen(false);
    } catch {
      /* toasted */
    }
  };

  const handleAvatarUploadClick = () => {
    if (!canUploadProfileImage) {
      toast.error('You do not have permission to upload profile image');
      return;
    }
    setAvatarMenuOpen(false);
    fileInputRef.current?.click();
  };

  // Doctor Phase 2 by Atharva — ask confirm before deleting profile photo
  const handleAvatarRemoveClick = () => {
    if (!canDeleteProfileImage) {
      toast.error('You do not have permission to delete profile image');
      return;
    }
    setAvatarMenuOpen(false);
    setRemovePhotoConfirmOpen(true);
  };

  const addLanguageChip = () => {
    const next = capitalizeFirst(langDraft.trim());
    if (!next) return;
    const list = parseProfileLanguages(form.languages);
    if (!list.some((l) => l.toLowerCase() === next.toLowerCase())) {
      setField('languages', [...list, next].join(', '));
    }
    setLangDraft('');
  };

  const removeLanguage = (lang) => {
    setField(
      'languages',
      parseProfileLanguages(form.languages)
        .filter((l) => l.toLowerCase() !== lang.toLowerCase())
        .join(', ')
    );
  };

  if (!canViewProfile) {
    return (
      <DoctorShell title="Doctor" nav={nav} active="profile" onSelect={handleNav}>
        <div className="hospital-profile-page">
        <HospitalProfileHeader onDashboard={() => navigate(ROUTES.DOCTOR_DASHBOARD)} />
        <EmptyState
          icon={User}
          title="Profile access denied"
          description="You do not have permission to view the doctor profile."
        />
        <div style={{ marginTop: '1rem' }}>
          <Button variant="ghost" onClick={() => navigate(ROUTES.DOCTOR_DASHBOARD)}>
            <ArrowLeft size={16} /> Dashboard
          </Button>
        </div>
        </div>
      </DoctorShell>
    );
  }

  if (isLoading) {
    return (
      <DoctorShell title="Doctor" nav={nav} active="profile" onSelect={handleNav}>
        <HospitalProfileLoading onDashboard={() => navigate(ROUTES.DOCTOR_DASHBOARD)} />
      </DoctorShell>
    );
  }

  if (isError) {
    return (
      <DoctorShell title="Doctor" nav={nav} active="profile" onSelect={handleNav}>
        <div className="hospital-profile-page">
        <HospitalProfileHeader onDashboard={() => navigate(ROUTES.DOCTOR_DASHBOARD)} />
        <EmptyState
          icon={User}
          title="Could not load profile"
          description={
            error?.message
            || (error?.status === 403
              ? "You don't have permission to view this profile."
              : error?.status === 404
                ? 'Doctor profile not found. Contact admin to create your doctor profile.'
                : 'Something went wrong. Please try again.')
          }
        />
        <div style={{ marginTop: '1rem', display: 'flex', gap: '0.5rem' }}>
          <Button variant="outline" onClick={() => refetch()}>
            Retry
          </Button>
          <Button variant="ghost" onClick={() => navigate(ROUTES.DOCTOR_DASHBOARD)}>
            <ArrowLeft size={16} /> Dashboard
          </Button>
        </div>
        </div>
      </DoctorShell>
    );
  }

  if (!profile) {
    return (
      <DoctorShell title="Doctor" nav={nav} active="profile" onSelect={handleNav}>
        <div className="hospital-profile-page">
        <HospitalProfileHeader onDashboard={() => navigate(ROUTES.DOCTOR_DASHBOARD)} />
        <EmptyState
          icon={User}
          title="Doctor profile not found"
          description="Contact admin to create your doctor profile."
        />
        <div style={{ marginTop: '1rem' }}>
          <Button variant="ghost" onClick={() => navigate(ROUTES.DOCTOR_DASHBOARD)}>
            <ArrowLeft size={16} /> Dashboard
          </Button>
        </div>
        </div>
      </DoctorShell>
    );
  }

  const saving = updateProfile.isPending;
  const hasProfileImage = Boolean(profile.profile_image_url || imageUrl);
  const canManageAvatar = canUploadProfileImage || canDeleteProfileImage;
  const departmentName =
    typeof profile.department === 'object' ? profile.department?.name : profile.department;
  const roleName = typeof profile.role === 'object' ? profile.role?.name : profile.role;

  return (
    <DoctorShell title="Doctor" nav={nav} active="profile" onSelect={handleNav}>
      <div className="hospital-profile-page">
        <HospitalProfileHeader onDashboard={() => navigate(ROUTES.DOCTOR_DASHBOARD)} />
        <div className="hospital-profile-card">
          <div className="hospital-profile-hero">
            <div className="hospital-profile-avatar-wrap" ref={avatarWrapRef}>
              <button
                type="button"
                className="hospital-profile-avatar"
                onClick={() => {
                  if (!canManageAvatar) {
                    toast.error('You do not have permission to change profile photo');
                    return;
                  }
                  setAvatarMenuOpen((open) => !open);
                }}
                aria-expanded={avatarMenuOpen}
                aria-haspopup="menu"
                aria-label="Profile photo options"
                title={
                  canManageAvatar
                    ? 'Profile photo options'
                    : 'You do not have permission to change profile photo'
                }
                style={
                  !canManageAvatar
                    ? { cursor: 'not-allowed', opacity: 0.85 }
                    : undefined
                }
              >
                {imageUrl ? (
                  <img src={imageUrl} alt="" className="hospital-profile-avatar__img" />
                ) : (
                  <div className="hospital-profile-avatar__placeholder" aria-hidden>
                    <User size={34} strokeWidth={1.75} />
                  </div>
                )}
              </button>

              {avatarMenuOpen && canManageAvatar ? (
                <div className="hospital-profile-avatar-menu" role="menu">
                  <button
                    type="button"
                    role="menuitem"
                    className="hospital-profile-avatar-menu__item"
                    onClick={handleAvatarUploadClick}
                    disabled={!canUploadProfileImage || uploadImage.isPending}
                    title={
                      canUploadProfileImage
                        ? 'Upload photo'
                        : 'You do not have permission'
                    }
                  >
                    <Upload size={14} aria-hidden />
                    {uploadImage.isPending ? 'Uploading…' : 'Upload'}
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="hospital-profile-avatar-menu__item hospital-profile-avatar-menu__item--danger"
                    onClick={handleAvatarRemoveClick}
                    disabled={
                      !canDeleteProfileImage || deleteImage.isPending || !hasProfileImage
                    }
                    title={
                      canDeleteProfileImage
                        ? 'Remove photo'
                        : 'You do not have permission'
                    }
                  >
                    <Trash2 size={14} aria-hidden />
                    {deleteImage.isPending ? 'Removing…' : 'Remove'}
                  </button>
                </div>
              ) : null}

              <input
                ref={fileInputRef}
                type="file"
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                hidden
                onChange={handleImageChange}
                disabled={uploadImage.isPending}
              />
            </div>
            <div className="hospital-profile-hero__meta">
              <div className="hospital-profile-hero__top">
                <div>
                  <h2 className="hospital-profile-hero__name">{displayName}</h2>
                  <p className="hospital-profile-hero__sub">{profile.email}</p>
                </div>
                <button
                  type="button"
                  className="hospital-profile-logout"
                  onClick={logoutConfirmation.requestLogout}
                >
                  <LogOut size={15} aria-hidden />
                  Log out
                </button>
              </div>
              <div className="hospital-profile-hero__tags">
                {departmentName ? <span className="hospital-profile-tag">{departmentName}</span> : null}
                {profile.specialization ? (
                  <span className="hospital-profile-tag">{profile.specialization}</span>
                ) : null}
                {profile.consultation_fee != null ? (
                  <span className="hospital-profile-tag">{formatCurrency(profile.consultation_fee)}</span>
                ) : null}
                {fmtShift(profile.shift) ? (
                  <span className="hospital-profile-tag">{fmtShift(profile.shift)}</span>
                ) : null}
                <span
                  className={`hospital-profile-tag ${
                    profile.is_profile_completed ? 'hospital-profile-tag--ok' : 'hospital-profile-tag--warn'
                  }`}
                >
                  {profile.is_profile_completed ? 'Profile complete' : 'Incomplete'}
                </span>
                {profile.is_active ? (
                  <span className="hospital-profile-tag hospital-profile-tag--ok">Active</span>
                ) : (
                  <span className="hospital-profile-tag hospital-profile-tag--warn">Inactive</span>
                )}
              </div>
              <div className="hospital-profile-hero__status-row">
                <div
                  className="hospital-profile-progress"
                  role="progressbar"
                  aria-valuenow={completionPct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Profile completion"
                >
                  <div className="hospital-profile-progress__track">
                    <div
                      className="hospital-profile-progress__fill"
                      style={{ width: `${completionPct}%` }}
                    />
                  </div>
                  <span className="hospital-profile-progress__label">{completionPct}% complete</span>
                </div>
                {formatUpdatedAgo(profile.updated_at) ? (
                  <p className="hospital-profile-hero__updated">
                    Profile updated {formatUpdatedAgo(profile.updated_at)}
                  </p>
                ) : null}
              </div>
            </div>
          </div>

          {/* Doctor Phase 2 by Atharva — tabs: one section visible; Account default */}
          <div className="hospital-profile-page__toolbar">
            <div className="hospital-profile-tabs" role="tablist" aria-label="Profile sections">
              {[
                { id: 'account', label: 'Account', icon: Shield },
                { id: 'professional', label: 'Professional', icon: Briefcase },
                { id: 'contact', label: 'Contact', icon: Phone },
                { id: 'security', label: 'Security', icon: Lock },
              ].map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === tab.id}
                    className={`hospital-profile-tab${activeTab === tab.id ? ' is-active' : ''}`}
                    onClick={() => setActiveTab(tab.id)}
                  >
                    <Icon size={15} aria-hidden />
                    {tab.label}
                  </button>
                );
              })}
            </div>
            <div className="hospital-profile-page__actions" style={activeTab === 'security' ? { display: 'none' } : undefined}>
              {editing ? (
                <>
                  <Button variant="outline" size="sm" onClick={handleCancel} disabled={saving}>
                    <X size={16} /> Cancel
                  </Button>
                  <Button
                    size="sm"
                    type="button"
                    disabled={saving || activeTab === 'account' || !canUpdateProfile}
                    title={
                      canUpdateProfile ? 'Save changes' : 'You do not have permission'
                    }
                    onClick={() => {
                      if (!canUpdateProfile) {
                        toast.error('You do not have permission to update profile');
                        return;
                      }
                      document.getElementById('doctor-profile-form')?.requestSubmit();
                    }}
                  >
                    {saving ? 'Saving…' : 'Save changes'}
                  </Button>
                </>
              ) : (
                <Button
                  size="sm"
                  onClick={startEdit}
                  disabled={!canUpdateProfile}
                  title={
                    canUpdateProfile ? 'Edit profile' : 'You do not have permission'
                  }
                >
                  <Edit3 size={16} /> Edit profile
                </Button>
              )}
            </div>
          </div>

          {activeTab === 'security' ? <ChangePasswordSection /> : (
          <form id="doctor-profile-form" className="hospital-profile-body" onSubmit={handleSave}>
            {activeTab === 'account' && (
            <section
              id="hospital-profile-section-account"
              className="hospital-profile-section is-active"
              role="tabpanel"
            >
              <h3 className="hospital-profile-section__title">
                <Shield size={16} aria-hidden /> Account
              </h3>
              <div className="hospital-profile-grid">
                <ReadField label="First name" value={profile.first_name ? formatPersonName(profile.first_name) : profile.first_name} />
                <ReadField label="Last name" value={profile.last_name ? formatPersonName(profile.last_name) : profile.last_name} />
                <ReadField label="Email" value={profile.email} />
                <ReadField label="Role" value={roleName} />
                <ReadField label="Employee ID" value={profile.employee_id} />
                <ReadField label="Joining date" value={profile.joining_date} />
                <ReadField label="Department" value={departmentName} />
                <ReadField label="Specialization" value={profile.specialization} />
                <ReadField label="Medical license" value={profile.medical_license_number} />
                <ReadField
                  label="Consultation fee"
                  value={
                    profile.consultation_fee != null
                      ? formatCurrency(profile.consultation_fee)
                      : null
                  }
                />
              </div>
            </section>
            )}

            {activeTab === 'professional' && (
            <section
              id="hospital-profile-section-professional"
              className="hospital-profile-section is-active"
              role="tabpanel"
            >
              <h3 className="hospital-profile-section__title">
                <Briefcase size={16} aria-hidden /> Professional
              </h3>
              <div className="hospital-profile-grid">
                {editing && form ? (
                  <>
                    <label className="hospital-profile-field">
                      <span className="hospital-profile-field__label">Qualification</span>
                      <input
                        className="hospital-profile-input"
                        value={form.qualification}
                        maxLength={255}
                        onChange={(e) => setTextField('qualification', e.target.value)}
                      />
                    </label>
                    <label className="hospital-profile-field">
                      <span className="hospital-profile-field__label">Experience (years)</span>
                      <input
                        className="hospital-profile-input"
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        maxLength={2}
                        placeholder="e.g. 05"
                        value={form.experience_years}
                        onChange={(e) => {
                          const digits = e.target.value.replace(/\D/g, '').slice(0, 2);
                          setField('experience_years', digits);
                        }}
                      />
                    </label>
                    <div className="hospital-profile-field hospital-profile-field--span">
                      <span className="hospital-profile-field__label">Languages</span>
                      <div className="hospital-profile-lang-row">
                        {parseProfileLanguages(form.languages).map((lang) => (
                          <button
                            key={lang}
                            type="button"
                            className="hospital-profile-lang-chip"
                            onClick={() => removeLanguage(lang)}
                          >
                            {lang} ×
                          </button>
                        ))}
                      </div>
                      <div className="hospital-profile-lang-add">
                        <input
                          className="hospital-profile-input"
                          placeholder="Add language"
                          value={langDraft}
                          onChange={(e) => setLangDraft(capitalizeFirst(e.target.value))}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              addLanguageChip();
                            }
                          }}
                        />
                        <Button type="button" size="sm" variant="outline" onClick={addLanguageChip}>
                          Add
                        </Button>
                      </div>
                    </div>
                    <label className="hospital-profile-field hospital-profile-field--span">
                      <span className="hospital-profile-field__label">Bio</span>
                      <textarea
                        className="hospital-profile-input"
                        rows={3}
                        value={form.bio}
                        onChange={(e) => setTextField('bio', e.target.value)}
                      />
                    </label>
                  </>
                ) : (
                  <>
                    <ReadField label="Qualification" value={profile.qualification} />
                    <ReadField
                      label="Experience (years)"
                      value={
                        profile.experience_years != null ? String(profile.experience_years) : null
                      }
                    />
                    <ReadField
                      label="Languages"
                      value={(profile.languages || []).length ? profile.languages.join(', ') : null}
                    />
                    <ReadField label="Bio" value={profile.bio} />
                  </>
                )}
              </div>
            </section>
            )}

            {activeTab === 'contact' && (
            <section
              id="hospital-profile-section-contact"
              className="hospital-profile-section is-active"
              role="tabpanel"
            >
              <h3 className="hospital-profile-section__title">
                <Phone size={16} aria-hidden /> Contact
              </h3>
              <div className="hospital-profile-grid hospital-profile-grid--contact">
                {editing && form ? (
                  <>
                    <label className="hospital-profile-field">
                      <span className="hospital-profile-field__label">Phone</span>
                      <ProfilePhoneField
                        inputClassName="hospital-profile-input"
                        phoneCode={form.phone_code}
                        phone={form.phone}
                        onPhoneCodeChange={(value) => setField('phone_code', value)}
                        onPhoneChange={(value) => setField('phone', value)}
                      />
                    </label>
                    <label className="hospital-profile-field">
                      <span className="hospital-profile-field__label">Emergency contact name</span>
                      <input
                        className="hospital-profile-input"
                        maxLength={120}
                        value={form.emergency_contact_name}
                        onChange={(e) => setField('emergency_contact_name', e.target.value)}
                      />
                    </label>
                    <label className="hospital-profile-field">
                      <span className="hospital-profile-field__label">Emergency phone</span>
                      <input
                        className="hospital-profile-input"
                        type="tel"
                        inputMode="numeric"
                        autoComplete="tel"
                        maxLength={10}
                        placeholder="10-digit number"
                        value={form.emergency_contact_phone}
                        onChange={(e) =>
                          setField('emergency_contact_phone', formatPhoneInput(e.target.value))
                        }
                      />
                    </label>
                    <label className="hospital-profile-field">
                      <span className="hospital-profile-field__label">Gender</span>
                      <select
                        className="hospital-profile-input"
                        required
                        value={form.gender === '' || form.gender == null ? '' : form.gender}
                        onChange={(e) => {
                          const next = Number(e.target.value);
                          if (!isValidGender(next)) return;
                          setField('gender', next);
                        }}
                      >
                        <option value="" disabled>
                          Select gender
                        </option>
                        {GENDER_OPTIONS.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div className="hospital-profile-field">
                      <DateInput
                        label="Date of birth"
                        className="profile-page-date-input"
                        value={form.date_of_birth || ''}
                        onChange={(e) => setField('date_of_birth', e.target.value)}
                        placeholder="DD/MM/YYYY"
                      />
                    </div>
                    <label className="hospital-profile-field">
                      <span className="hospital-profile-field__label">City</span>
                      <input
                        className="hospital-profile-input"
                        maxLength={100}
                        value={form.city}
                        onChange={(e) => setTextField('city', e.target.value)}
                      />
                    </label>
                    <label className="hospital-profile-field">
                      <span className="hospital-profile-field__label">State</span>
                      <input
                        className="hospital-profile-input"
                        maxLength={100}
                        value={form.state}
                        onChange={(e) => setTextField('state', e.target.value)}
                      />
                    </label>
                    <label className="hospital-profile-field hospital-profile-field--span">
                      <span className="hospital-profile-field__label">Address</span>
                      <textarea
                        className="hospital-profile-input"
                        rows={2}
                        value={form.address_line}
                        onChange={(e) => setTextField('address_line', e.target.value)}
                      />
                    </label>
                  </>
                ) : (
                  <>
                    <ReadField
                      label="Phone"
                      value={formatPhoneDisplay(profile.phone_code, profile.phone)}
                    />
                    <ReadField
                      label="Emergency contact name"
                      value={formatPersonName(profile.emergency_contact?.name)}
                    />
                    <ReadField
                      label="Emergency phone"
                      value={profile.emergency_contact?.phone}
                    />
                    <ReadField label="Gender" value={genderLabel(profile.gender)} />
                    <ReadField label="Date of birth" value={profile.date_of_birth} />
                    <ReadField label="City" value={profile.address?.city} />
                    <ReadField label="State" value={profile.address?.state} />
                    <div className="hospital-profile-field--span">
                      <ReadField label="Address" value={profile.address?.line} />
                    </div>
                  </>
                )}
              </div>
            </section>
            )}
          </form>
          )}
        </div>
      </div>

      <ProfilePhotoCropDialog
        isOpen={Boolean(cropFile)}
        file={cropFile}
        confirming={cropUploading || uploadImage.isPending}
        onCancel={() => {
          if (!cropUploading && !uploadImage.isPending) setCropFile(null);
        }}
        onConfirm={handleCropConfirm}
      />

      {/* Doctor Phase 2 by Atharva — confirm before removing profile photo */}
      <ConfirmDialog
        isOpen={removePhotoConfirmOpen}
        title="Remove profile photo?"
        message="This will remove your current profile photo. You can upload a new one anytime."
        confirmLabel={deleteImage.isPending ? 'Removing…' : 'Remove'}
        onCancel={() => {
          if (!deleteImage.isPending) setRemovePhotoConfirmOpen(false);
        }}
        onConfirm={handleDeleteImage}
      />

      {logoutConfirmation.dialog}
    </DoctorShell>
  );
}
