const demoPatient = { name: 'Ananya Rao', uhid: 'DEMO-P-104', doctor: 'Dr. Meera Shah', department: 'General Medicine' };

export async function loadPatientBillingHistory({ patientId, admissionId }) {
  if (!patientId || !/^[1-9]\d*$/.test(admissionId ?? '')) {
    throw new Error('A valid patient and admission are required.');
  }

  // Illustrative records for the requested navigation context, never live patient data.
  const stays = [
    { id: admissionId, number: 'DEMO-IPD-104', admitted: '2026-12-08', discharged: '2026-12-11', bed: 'General / G-104', status: 'Discharged' },
    { id: 'demo-prior-stay', number: 'DEMO-IPD-092', admitted: '2026-11-15', discharged: '2026-11-16', bed: 'General / G-102', status: 'Discharged' },
  ];
  const [stay, prior] = stays;
  return {
    patient: { ...demoPatient, id: patientId },
    stays,
    bills: [
      { id: 'b1', admissionId: stay.id, number: 'DEMO-BILL-1041', date: '2026-12-10', insurance: 4000, items: [
        { id: 'i1', description: 'General ward bed', category: 'Room charges', qty: 2, rate: 3000 },
        { id: 'i2', description: 'Attending doctor rounds', category: 'Consultation', qty: 2, rate: 1000 },
      ] },
      { id: 'b2', admissionId: stay.id, number: 'DEMO-BILL-1042', date: '2026-12-11', insurance: 1000, items: [
        { id: 'i3', description: 'Complete blood count', category: 'Laboratory', qty: 1, rate: 800 },
        { id: 'i4', description: 'Dispensed medicines', category: 'Pharmacy', qty: 2, rate: 600 },
        { id: 'i5', description: 'Dressing change', category: 'Treatment', qty: 1, rate: 500 },
      ] },
      { id: 'b3', admissionId: prior.id, number: 'DEMO-BILL-0921', date: prior.discharged, insurance: 0, items: [
        { id: 'i6', description: 'General ward bed', category: 'Room charges', qty: 1, rate: 3000 },
      ] },
    ],
    payments: [
      { id: 'p1', admissionId: stay.id, billId: 'b1', date: '2026-12-10', receipt: 'DEMO-RCPT-01', method: 'UPI', reference: 'DEMO-UTR-01', amount: 4000, status: 'Received' },
      { id: 'p2', admissionId: stay.id, billId: 'b2', date: '2026-12-11', receipt: 'DEMO-RCPT-02', method: 'Cash', reference: null, amount: 500, status: 'Received' },
      { id: 'p3', admissionId: prior.id, billId: 'b3', date: prior.discharged, receipt: 'DEMO-RCPT-03', method: 'Cash', reference: null, amount: 3000, status: 'Received' },
    ],
    dailyCharges: [
      { id: 'd1', admissionId: stay.id, billId: 'b1', date: '2026-12-08', description: 'General ward bed', category: 'Room charges', amount: 3000 },
      { id: 'd2', admissionId: stay.id, billId: 'b1', date: '2026-12-09', description: 'General ward bed', category: 'Room charges', amount: 3000 },
      { id: 'd3', admissionId: stay.id, billId: 'b1', date: '2026-12-10', description: 'Attending doctor rounds', category: 'Consultation', amount: 2000 },
      { id: 'd4', admissionId: stay.id, billId: 'b2', date: '2026-12-11', description: 'Complete blood count', category: 'Laboratory', amount: 800 },
      { id: 'd5', admissionId: stay.id, billId: 'b2', date: '2026-12-11', description: 'Dispensed medicines', category: 'Pharmacy', amount: 1200 },
      { id: 'd6', admissionId: stay.id, billId: 'b2', date: '2026-12-11', description: 'Dressing change', category: 'Treatment', amount: 500 },
    ],
    insurance: [
      { id: 'c1', admissionId: stay.id, date: '2026-12-11', number: 'DEMO-CLAIM-104', provider: 'Example Health Insurance', policy: 'DEMO-POL-712', claimed: 6000, approved: 5000, received: 4500, status: 'Approved' },
    ],
  };
}
