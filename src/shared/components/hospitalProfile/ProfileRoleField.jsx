export default function ProfileRoleField({ profile }) {
  const roleDisplay = profile?.role_display || profile?.primary_role_label || '';
  const extraModuleLabels = Array.isArray(profile?.extra_modules)
    ? profile.extra_modules.map((module) => module?.label).filter(Boolean)
    : [];

  return (
    <div className="hospital-profile-field">
      <span className="hospital-profile-field__label">Role</span>
      <p className={`hospital-profile-field__value${!roleDisplay ? ' hospital-profile-field__value--empty' : ''}`}>
        {roleDisplay || 'Not set'}
      </p>
      {extraModuleLabels.length ? (
        <p className="hospital-profile-field__secondary">
          <strong>Also open:</strong> {extraModuleLabels.join(', ')}
        </p>
      ) : null}
    </div>
  );
}
