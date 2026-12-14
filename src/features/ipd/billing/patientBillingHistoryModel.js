export function buildBillingHistory(data, admissionId) {
  const forStay = (record) => record.admissionId === admissionId;
  const payments = data.payments.filter(forStay);
  const insurance = data.insurance.filter(forStay);
  const charges = data.dailyCharges.filter(forStay);
  const bills = data.bills.filter(forStay).map((bill) => {
    const total = bill.items.reduce((sum, item) => sum + item.qty * item.rate, 0);
    const paid = payments.filter((payment) => payment.billId === bill.id && payment.status === 'Received')
      .reduce((sum, payment) => sum + payment.amount, 0);
    const balance = Math.max(0, total - bill.insurance - paid);
    return { ...bill, total, paid, balance, status: balance === 0 ? 'Paid' : paid > 0 ? 'Partly paid' : 'Outstanding' };
  });
  const summary = bills.reduce((totals, bill) => ({
    total: totals.total + bill.total,
    covered: totals.covered + bill.insurance,
    payable: totals.payable + bill.total - bill.insurance,
    paid: totals.paid + bill.paid,
    balance: totals.balance + bill.balance,
  }), { total: 0, covered: 0, payable: 0, paid: 0, balance: 0 });

  const billNumber = (id) => bills.find((bill) => bill.id === id)?.number;
  const records = [
    ...bills.map((bill) => ({ ...bill, type: 'Bills', description: 'IPD invoice', category: 'Bill', billId: bill.id })),
    ...payments.map((payment) => ({
      ...payment, type: 'Payments', number: payment.receipt, paid: payment.amount,
      description: [payment.method, billNumber(payment.billId)].filter(Boolean).join(' / '), category: 'Payment',
    })),
    ...charges.map((charge) => ({
      ...charge, type: 'Daily Charges', number: billNumber(charge.billId), total: charge.amount,
      status: charge.billId ? 'Billed' : 'Unbilled',
    })),
    ...insurance.map((claim) => ({ ...claim, type: 'Insurance', description: claim.provider, category: 'Cashless claim', total: claim.approved })),
  ].sort((a, b) => b.date.localeCompare(a.date));

  return { bills, payments, insurance, records, summary };
}
