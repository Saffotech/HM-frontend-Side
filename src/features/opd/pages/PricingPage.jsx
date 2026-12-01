import { Stethoscope, Building2, Package } from 'lucide-react';
import PricingView from '@/shared/components/pricing/PricingView';

const TABS = [
  { id: 'department', label: 'Department Consultation Fees', icon: Building2 },
  { id: 'doctor', label: 'Doctor Consultation Fees', icon: Stethoscope },
  { id: 'items', label: 'Additional OPD Charges', icon: Package },
];

export default function PricingPage() {
  return (
    <PricingView
      title="Pricing"
      tabs={TABS}
    />
  );
}
