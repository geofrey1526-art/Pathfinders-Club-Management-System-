import React, { useMemo, useState } from 'react';
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { Plus, Trash2, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  ClubMember,
  PaymentCategory,
  PaymentCurrency,
  PaymentMethod,
  PaymentRecord,
  PaymentStatus,
} from '../lib/types';
import {
  FIELD_LIMITS,
  formatCurrency,
  makeSafeId,
  PAYMENT_CATEGORIES,
  PAYMENT_CURRENCIES,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  todayIsoDate,
} from '../lib/types';

interface PaymentsViewProps {
  isAdmin: boolean;
  currentUid: string;
  members: ClubMember[];
  payments: PaymentRecord[];
}

export const PaymentsView: React.FC<PaymentsViewProps> = ({
  isAdmin,
  currentUid,
  members,
  payments,
}) => {
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [memberFilter, setMemberFilter] = useState<string>('All');
  const [modalOpen, setModalOpen] = useState(false);

  const [memberId, setMemberId] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<PaymentCurrency>('TZS');
  const [category, setCategory] = useState<PaymentCategory>('Annual Dues');
  const [method, setMethod] = useState<PaymentMethod>('Mobile Money');
  const [status, setStatus] = useState<PaymentStatus>('Paid');
  const [receiptNumber, setReceiptNumber] = useState('');
  const [paymentDate, setPaymentDate] = useState(todayIsoDate());
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    return payments
      .filter((p) => (statusFilter === 'All' ? true : p.status === statusFilter))
      .filter((p) => (memberFilter === 'All' ? true : p.memberId === memberFilter))
      .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate));
  }, [payments, statusFilter, memberFilter]);

  const totals = useMemo(() => {
    let paid = 0;
    let pending = 0;
    const baseCurrency = filtered[0]?.currency || payments[0]?.currency || 'TZS';
    filtered.forEach((p) => {
      if (p.currency !== baseCurrency) return;
      if (p.status === 'Paid') paid += p.amount;
      else pending += p.amount;
    });
    return { paid, pending, baseCurrency };
  }, [filtered, payments]);

  const openModal = () => {
    setMemberId(members[0]?.id || '');
    setAmount('');
    setReceiptNumber(`PF-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`);
    setPaymentDate(todayIsoDate());
    setNotes('');
    setModalOpen(true);
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    const member = members.find((m) => m.id === memberId);
    const numAmount = Number(amount);
    if (!member || !Number.isFinite(numAmount) || numAmount <= 0) return;

    setSaving(true);
    try {
      const newId = makeSafeId('pay');
      await setDoc(doc(db, 'payments', newId), {
        memberId: member.id,
        memberName: member.fullName,
        linkedEmails: member.linkedEmails.slice(0, FIELD_LIMITS.linkedEmailsMax),
        amount: Math.round(numAmount * 100) / 100,
        currency,
        category,
        method,
        status,
        receiptNumber: receiptNumber.trim().slice(0, FIELD_LIMITS.receiptMax) || `PF-${Date.now()}`,
        paymentDate: paymentDate || todayIsoDate(),
        notes: notes.trim().slice(0, FIELD_LIMITS.notesMax),
        recordedByUid: currentUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setModalOpen(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'payments');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (payment: PaymentRecord, nextStatus: PaymentStatus) => {
    if (!isAdmin) return;
    try {
      await updateDoc(doc(db, 'payments', payment.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `payments/${payment.id}`);
    }
  };

  const handleDelete = async (payment: PaymentRecord) => {
    if (!isAdmin) return;
    if (!window.confirm(`Delete receipt ${payment.receiptNumber}?`)) return;
    try {
      await deleteDoc(doc(db, 'payments', payment.id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `payments/${payment.id}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            {isAdmin ? 'Club Payments Ledger' : 'My Payment History'}
          </h2>
          <p className="text-sm text-slate-600">
            {isAdmin
              ? 'Record dues, camporee fees, uniform payments, and receipts visible to each linked family.'
              : 'All recorded dues, uniform, and camporee payments linked to your account.'}
          </p>
        </div>
        {isAdmin && (
          <button
            onClick={openModal}
            disabled={members.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#14532d] text-white text-xs font-medium hover:bg-[#166534] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Record Payment
          </button>
        )}
      </div>

      {/* Summary Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Confirmed Paid ({totals.baseCurrency})</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-[#14532d] mt-1">
            {formatCurrency(totals.paid, totals.baseCurrency)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Pending / Partial ({totals.baseCurrency})</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-[#b45309] mt-1">
            {formatCurrency(totals.pending, totals.baseCurrency)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Total Receipts</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 mt-1">
            {filtered.length}
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          {['All', ...PAYMENT_STATUSES].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                statusFilter === st ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        {isAdmin && members.length > 0 && (
          <select
            value={memberFilter}
            onChange={(e) => setMemberFilter(e.target.value)}
            className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
          >
            <option value="All">All members</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.fullName}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Ledger Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-1">
            <p className="font-display text-base font-semibold text-slate-900">
              No payment records found
            </p>
            <p className="text-xs text-slate-500">
              {isAdmin
                ? 'Click "Record Payment" to log a member payment and issue a receipt number.'
                : 'Payments recorded by the club treasurer will appear here.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500 font-medium">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Receipt</th>
                  <th className="py-3 px-4">Member</th>
                  <th className="py-3 px-4">Category · Method</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4 text-right">Status</th>
                  {isAdmin && <th className="py-3 px-4 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                      {p.paymentDate}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-800 whitespace-nowrap">
                      {p.receiptNumber}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                      {p.memberName}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {p.category} · {p.method}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-right font-semibold text-slate-900 whitespace-nowrap">
                      {formatCurrency(p.amount, p.currency)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {isAdmin ? (
                        <select
                          value={p.status}
                          onChange={(e) => handleStatusChange(p, e.target.value as PaymentStatus)}
                          className="text-xs px-2 py-1 border border-slate-200 rounded bg-white"
                        >
                          {PAYMENT_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span
                          className={`text-xs font-medium ${
                            p.status === 'Paid'
                              ? 'text-[#14532d]'
                              : p.status === 'Partial'
                                ? 'text-[#b45309]'
                                : 'text-red-700'
                          }`}
                        >
                          {p.status}
                        </span>
                      )}
                    </td>
                    {isAdmin && (
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => handleDelete(p)}
                          aria-label={`Delete payment ${p.receiptNumber}`}
                          className="p-1.5 rounded text-slate-400 hover:text-red-700 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Record Payment Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 my-8 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-slate-900">
                Record Club Payment
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleRecordPayment} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Member</label>
                <select
                  required
                  value={memberId}
                  onChange={(e) => setMemberId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.fullName} ({m.classLevel})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Amount</label>
                  <input
                    required
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Currency</label>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value as PaymentCurrency)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {PAYMENT_CURRENCIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as PaymentCategory)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {PAYMENT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Method</label>
                  <select
                    value={method}
                    onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as PaymentStatus)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {PAYMENT_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Date</label>
                  <input
                    required
                    type="date"
                    value={paymentDate}
                    onChange={(e) => setPaymentDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Receipt Number
                </label>
                <input
                  required
                  maxLength={FIELD_LIMITS.receiptMax}
                  value={receiptNumber}
                  onChange={(e) => setReceiptNumber(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Notes</label>
                <textarea
                  rows={2}
                  maxLength={FIELD_LIMITS.notesMax}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-xs font-medium text-white bg-[#14532d] rounded-lg hover:bg-[#166534] disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Recording...' : 'Save Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
