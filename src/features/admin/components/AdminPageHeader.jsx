import { PageHeader } from '@/components/ui';

/* Legacy identifier preserved: SuperAdminPageHeader. Active name: AdminPageHeader. */
export default function AdminPageHeader({
  eyebrow,
  title,
  subtitle,
  actions,
}) {
  return (
    <PageHeader
      eyebrow={eyebrow}
      title={title}
      subtitle={subtitle}
      actions={actions}
    />
  );
}
