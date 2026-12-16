import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBillingHistoryParams,
  formatIpdHistoryCurrency,
  insuranceApprovedDisplayAmount,
  mapBillingHistoryResponse,
  recordDescription,
  recordDisplayAmount,
  recordReference,
} from './patientBillingHistoryMapper.js';

test('maps live billing-history payload without inventing summary totals', () => {
  const mapped = mapBillingHistoryResponse({
    patient: { patient_id: 6, name: 'Satyam', uhid: 'P-1005' },
    selected_admission_id: 6,
    admissions: [{
      admission_id: 6,
      admission_no: 'IPD-1005',
      admitted_at: '2026-11-30T15:14:33+05:30',
      ward_name: 'GENERAL',
      bed_number: 'GENE-103',
      status: 'admitted',
    }],
    summary: {
      total_bill: 2100,
      total_paid: 2100,
      outstanding: 0,
      insurance_covered: 0,
      patient_payable: 2100,
    },
    insurance: [],
    records: [
      {
        id: 'payment:1',
        record_type: 'payment',
        occurred_at: '2026-12-03T12:49:48+05:30',
        bill_id: 1,
        bill_number: 'IPD-BILL-00001',
        receipt_no: 'IPD-RCPT-00001',
        description: 'card',
        category: 'Payment',
        paid_amount: 2100,
        payment_mode: 'card',
        status: 'Received',
        reference: '26577834',
        admission_id: 6,
      },
      {
        id: 'bill:1',
        record_type: 'bill',
        bill_id: 1,
        bill_number: 'IPD-BILL-00001',
        description: 'IPD invoice',
        category: 'Bill',
        total_amount: 2100,
        paid_amount: 2100,
        balance_amount: 0,
        status: 'Paid',
        admission_id: 6,
        counts_toward_summary: true,
      },
    ],
    total: 2,
    page: 1,
    limit: 20,
  });

  assert.equal(mapped.patient.id, 6);
  assert.equal(mapped.selectedAdmission.admissionNo, 'IPD-1005');
  assert.equal(mapped.summary.total_bill, 2100);
  assert.equal(mapped.summary.outstanding, 0);
  assert.equal(recordDisplayAmount(mapped.records[0]), 2100);
  assert.equal(recordReference(mapped.records[0]), 'IPD-RCPT-00001');
  assert.equal(recordDescription(mapped.records[0]), 'Card payment · IPD-BILL-00001');
  assert.equal(recordDisplayAmount(mapped.records[1]), 2100);
});

test('query params stay server-side and respect the 100 row cap', () => {
  assert.deepEqual(
    buildBillingHistoryParams({
      admissionId: '6',
      recordType: 'payment',
      search: '  rcpt-00007  ',
      fromDate: '2026-12-11',
      toDate: '2026-12-11',
      status: 'Received',
      page: 2,
      limit: 250,
    }),
    {
      admission_id: '6',
      record_type: 'payment',
      search: 'rcpt-00007',
      from_date: '2026-12-11',
      to_date: '2026-12-11',
      status: 'Received',
      page: 2,
      limit: 100,
    },
  );
});

test('INR formatting distinguishes negative amounts', () => {
  assert.equal(formatIpdHistoryCurrency(2100), '₹2,100.00');
  assert.equal(formatIpdHistoryCurrency(-50), '-₹50.00');
  assert.equal(formatIpdHistoryCurrency(null), '—');
});

test('history insurance does not invent estimate and treats patient_balance as contribution', () => {
  const mapped = mapBillingHistoryResponse({
    insurance: [{
      claim_id: 9,
      provider: 'Acme',
      policy_no: 'P-1',
      claim_status: 'approved',
      claimed_amount: 10000,
      approved_amount: 0,
      coverage_applied: 0,
      insurance_received: 0,
      patient_contribution: 4500,
      patient_balance: 4500,
      insurance_receivable: 0,
    }],
    records: [],
  });

  assert.equal(mapped.insurance[0].estimateAmount, null);
  assert.equal(mapped.insurance[0].patientContribution, 4500);
  assert.equal(insuranceApprovedDisplayAmount(mapped.insurance[0]), 0);
  assert.equal(formatIpdHistoryCurrency(mapped.insurance[0].estimateAmount), '—');
});

test('keeps an unmatched admission unselected and distinguishes recorded charges', () => {
  const mapped = mapBillingHistoryResponse({
    selected_admission_id: 8,
    admissions: [{ admission_id: 7 }],
    records: [
      { id: 'charge:1', record_type: 'charge', status: 'Billed', total_amount: 0 },
      { id: 'charge:2', record_type: 'charge', status: 'Billed', bill_id: 12 },
      { id: 'charge:3', record_type: 'charge', status: 'Cancelled' },
    ],
  });

  assert.equal(mapped.selectedAdmission, null);
  assert.deepEqual(mapped.records.map((record) => record.status), ['Recorded', 'Billed', 'Cancelled']);
  assert.equal(formatIpdHistoryCurrency(recordDisplayAmount(mapped.records[0])), '₹0.00');
  assert.equal(formatIpdHistoryCurrency(recordDisplayAmount(mapped.records[1])), '—');
});
