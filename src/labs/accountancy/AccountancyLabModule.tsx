import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { LabModuleProps, SubjectLabMeta } from '../types';

export const ACCOUNTANCY_LAB_META: SubjectLabMeta = {
  id: 'accountancy',
  shortLabel: 'Accountancy',
  fullLabel: 'Accountancy & Financial Markets',
  stream: 'Class 11–12 · Double-Entry & Ratio Analysis',
  practicals: [
    {
      id: 'journal',
      label: 'Journal & Equation',
      classLevel: 'Class 11 Ch. 5–8',
      aim: 'Pass double-entry journal vouchers and verify Assets = Liabilities + Capital live.',
    },
    {
      id: 'ledgers',
      label: 'T-Accounts & Trial Balance',
      classLevel: 'Class 11 Ch. 9–14',
      aim: 'Inspect automatic T-Account ledger postings and verify Total Debits = Total Credits.',
    },
    {
      id: 'ratios',
      label: 'Final Accounts & Ratios',
      classLevel: 'Class 12 Part B',
      aim: 'Examine Trading & P&L, Balance Sheet, Liquidity, Solvency, and Profitability ratios.',
    },
  ],
};

type AccountKind = 'asset' | 'liability' | 'capital' | 'revenue' | 'expense';

interface AccountDef {
  name: string;
  kind: AccountKind;
}

const CHART_OF_ACCOUNTS: AccountDef[] = [
  { name: 'Cash A/c', kind: 'asset' },
  { name: 'Bank A/c', kind: 'asset' },
  { name: 'Debtors (Receivables) A/c', kind: 'asset' },
  { name: 'Furniture & Equipment A/c', kind: 'asset' },
  { name: 'Capital A/c', kind: 'capital' },
  { name: 'Drawings A/c', kind: 'capital' },
  { name: 'Creditors (Payables) A/c', kind: 'liability' },
  { name: 'Bank Loan A/c', kind: 'liability' },
  { name: 'Sales A/c', kind: 'revenue' },
  { name: 'Purchases A/c', kind: 'expense' },
  { name: 'Rent Expense A/c', kind: 'expense' },
  { name: 'Salaries A/c', kind: 'expense' },
];

interface JournalEntry {
  id: string;
  date: string;
  debitAcc: string;
  creditAcc: string;
  amount: number;
  narration: string;
}

const INITIAL_ENTRIES: JournalEntry[] = [
  {
    id: 'j1',
    date: '2026-04-01',
    debitAcc: 'Cash A/c',
    creditAcc: 'Capital A/c',
    amount: 500000,
    narration: 'Commenced business with cash capital',
  },
  {
    id: 'j2',
    date: '2026-04-03',
    debitAcc: 'Bank A/c',
    creditAcc: 'Cash A/c',
    amount: 250000,
    narration: 'Deposited cash into business bank account',
  },
  {
    id: 'j3',
    date: '2026-04-05',
    debitAcc: 'Furniture & Equipment A/c',
    creditAcc: 'Bank A/c',
    amount: 60000,
    narration: 'Purchased office furniture via cheque',
  },
  {
    id: 'j4',
    date: '2026-04-08',
    debitAcc: 'Purchases A/c',
    creditAcc: 'Creditors (Payables) A/c',
    amount: 120000,
    narration: 'Purchased trading goods on credit',
  },
  {
    id: 'j5',
    date: '2026-04-12',
    debitAcc: 'Debtors (Receivables) A/c',
    creditAcc: 'Sales A/c',
    amount: 185000,
    narration: 'Sold merchandise on credit to customers',
  },
  {
    id: 'j6',
    date: '2026-04-15',
    debitAcc: 'Salaries A/c',
    creditAcc: 'Bank A/c',
    amount: 28000,
    narration: 'Paid monthly staff salaries',
  },
];

const PRESET_VOUCHERS = [
  { label: 'Cash Sales ₹45,000', dr: 'Cash A/c', cr: 'Sales A/c', amt: 45000, note: 'Cash sales of goods' },
  { label: 'Pay Creditor ₹40,000', dr: 'Creditors (Payables) A/c', cr: 'Bank A/c', amt: 40000, note: 'Settled supplier invoice' },
  { label: 'Pay Rent ₹18,000', dr: 'Rent Expense A/c', cr: 'Cash A/c', amt: 18000, note: 'Paid office rent' },
  { label: 'Bank Loan ₹1,00,000', dr: 'Bank A/c', cr: 'Bank Loan A/c', amt: 100000, note: 'Long-term working capital loan' },
];

function formatInr(n: number): string {
  return `₹${Math.round(n).toLocaleString('en-IN')}`;
}

export const AccountancyLabModule: React.FC<LabModuleProps> = ({
  activePracticalId,
  resetCounter,
  onUpdateInspector,
}) => {
  const [entries, setEntries] = useState<JournalEntry[]>(INITIAL_ENTRIES);
  const [selectedLedger, setSelectedLedger] = useState<string>('Cash A/c');
  const [date, setDate] = useState('2026-04-18');
  const [debitAcc, setDebitAcc] = useState('Cash A/c');
  const [creditAcc, setCreditAcc] = useState('Sales A/c');
  const [amountInput, setAmountInput] = useState('35000');
  const [narration, setNarration] = useState('Cash sales voucher');

  useEffect(() => {
    setEntries(INITIAL_ENTRIES);
    setSelectedLedger('Cash A/c');
    setDebitAcc('Cash A/c');
    setCreditAcc('Sales A/c');
    setAmountInput('35000');
  }, [resetCounter]);

  const books = useMemo(() => {
    const ledgerMap = new Map<
      string,
      {
        kind: AccountKind;
        debits: Array<{ date: string; particular: string; amount: number }>;
        credits: Array<{ date: string; particular: string; amount: number }>;
        drTotal: number;
        crTotal: number;
        netDr: number;
        netCr: number;
      }
    >();

    CHART_OF_ACCOUNTS.forEach((a) => {
      ledgerMap.set(a.name, {
        kind: a.kind,
        debits: [],
        credits: [],
        drTotal: 0,
        crTotal: 0,
        netDr: 0,
        netCr: 0,
      });
    });

    entries.forEach((j) => {
      const drL = ledgerMap.get(j.debitAcc);
      const crL = ledgerMap.get(j.creditAcc);
      if (drL) {
        drL.debits.push({ date: j.date, particular: `To ${j.creditAcc}`, amount: j.amount });
        drL.drTotal += j.amount;
      }
      if (crL) {
        crL.credits.push({ date: j.date, particular: `By ${j.debitAcc}`, amount: j.amount });
        crL.crTotal += j.amount;
      }
    });

    let trialDr = 0;
    let trialCr = 0;
    ledgerMap.forEach((l) => {
      if (l.drTotal >= l.crTotal) {
        l.netDr = l.drTotal - l.crTotal;
        l.netCr = 0;
        trialDr += l.netDr;
      } else {
        l.netCr = l.crTotal - l.drTotal;
        l.netDr = 0;
        trialCr += l.netCr;
      }
    });

    const getBal = (name: string) => {
      const l = ledgerMap.get(name);
      return l ? l.drTotal - l.crTotal : 0;
    };

    const cash = getBal('Cash A/c');
    const bank = getBal('Bank A/c');
    const debtors = getBal('Debtors (Receivables) A/c');
    const furniture = getBal('Furniture & Equipment A/c');
    const currentAssets = Math.max(0, cash) + Math.max(0, bank) + Math.max(0, debtors);
    const totalAssets = currentAssets + Math.max(0, furniture);

    const creditors = -getBal('Creditors (Payables) A/c');
    const loan = -getBal('Bank Loan A/c');
    const currentLiabilities = Math.max(0, creditors);
    const totalLiabilities = currentLiabilities + Math.max(0, loan);

    const capitalIntroduced = -getBal('Capital A/c');
    const drawings = getBal('Drawings A/c');
    const sales = -getBal('Sales A/c');
    const purchases = getBal('Purchases A/c');
    const rent = getBal('Rent Expense A/c');
    const salaries = getBal('Salaries A/c');

    const grossProfit = sales - purchases;
    const netProfit = grossProfit - rent - salaries;
    const closingCapital = capitalIntroduced + netProfit - drawings;

    const currentRatio = currentLiabilities > 0 ? currentAssets / currentLiabilities : currentAssets > 0 ? 9.99 : 0;
    const debtEquityRatio = closingCapital > 0 ? Math.max(0, loan) / closingCapital : 0;
    const gpRatio = sales > 0 ? (grossProfit / sales) * 100 : 0;
    const npRatio = sales > 0 ? (netProfit / sales) * 100 : 0;

    return {
      ledgerMap,
      trialDr,
      trialCr,
      totalAssets,
      currentAssets,
      totalLiabilities,
      currentLiabilities,
      closingCapital,
      sales,
      purchases,
      grossProfit,
      netProfit,
      loan: Math.max(0, loan),
      currentRatio,
      debtEquityRatio,
      gpRatio,
      npRatio,
      equationBalanced: Math.abs(totalAssets - (totalLiabilities + closingCapital)) < 1,
    };
  }, [entries]);

  useEffect(() => {
    if (activePracticalId === 'journal') {
      onUpdateInspector({
        observations: {
          title: 'Live Accounting Equation Summary',
          columns: ['Component', 'Amount (₹)'],
          rows: [
            ['Total Assets', formatInr(books.totalAssets)],
            ['Total Liabilities', formatInr(books.totalLiabilities)],
            ['Closing Capital (incl. Net P&L)', formatInr(books.closingCapital)],
            ['Liabilities + Capital', formatInr(books.totalLiabilities + books.closingCapital)],
            ['Equation Status', books.equationBalanced ? 'BALANCED' : 'CHECK ENTRIES'],
          ],
        },
        summaryNote: `Passed ${entries.length} double-entry journal vouchers. Assets = ${formatInr(books.totalAssets)}.`,
        formulas: [
          {
            title: 'Fundamental Accounting Equation',
            formula: 'Assets = Liabilities + Capital + (Revenue − Expenses)',
            explanation: 'Every debit has a matching credit, keeping the accounting equation continuously balanced.',
          },
          {
            title: 'Golden Rules of Accounting',
            formula: 'Real: Dr In / Cr Out · Personal: Dr Receiver / Cr Giver · Nominal: Dr Exp / Cr Inc',
            explanation: 'Modern approach: Increase in Asset/Expense = Debit; Increase in Liability/Capital/Revenue = Credit.',
          },
        ],
      });
    } else if (activePracticalId === 'ledgers') {
      const trialRows = Array.from(books.ledgerMap.entries())
        .filter(([, l]) => l.netDr > 0 || l.netCr > 0)
        .map(([name, l]) => [name, l.netDr > 0 ? formatInr(l.netDr) : '—', l.netCr > 0 ? formatInr(l.netCr) : '—']);
      trialRows.push(['TOTAL', formatInr(books.trialDr), formatInr(books.trialCr)]);
      onUpdateInspector({
        observations: {
          title: 'Auto-Compiled Trial Balance',
          columns: ['Account', 'Debit (₹)', 'Credit (₹)'],
          rows: trialRows,
        },
        formulas: [
          {
            title: 'Trial Balance Arithmetic Check',
            formula: 'Σ Debit Balances = Σ Credit Balances',
            explanation: 'Confirms dual-aspect posting accuracy before preparing Trading, P&L, and Balance Sheet.',
          },
        ],
      });
    } else {
      onUpdateInspector({
        observations: {
          title: 'Key Financial Ratios (CBSE Class 12)',
          columns: ['Ratio', 'Value', 'Benchmark'],
          rows: [
            ['Current Ratio', `${books.currentRatio.toFixed(2)} : 1`, '2 : 1 Ideal'],
            ['Debt-Equity Ratio', `${books.debtEquityRatio.toFixed(2)} : 1`, '≤ 2 : 1 Safe'],
            ['Gross Profit Ratio', `${books.gpRatio.toFixed(1)}%`, 'Higher is better'],
            ['Net Profit Ratio', `${books.npRatio.toFixed(1)}%`, 'Higher is better'],
          ],
        },
        formulas: [
          {
            title: 'Current Ratio (Liquidity)',
            formula: 'Current Ratio = Current Assets / Current Liabilities',
            explanation: 'Measures short-term solvency to pay obligations falling due within 12 months.',
          },
          {
            title: 'Debt-to-Equity Ratio (Solvency)',
            formula: 'Debt-Equity = Long-Term Debt / Shareholders′ Equity',
            explanation: 'Evaluates long-term financial leverage and lender safety cushion.',
          },
        ],
      });
    }
  }, [activePracticalId, books, entries.length, onUpdateInspector]);

  const handleAddEntry = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(amountInput);
    if (!Number.isFinite(amt) || amt <= 0 || debitAcc === creditAcc) return;
    setEntries((prev) => [
      ...prev,
      {
        id: `j-${Date.now()}`,
        date,
        debitAcc,
        creditAcc,
        amount: amt,
        narration: narration.trim() || 'Business transaction',
      },
    ]);
  };

  const activeLedger = books.ledgerMap.get(selectedLedger);

  return (
    <div className="flex flex-col gap-4">
      {/* Live Equation Header Strip */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-2.5">
          <div className="text-[11px] font-medium text-[#475569]">Assets</div>
          <div className="font-mono text-sm font-bold text-[#0F172A] tabular-nums">
            {formatInr(books.totalAssets)}
          </div>
        </div>
        <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-2.5">
          <div className="text-[11px] font-medium text-[#475569]">Liabilities</div>
          <div className="font-mono text-sm font-bold text-[#0F172A] tabular-nums">
            {formatInr(books.totalLiabilities)}
          </div>
        </div>
        <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-2.5">
          <div className="text-[11px] font-medium text-[#475569]">Closing Capital</div>
          <div className="font-mono text-sm font-bold text-[#0F172A] tabular-nums">
            {formatInr(books.closingCapital)}
          </div>
        </div>
        <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-2.5">
          <div className="text-[11px] font-medium text-[#475569]">Equation Check</div>
          <div className="text-sm font-bold text-[#059669]">
            {books.equationBalanced ? '● BALANCED' : '▲ CHECK'}
          </div>
        </div>
      </div>

      {activePracticalId === 'journal' && (
        <>
          {/* Quick CBSE Transaction Presets */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold text-[#475569]">Quick Post:</span>
            {PRESET_VOUCHERS.map((pv) => (
              <button
                key={pv.label}
                type="button"
                onClick={() =>
                  setEntries((prev) => [
                    ...prev,
                    {
                      id: `j-${Date.now()}`,
                      date,
                      debitAcc: pv.dr,
                      creditAcc: pv.cr,
                      amount: pv.amt,
                      narration: pv.note,
                    },
                  ])
                }
                className="rounded border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1 text-xs font-medium text-[#334155] hover:border-[#0284C7] hover:text-[#0284C7]"
              >
                + {pv.label}
              </button>
            ))}
          </div>

          {/* Journal Entry Form */}
          <form
            onSubmit={handleAddEntry}
            className="grid grid-cols-1 gap-2.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 sm:grid-cols-6"
          >
            <label className="flex flex-col gap-1 text-[11px] font-semibold text-[#475569]">
              <span>Date</span>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="rounded border border-[#CBD5E1] bg-white px-2 py-1.5 text-xs text-[#0F172A]"
              />
            </label>
            <label className="flex flex-col gap-1 text-[11px] font-semibold text-[#475569] sm:col-span-2">
              <span>Debit (Dr.) Account</span>
              <select
                value={debitAcc}
                onChange={(e) => setDebitAcc(e.target.value)}
                className="rounded border border-[#CBD5E1] bg-white px-2 py-1.5 text-xs text-[#0F172A]"
              >
                {CHART_OF_ACCOUNTS.map((a) => (
                  <option key={a.name} value={a.name}>
                    {a.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-[11px] font-semibold text-[#475569] sm:col-span-2">
              <span>Credit (Cr.) Account</span>
              <select
                value={creditAcc}
                onChange={(e) => setCreditAcc(e.target.value)}
                className="rounded border border-[#CBD5E1] bg-white px-2 py-1.5 text-xs text-[#0F172A]"
              >
                {CHART_OF_ACCOUNTS.map((a) => (
                  <option key={a.name} value={a.name}>
                    {a.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-[11px] font-semibold text-[#475569]">
              <span>Amount (₹)</span>
              <input
                type="number"
                min={1}
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                className="rounded border border-[#CBD5E1] bg-white px-2 py-1.5 font-mono text-xs text-[#0F172A]"
              />
            </label>
            <div className="flex items-end gap-2 sm:col-span-6">
              <input
                type="text"
                value={narration}
                onChange={(e) => setNarration(e.target.value)}
                placeholder="Being transaction narration..."
                className="flex-1 rounded border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs text-[#0F172A]"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-md bg-[#0284C7] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0369A1]"
              >
                <Plus className="h-3.5 w-3.5" />
                Pass Entry
              </button>
            </div>
          </form>

          {/* Journal Register Table */}
          <div className="max-h-[280px] overflow-auto rounded-lg border border-[#E2E8F0]">
            <table className="w-full border-collapse text-left text-xs tabular-nums">
              <thead className="bg-[#F8FAFC] text-[11px] font-semibold text-[#475569]">
                <tr>
                  <th className="border-b border-[#E2E8F0] px-3 py-2">Date</th>
                  <th className="border-b border-[#E2E8F0] px-3 py-2">Particulars (Dr / Cr)</th>
                  <th className="border-b border-[#E2E8F0] px-3 py-2 text-right">Amount</th>
                  <th className="border-b border-[#E2E8F0] px-2 py-2 text-center">Action</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((j) => (
                  <tr key={j.id} className="border-b border-[#F1F5F9] last:border-b-0">
                    <td className="px-3 py-2 align-top font-mono text-[11px] text-[#475569]">{j.date}</td>
                    <td className="px-3 py-2">
                      <div className="font-semibold text-[#0F172A]">{j.debitAcc} ...Dr.</div>
                      <div className="pl-4 text-[#334155]">To {j.creditAcc}</div>
                      <div className="text-[11px] italic text-[#64748B]">({j.narration})</div>
                    </td>
                    <td className="px-3 py-2 text-right align-top font-mono font-semibold text-[#0F172A]">
                      {formatInr(j.amount)}
                    </td>
                    <td className="px-2 py-2 text-center align-top">
                      <button
                        type="button"
                        onClick={() => setEntries((prev) => prev.filter((x) => x.id !== j.id))}
                        aria-label="Remove journal entry"
                        className="rounded p-1 text-[#64748B] hover:bg-[#FEE2E2] hover:text-[#DC2626]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {activePracticalId === 'ledgers' && (
        <>
          <div className="flex flex-wrap gap-1.5">
            {CHART_OF_ACCOUNTS.map((a) => (
              <button
                key={a.name}
                type="button"
                onClick={() => setSelectedLedger(a.name)}
                className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                  selectedLedger === a.name
                    ? 'border-[#0284C7] bg-[#0284C7] text-white'
                    : 'border-[#CBD5E1] bg-[#F8FAFC] text-[#334155]'
                }`}
              >
                {a.name.replace(' A/c', '')}
              </button>
            ))}
          </div>

          {activeLedger && (
            <div className="rounded-lg border border-[#CBD5E1] bg-white p-3">
              <div className="mb-2 flex items-center justify-between border-b border-[#E2E8F0] pb-2">
                <span className="text-xs font-bold text-[#0F172A]">T-Account · {selectedLedger}</span>
                <span className="font-mono text-xs font-semibold text-[#0284C7]">
                  {activeLedger.netDr > 0
                    ? `Dr. Bal: ${formatInr(activeLedger.netDr)}`
                    : activeLedger.netCr > 0
                    ? `Cr. Bal: ${formatInr(activeLedger.netCr)}`
                    : 'Nil Balance'}
                </span>
              </div>
              <div className="grid grid-cols-1 divide-y divide-[#E2E8F0] md:grid-cols-2 md:divide-x md:divide-y-0">
                <div className="pr-0 md:pr-3">
                  <div className="mb-1 text-[11px] font-bold text-[#0F172A]">Dr. (Left)</div>
                  {activeLedger.debits.length === 0 ? (
                    <div className="py-3 text-xs text-[#64748B]">No debit postings</div>
                  ) : (
                    activeLedger.debits.map((d, idx) => (
                      <div key={idx} className="flex justify-between py-1 text-xs tabular-nums">
                        <span className="text-[#334155]">{d.particular}</span>
                        <span className="font-mono font-semibold">{formatInr(d.amount)}</span>
                      </div>
                    ))
                  )}
                </div>
                <div className="pt-2 md:pl-3 md:pt-0">
                  <div className="mb-1 text-[11px] font-bold text-[#0F172A]">Cr. (Right)</div>
                  {activeLedger.credits.length === 0 ? (
                    <div className="py-3 text-xs text-[#64748B]">No credit postings</div>
                  ) : (
                    activeLedger.credits.map((c, idx) => (
                      <div key={idx} className="flex justify-between py-1 text-xs tabular-nums">
                        <span className="text-[#334155]">{c.particular}</span>
                        <span className="font-mono font-semibold">{formatInr(c.amount)}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {activePracticalId === 'ratios' && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
            <div className="mb-2 border-b border-[#E2E8F0] pb-1.5 text-xs font-bold text-[#0F172A]">
              Trading & Profit & Loss Summary
            </div>
            <div className="flex flex-col gap-1.5 text-xs tabular-nums">
              <div className="flex justify-between">
                <span>Sales Revenue</span>
                <span className="font-mono font-semibold">{formatInr(books.sales)}</span>
              </div>
              <div className="flex justify-between">
                <span>Less: Purchases (COGS)</span>
                <span className="font-mono text-[#DC2626]">({formatInr(books.purchases)})</span>
              </div>
              <div className="flex justify-between border-t border-[#E2E8F0] pt-1 font-semibold">
                <span>Gross Profit</span>
                <span className="font-mono text-[#0284C7]">{formatInr(books.grossProfit)}</span>
              </div>
              <div className="flex justify-between">
                <span>Less: Indirect Expenses</span>
                <span className="font-mono text-[#DC2626]">
                  ({formatInr(books.grossProfit - books.netProfit)})
                </span>
              </div>
              <div className="flex justify-between border-t border-[#E2E8F0] pt-1 font-bold text-[#0F172A]">
                <span>Net Profit transferred to Capital</span>
                <span className="font-mono text-[#059669]">{formatInr(books.netProfit)}</span>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
            <div className="mb-2 border-b border-[#E2E8F0] pb-1.5 text-xs font-bold text-[#0F172A]">
              Balance Sheet Snapshot
            </div>
            <div className="flex flex-col gap-1.5 text-xs tabular-nums">
              <div className="flex justify-between">
                <span>Current Assets (Cash+Bank+Debtors)</span>
                <span className="font-mono font-semibold">{formatInr(books.currentAssets)}</span>
              </div>
              <div className="flex justify-between">
                <span>Non-Current Assets (Furniture)</span>
                <span className="font-mono font-semibold">
                  {formatInr(books.totalAssets - books.currentAssets)}
                </span>
              </div>
              <div className="flex justify-between border-t border-[#E2E8F0] pt-1 font-bold">
                <span>Total Assets</span>
                <span className="font-mono text-[#0284C7]">{formatInr(books.totalAssets)}</span>
              </div>
              <div className="flex justify-between pt-1">
                <span>Closing Capital</span>
                <span className="font-mono font-semibold">{formatInr(books.closingCapital)}</span>
              </div>
              <div className="flex justify-between">
                <span>Total Liabilities</span>
                <span className="font-mono font-semibold">{formatInr(books.totalLiabilities)}</span>
              </div>
              <div className="flex justify-between border-t border-[#E2E8F0] pt-1 font-bold">
                <span>Total Equities & Liabilities</span>
                <span className="font-mono text-[#059669]">
                  {formatInr(books.closingCapital + books.totalLiabilities)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
