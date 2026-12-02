import { ArrowLeft } from 'lucide-react';
import PageHeader from '@/components/ui/PageHeader';
import { Button } from '@/shared/components/common';
import PageSpinner from '@/shared/components/PageSpinner';
import '@/shared/styles/hospitalProfile.css';

/** Page title and dashboard action used by the Hospital Admin profile. */
export function HospitalProfileHeader({ onDashboard }) {
  return (
    <PageHeader
      title="My Profile"
      actions={
        <Button variant="outline" size="sm" onClick={onDashboard}>
          <ArrowLeft size={16} /> Dashboard
        </Button>
      }
    />
  );
}

/** Loading state: same header and spinner treatment as the Hospital Admin profile. */
export function HospitalProfileLoading({ onDashboard }) {
  return (
    <div className="hospital-profile-page">
      <HospitalProfileHeader onDashboard={onDashboard} />
      <PageSpinner label="Loading profile…" />
    </div>
  );
}
