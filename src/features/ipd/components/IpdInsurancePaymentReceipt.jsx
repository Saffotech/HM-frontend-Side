import { BrandLogo, HospitalName } from '@/shared/components/common';
import { getClaimStatusLabel } from '@/features/ipd/utils/claimStatusConstants';
import { formatCurrency, getCurrencySymbol } from '@/shared/utils/formatCurrency';
import { formatIpdDateTime } from '@/features/ipd/utils/ipdFormat';
import { receiptAmountInWords } from '@/features/ipd/utils/receiptAmountInWords';

const money = (amount) => formatCurrency(amount, { empty: '—', minimumFractionDigits: 2 });

function ReceiptField({ label, value }) {
  return <div><dt>{label}</dt><dd>{value ?? '—'}</dd></div>;
}

export default function IpdInsurancePaymentReceipt({ hospital, claim, payment, patient, admission, claimDate, currentBillTotal }) {
  const contact = [
    hospital?.phone && `Phone ${hospital.phone}`,
    hospital?.email,
    hospital?.gstin && `GSTIN ${hospital.gstin}`,
  ].filter(Boolean).join(' · ');
  const admissionNo = claim.admission_no ?? admission?.admissionNo;
  const paidAt = payment?.paid_at ? formatIpdDateTime(payment.paid_at) : '—';
  const receiptNumber = payment?.receipt_no ?? payment?.receipt_number;
  const title = payment ? 'Insurance Payment Receipt' : 'Insurance Claim Statement';

  return (
    <article className="ipd-insurance-receipt">
      <header className="ipd-insurance-receipt__letterhead">
        <BrandLogo size={40} />
        <div>
          <strong>{hospital?.name || <HospitalName />}</strong>
          {hospital?.address && <p>{hospital.address}</p>}
          {contact && <p>{contact}</p>}
        </div>
        <span>Inpatient Billing</span>
      </header>
      <div className="ipd-insurance-receipt__title">
        <h1>{title}</h1><span>Original Copy</span>
      </div>
      <dl className="ipd-insurance-receipt__fields">
        {receiptNumber && <ReceiptField label="Receipt No." value={receiptNumber} />}
        <ReceiptField label={payment ? 'Payment Date' : 'Claim Date'}
          value={payment ? paidAt : formatIpdDateTime(claim.created_at ?? claimDate)} />
        <ReceiptField label="Admission No." value={admissionNo} />
        <ReceiptField label="Claim ID" value={claim.claim_id ?? claim.id} />
        {!payment && <ReceiptField label="Claim Status" value={getClaimStatusLabel(claim.claim_status ?? claim.claimStatus)} />}
      </dl>

      <h2>Patient and insurance details</h2>
      <dl className="ipd-insurance-receipt__fields ipd-insurance-receipt__fields--patient">
        <ReceiptField label="Patient Name" value={patient?.name ?? claim.patient_name} />
        <ReceiptField label="ID" value={patient?.uhid ?? claim.uhid ?? claim.patient_uid} />
        <ReceiptField label="Age / Sex" value={claim.age_gender} />
        <ReceiptField label="Consultant" value={claim.doctor_name ?? admission?.doctor} />
        <ReceiptField label="Insurance Company" value={claim.insurer ?? claim.insurance_company} />
        <ReceiptField label="Policy No." value={claim.policy_no ?? claim.policyNo} />
      </dl>

      {payment && <>
      <h2>Payment particulars</h2>
      <table>
        <thead><tr><th>Description</th><th>Mode</th>{payment.reference && <th>Bank Reference</th>}<th>Amount</th></tr></thead>
        <tbody>
          <tr>
            <td>Insurance payment{admissionNo ? ` for ${admissionNo}` : ''}<small>{paidAt}</small></td>
            <td>{payment.mode || '—'}</td>
            {payment.reference && <td>{payment.reference}</td>}
            <td>{money(payment.amount)}</td>
          </tr>
        </tbody>
        <tfoot><tr><th colSpan={payment.reference ? 3 : 2}>Amount received on this receipt</th><td>{money(payment.amount)}</td></tr></tfoot>
      </table>
      <p className="ipd-insurance-receipt__words">
        <span>Amount in words</span> <strong>{receiptAmountInWords(payment.amount, getCurrencySymbol())}</strong>
      </p>
      </>}
      <h2>Claim summary</h2>
      <dl className="ipd-insurance-receipt__fields">
        {payment && <ReceiptField label="Current Bill Total (incl. GST)" value={money(currentBillTotal)} />}
        <ReceiptField label="Approved Claim Amount" value={money(claim.approved_amount ?? claim.approvedAmount)} />
        <ReceiptField label="Total Insurance Received" value={money(claim.insurance_paid ?? claim.insurancePaid)} />
        <ReceiptField label="Insurance Outstanding" value={money(claim.insurance_outstanding ?? claim.insuranceOutstanding)} />
      </dl>
      <footer><span>Authorized Signature</span></footer>
    </article>
  );
}
