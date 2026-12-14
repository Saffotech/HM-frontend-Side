import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useParams, useSearchParams } from 'react-router-dom';
import { Button, EmptyState, QueryFeedback } from '@/shared/components/common';
import { ROUTES } from '@/shared/constants';
import { formatCurrency } from '@/shared/utils/formatCurrency';
import IpdPageHeader from '@/features/ipd/components/IpdPageHeader';
import useIpdBackNavigation from '@/features/ipd/hooks/useIpdBackNavigation';
import { useIpdPermissionSet } from '@/features/ipd/hooks/useIpdPermission';
import { buildBillingHistory } from '@/features/ipd/billing/patientBillingHistoryModel';
import { loadPatientBillingHistory } from '@/features/ipd/billing/patientBillingHistoryMock';
import '../styles/patientBillingHistory.css';

const recordTypes = ['All Records', 'Bills', 'Payments', 'Daily Charges', 'Insurance', 'Outstanding'];
const statuses = ['Paid', 'Partly paid', 'Outstanding', 'Received', 'Billed', 'Unbilled', 'Approved'];
const summaryFields = [
  ['Total Bill Amount', 'total'], ['Insurance Covered', 'covered'], ['Patient Payable', 'payable'],
  ['Total Paid', 'paid'], ['Outstanding Balance', 'balance'],
];
const money = (amount) => formatCurrency(amount, { empty: '—' });
const dateLabel = (date) => date
  ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(date))
  : '—';

function BillDetails({ bill, payments }) {
  return (
    <div className="ipd-history__detail">
      <h3>{bill.number} · {dateLabel(bill.date)}</h3>
      <table className="ipd-table">
        <thead><tr><th>Category</th><th>Item</th><th>Qty</th><th>Unit price</th><th>Total</th></tr></thead>
        <tbody>{bill.items.map((item) => (
          <tr key={item.id}><td>{item.category}</td><td>{item.description}</td><td>{item.qty}</td><td>{money(item.rate)}</td><td>{money(item.qty * item.rate)}</td></tr>
        ))}</tbody>
      </table>
      <p>Total {money(bill.total)} · Insurance {money(bill.insurance)} · Patient payable {money(bill.total - bill.insurance)} · Paid {money(bill.paid)} · Balance {money(bill.balance)}</p>
      {payments.map((payment) => (
        <p key={payment.id}>{dateLabel(payment.date)} · {payment.receipt} · {payment.method} · {payment.reference || 'No reference'} · {money(payment.amount)}</p>
      ))}
    </div>
  );
}

function HistoryRecords({ history }) {
  const [type, setType] = useState('All Records');
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [openBill, setOpenBill] = useState(null);
  const term = search.trim().toLowerCase();
  const records = history.records.filter((record) =>
    (type === 'All Records' || record.type === type || (type === 'Outstanding' && record.type === 'Bills' && record.balance > 0))
    && (!status || record.status === status)
    && (!from || record.date >= from)
    && (!to || record.date <= to)
    && (!term || [record.number, record.reference, history.bills.find((bill) => bill.id === record.billId)?.number]
      .some((value) => value?.toLowerCase().includes(term))),
  );
  const showPayments = type === 'Payments';

  return (
    <section className="ipd-card ipd-history__panel" aria-label="Billing records">
      <h2>{showPayments ? 'Payment History' : 'Billing History'}</h2>
      <div className="ipd-history__filters">
        <label>Record type<select className="ipd-input" value={type} onChange={(event) => setType(event.target.value)}>{recordTypes.map((option) => <option key={option}>{option}</option>)}</select></label>
        <label>Search<input className="ipd-input" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Bill or receipt number" /></label>
        <label>From<input className="ipd-input" type="date" value={from} max={to || undefined} onChange={(event) => setFrom(event.target.value)} /></label>
        <label>To<input className="ipd-input" type="date" value={to} min={from || undefined} onChange={(event) => setTo(event.target.value)} /></label>
        <label>Status<select className="ipd-input" value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses</option>{statuses.map((option) => <option key={option}>{option}</option>)}</select></label>
      </div>
      {records.length ? (
        <div className="ipd-table-wrap">
          <table className="ipd-table">
            <thead><tr>
              {(showPayments
                ? ['Payment date', 'Receipt no.', 'Reference', 'Method', 'Received', 'Related bill', 'Status']
                : ['Date', 'Bill / receipt no.', 'Description', 'Category', 'Total amount', 'Paid amount', 'Balance', 'Status', 'Action']
              ).map((label) => <th key={label} scope="col">{label}</th>)}
            </tr></thead>
            <tbody>{records.map((record) => (
              <tr key={record.id}>
                <td>{dateLabel(record.date)}</td><td>{record.number ?? '—'}</td>
                {showPayments ? (
                  <><td>{record.reference ?? '—'}</td><td>{record.method}</td><td className="ipd-history__money">{money(record.amount)}</td><td>{history.bills.find((bill) => bill.id === record.billId)?.number ?? '—'}</td></>
                ) : (
                  <><td>{record.description}</td><td>{record.category}</td><td className="ipd-history__money">{money(record.total)}</td><td className="ipd-history__money">{money(record.paid)}</td><td className="ipd-history__money">{money(record.balance)}</td></>
                )}
                <td><span className="ipd-history__status">{record.status}</span></td>
                {!showPayments && <td>{record.billId && <Button type="button" variant="secondary" size="sm" aria-expanded={openBill === record.billId} onClick={() => setOpenBill(openBill === record.billId ? null : record.billId)}>Details</Button>}</td>}
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : <p className="ipd-page__subtitle">No records match these filters.</p>}
      {history.bills.filter((bill) => bill.id === openBill).map((bill) => (
        <BillDetails key={bill.id} bill={bill} payments={history.payments.filter((payment) => payment.billId === bill.id)} />
      ))}
    </section>
  );
}

export default function IpdPatientBillingHistoryPage() {
  const { patientId } = useParams();
  const [params, setParams] = useSearchParams();
  const admissionId = params.get('admissionId');
  const selectedId = params.get('stay') ?? admissionId;
  const goBack = useIpdBackNavigation(ROUTES.IPD_BILLING);
  const { canViewPaymentHistory } = useIpdPermissionSet();
  const query = useQuery({
    queryKey: ['ipd', 'demo-patient-billing-history', patientId, admissionId],
    queryFn: () => loadPatientBillingHistory({ patientId, admissionId }),
    enabled: canViewPaymentHistory,
    retry: false,
  });
  const data = query.data;
  const stay = data?.stays.find((entry) => entry.id === selectedId);
  const history = stay ? buildBillingHistory(data, stay.id) : null;

  return (
    <div className="ipd-page ipd-history">
      <IpdPageHeader title="Patient Billing History" subtitle="Demo data · illustrative patient and billing records"
        actions={<Button type="button" variant="secondary" size="sm" onClick={goBack}>Back</Button>} />
      {!canViewPaymentHistory ? <EmptyState title="Billing history access required" />
        : query.isPending ? <QueryFeedback isLoading />
        : query.isError ? <QueryFeedback isError error={query.error} onRetry={query.refetch} />
        : !stay ? <EmptyState title="Admission unavailable" />
        : <>
          <section className="ipd-card ipd-history__panel">
            <div className="ipd-history__patient">
              <h2>{data.patient.name}</h2>
              <label>Admission <select className="ipd-input" value={stay.id} onChange={(event) => {
                const next = new URLSearchParams(params);
                next.set('stay', event.target.value);
                setParams(next, { replace: true });
              }}>{data.stays.map((entry) => <option value={entry.id} key={entry.id}>{entry.number}</option>)}</select></label>
            </div>
            <dl className="ipd-history__facts">
              {Object.entries({ UHID: data.patient.uhid, Admitted: dateLabel(stay.admitted), Discharged: dateLabel(stay.discharged), Doctor: data.patient.doctor, Department: data.patient.department, 'Ward / Bed': stay.bed, Status: stay.status }).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
            </dl>
          </section>
          <dl className="ipd-history__summary">
            {summaryFields.map(([label, key]) => <div className="ipd-card" key={key} data-total={key}><dt>{label}</dt><dd>{money(history.summary[key])}</dd></div>)}
          </dl>
          <HistoryRecords key={stay.id} history={history} />
          {history.insurance.map((claim) => (
            <section className="ipd-card ipd-history__panel" key={claim.id}>
              <h2>Insurance History</h2>
              <dl className="ipd-history__facts">
                {Object.entries({ Provider: claim.provider, Policy: claim.policy, Claim: claim.number, Claimed: money(claim.claimed), Approved: money(claim.approved), 'Patient contribution': money(history.summary.payable), 'Insurance remaining': money(claim.approved - claim.received), Status: claim.status }).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
              </dl>
            </section>
          ))}
        </>}
    </div>
  );
}
