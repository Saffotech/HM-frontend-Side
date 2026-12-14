import { formatCurrency } from '@/shared/utils/formatCurrency';
import '../styles/patientBillingHistory.css';

const fields = [
  ['Net charges', 'net_charges'],
  ['Invoiced', 'total_invoiced'],
  ['Patient paid', 'patient_paid'],
  ['Unbilled patient amount', 'total_unbilled'],
  ['Patient outstanding', 'patient_outstanding'],
  ['Insurer outstanding', 'insurer_outstanding'],
];

export default function IpdFinancialSummary({ summary }) {
  if (!summary) return null;
  return (
    <section className="ipd-history ipd-card ipd-history__panel" aria-label="Admission financial position">
      <h2>Admission financial position</h2>
      <dl className="ipd-history__summary">
        {fields.map(([label, key]) => (
          <div key={key} data-total={key === 'patient_outstanding' ? 'balance' : key}>
            <dt>{label}</dt>
            <dd>{formatCurrency(summary[key], { empty: '—' })}</dd>
          </div>
        ))}
      </dl>
      {summary.discharge_clearance_status === 'awaiting_approval' && (
        <p className="ipd-page__subtitle">
          Insurance approval pending. Provisional coverage {formatCurrency(summary.provisional_coverage)} ({summary.coverage_basis}).
        </p>
      )}
    </section>
  );
}
