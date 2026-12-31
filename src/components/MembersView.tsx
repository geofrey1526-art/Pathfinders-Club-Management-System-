import React, { useMemo, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { Edit2, Plus, Search, Trash2, UserPlus, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  ClubMember,
  PathfinderClass,
  PaymentRecord,
} from '../lib/types';
import {
  FIELD_LIMITS,
  formatCurrency,
  makeSafeId,
  PATHFINDER_CLASSES,
  todayIsoDate,
} from '../lib/types';

interface MembersViewProps {
  isAdmin: boolean;
  currentUid: string;
  members: ClubMember[];
  payments: PaymentRecord[];
  selectedMemberId: string | null;
  onSelectMember: (memberId: string) => void;
  onOpenProgress: (memberId: string) => void;
}

interface MemberFormState {
  fullName: string;
  classLevel: PathfinderClass;
  unitName: string;
  dateOfBirth: string;
  guardianName: string;
  guardianPhone: string;
  guardianEmail: string;
  pathfinderEmail: string;
  joinedDate: string;
  emergencyNotes: string;
  active: boolean;
}

const emptyForm: MemberFormState = {
  fullName: '',
  classLevel: 'Friend',
  unitName: '',
  dateOfBirth: '',
  guardianName: '',
  guardianPhone: '',
  guardianEmail: '',
  pathfinderEmail: '',
  joinedDate: todayIsoDate(),
  emergencyNotes: '',
  active: true,
};

export const MembersView: React.FC<MembersViewProps> = ({
  isAdmin,
  currentUid,
  members,
  payments,
  selectedMemberId,
  onSelectMember,
  onOpenProgress,
}) => {
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState<string>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ClubMember | null>(null);
  const [form, setForm] = useState<MemberFormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return members.filter((m) => {
      const matchesClass = classFilter === 'All' || m.classLevel === classFilter;
      const q = search.trim().toLowerCase();
      const matchesQuery =
        !q ||
        m.fullName.toLowerCase().includes(q) ||
        m.unitName.toLowerCase().includes(q) ||
        m.guardianName.toLowerCase().includes(q) ||
        m.linkedEmails.some((e) => e.toLowerCase().includes(q));
      return matchesClass && matchesQuery;
    });
  }, [members, classFilter, search]);

  const activeMember = useMemo(() => {
    if (selectedMemberId) {
      return members.find((m) => m.id === selectedMemberId) || filtered[0] || null;
    }
    return filtered[0] || null;
  }, [selectedMemberId, members, filtered]);

  const activeMemberPayments = useMemo(() => {
    if (!activeMember) return [];
    return payments.filter((p) => p.memberId === activeMember.id);
  }, [activeMember, payments]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...emptyForm, joinedDate: todayIsoDate() });
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (member: ClubMember) => {
    setEditing(member);
    setForm({
      fullName: member.fullName,
      classLevel: member.classLevel,
      unitName: member.unitName,
      dateOfBirth: member.dateOfBirth || '',
      guardianName: member.guardianName,
      guardianPhone: member.guardianPhone || '',
      guardianEmail: member.guardianEmail || '',
      pathfinderEmail: member.pathfinderEmail || '',
      joinedDate: member.joinedDate,
      emergencyNotes: member.emergencyNotes || '',
      active: member.active,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const fullName = form.fullName.trim().slice(0, FIELD_LIMITS.memberNameMax);
    const unitName = form.unitName.trim().slice(0, FIELD_LIMITS.unitNameMax);
    const guardianName = form.guardianName.trim().slice(0, FIELD_LIMITS.memberNameMax);
    const gEmail = form.guardianEmail.trim().toLowerCase().slice(0, FIELD_LIMITS.emailMax);
    const pEmail = form.pathfinderEmail.trim().toLowerCase().slice(0, FIELD_LIMITS.emailMax);

    if (fullName.length < 2 || !unitName || !guardianName) {
      setFormError('Full name, unit name, and guardian name are required.');
      return;
    }

    const linkedEmails = Array.from(
      new Set([gEmail, pEmail].filter((val) => val.includes('@')))
    ).slice(0, FIELD_LIMITS.linkedEmailsMax);

    setSaving(true);
    try {
      if (editing) {
        const ref = doc(db, 'members', editing.id);
        await updateDoc(ref, {
          fullName,
          classLevel: form.classLevel,
          unitName,
          dateOfBirth: form.dateOfBirth.trim().slice(0, 20),
          guardianName,
          guardianPhone: form.guardianPhone.trim().slice(0, FIELD_LIMITS.phoneMax),
          guardianEmail: gEmail,
          pathfinderEmail: pEmail,
          linkedEmails,
          active: form.active,
          joinedDate: form.joinedDate || todayIsoDate(),
          emergencyNotes: form.emergencyNotes.trim().slice(0, FIELD_LIMITS.notesMax),
          updatedAt: serverTimestamp(),
        });
      } else {
        const newId = makeSafeId('mem');
        await setDoc(doc(db, 'members', newId), {
          fullName,
          classLevel: form.classLevel,
          unitName,
          dateOfBirth: form.dateOfBirth.trim().slice(0, 20),
          guardianName,
          guardianPhone: form.guardianPhone.trim().slice(0, FIELD_LIMITS.phoneMax),
          guardianEmail: gEmail,
          pathfinderEmail: pEmail,
          linkedEmails,
          active: form.active,
          joinedDate: form.joinedDate || todayIsoDate(),
          emergencyNotes: form.emergencyNotes.trim().slice(0, FIELD_LIMITS.notesMax),
          createdByUid: currentUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        // Add a starter class requirement so new members have immediate structure
        await addDoc(collection(db, 'members', newId, 'progress'), {
          memberId: newId,
          classLevel: form.classLevel,
          trackName: 'Personal Growth',
          requirementTitle: `Attend first 3 ${form.classLevel} class club meetings`,
          completed: false,
          verifiedByAdmin: false,
          notes: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }).catch(() => {
          // Non-fatal if user closes immediately
        });
        onSelectMember(newId);
      }
      setModalOpen(false);
    } catch (error) {
      handleFirestoreError(error, editing ? OperationType.UPDATE : OperationType.CREATE, 'members');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (member: ClubMember) => {
    if (!isAdmin) return;
    const confirmed = window.confirm(`Remove ${member.fullName} from the club registry?`);
    if (!confirmed) return;
    try {
      await deleteDoc(doc(db, 'members', member.id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `members/${member.id}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            {isAdmin ? 'Club Members Registry' : 'My Pathfinder Account'}
          </h2>
          <p className="text-sm text-slate-600">
            {isAdmin
              ? 'Register Pathfinders and link guardian & youth email accounts for private access.'
              : 'View your linked Pathfinder profile, guardian details, and payment summary.'}
          </p>
        </div>
        {isAdmin && (
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#14532d] text-white text-xs font-medium hover:bg-[#166534] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            Register Member
          </button>
        )}
      </div>

      {/* Filters */}
      {isAdmin && (
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, unit, or email..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:border-[#14532d] focus:ring-0"
            />
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto">
            {['All', ...PATHFINDER_CLASSES].map((cls) => (
              <button
                key={cls}
                onClick={() => setClassFilter(cls)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  classFilter === cls
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cls}
              </button>
            ))}
          </div>
        </div>
      )}

      {members.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <p className="font-display text-base font-semibold text-slate-900">
            {isAdmin ? 'No Pathfinders registered yet' : 'No linked Pathfinder profile found'}
          </p>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            {isAdmin
              ? 'Click "Register Member" to create a Pathfinder profile and link their guardian email.'
              : 'Ask your club leader to add your Google email address to your Pathfinder member record.'}
          </p>
          {isAdmin && (
            <button
              onClick={openCreate}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#14532d] text-white text-xs font-medium hover:bg-[#166534] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Register First Member
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Member Table */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500 font-medium">
                    <th className="py-3 px-4">Pathfinder</th>
                    <th className="py-3 px-4">Class · Unit</th>
                    <th className="py-3 px-4">Guardian</th>
                    <th className="py-3 px-4 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filtered.map((m) => {
                    const selected = activeMember?.id === m.id;
                    return (
                      <tr
                        key={m.id}
                        onClick={() => onSelectMember(m.id)}
                        className={`cursor-pointer transition-colors ${
                          selected ? 'bg-emerald-50/70' : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                          {m.fullName}
                        </td>
                        <td className="py-3 px-4 text-slate-600 whitespace-nowrap text-xs">
                          {m.classLevel} · {m.unitName}
                        </td>
                        <td className="py-3 px-4 text-slate-600 whitespace-nowrap text-xs">
                          {m.guardianName}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap text-xs font-medium">
                          <span className={m.active ? 'text-[#14532d]' : 'text-slate-400'}>
                            {m.active ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Member Detail Account Card */}
          {activeMember && (
            <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-[#14532d] font-medium">
                    {activeMember.classLevel} · {activeMember.unitName}
                  </p>
                  <h3 className="font-display text-xl font-bold text-slate-900 mt-0.5">
                    {activeMember.fullName}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
                    Joined {activeMember.joinedDate}
                  </p>
                </div>
                {isAdmin && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => openEdit(activeMember)}
                      aria-label={`Edit ${activeMember.fullName}`}
                      className="p-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(activeMember)}
                      aria-label={`Delete ${activeMember.fullName}`}
                      className="p-2 rounded-lg text-slate-600 hover:text-red-700 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4 pt-4 border-t border-slate-100 text-xs">
                <div>
                  <p className="text-slate-500">Guardian</p>
                  <p className="font-medium text-slate-900 mt-0.5">{activeMember.guardianName}</p>
                </div>
                <div>
                  <p className="text-slate-500">Phone</p>
                  <p className="font-medium text-slate-900 mt-0.5 font-mono tabular-nums">
                    {activeMember.guardianPhone || 'Not listed'}
                  </p>
                </div>
                <div className="col-span-2">
                  <p className="text-slate-500">Linked Login Accounts</p>
                  <p className="font-medium text-slate-900 mt-0.5 break-all">
                    {activeMember.linkedEmails.length > 0
                      ? activeMember.linkedEmails.join(' · ')
                      : 'No emails linked yet'}
                  </p>
                </div>
                {activeMember.emergencyNotes && (
                  <div className="col-span-2">
                    <p className="text-slate-500">Notes</p>
                    <p className="text-slate-700 mt-0.5 leading-relaxed">
                      {activeMember.emergencyNotes}
                    </p>
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-slate-100 space-y-2">
                <p className="text-xs font-medium text-slate-500">Account Payment Snapshot</p>
                {activeMemberPayments.length === 0 ? (
                  <p className="text-xs text-slate-500">No payments recorded for this member yet.</p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {activeMemberPayments.slice(0, 3).map((p) => (
                      <li
                        key={p.id}
                        className="py-2 flex items-center justify-between text-xs gap-2"
                      >
                        <div className="min-w-0">
                          <span className="font-medium text-slate-800">{p.category}</span>
                          <span className="text-slate-400"> · {p.paymentDate}</span>
                        </div>
                        <div className="font-mono tabular-nums text-right shrink-0">
                          <span className="font-semibold text-slate-900">
                            {formatCurrency(p.amount, p.currency)}
                          </span>
                          <span
                            className={`ml-2 ${
                              p.status === 'Paid'
                                ? 'text-[#14532d]'
                                : p.status === 'Partial'
                                  ? 'text-[#b45309]'
                                  : 'text-red-700'
                            }`}
                          >
                            {p.status}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <button
                onClick={() => onOpenProgress(activeMember.id)}
                className="w-full py-2.5 rounded-lg bg-[#14532d] text-white text-xs font-medium hover:bg-[#166534] transition-colors cursor-pointer"
              >
                Open Devotions, Badges &amp; Class Progress
              </button>
            </section>
          )}
        </div>
      )}

      {/* Register / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 my-8 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-slate-900">
                {editing ? 'Edit Pathfinder Profile' : 'Register New Pathfinder'}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                {formError}
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Full Name
                  </label>
                  <input
                    required
                    maxLength={FIELD_LIMITS.memberNameMax}
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#14532d]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Class Level
                  </label>
                  <select
                    value={form.classLevel}
                    onChange={(e) =>
                      setForm({ ...form, classLevel: e.target.value as PathfinderClass })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {PATHFINDER_CLASSES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Unit Name
                  </label>
                  <input
                    required
                    maxLength={FIELD_LIMITS.unitNameMax}
                    placeholder="e.g. Orion Unit"
                    value={form.unitName}
                    onChange={(e) => setForm({ ...form, unitName: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Guardian Name
                  </label>
                  <input
                    required
                    maxLength={FIELD_LIMITS.memberNameMax}
                    value={form.guardianName}
                    onChange={(e) => setForm({ ...form, guardianName: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Guardian Phone
                  </label>
                  <input
                    maxLength={FIELD_LIMITS.phoneMax}
                    value={form.guardianPhone}
                    onChange={(e) => setForm({ ...form, guardianPhone: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Guardian Login Email
                  </label>
                  <input
                    type="email"
                    maxLength={FIELD_LIMITS.emailMax}
                    placeholder="parent@example.com"
                    value={form.guardianEmail}
                    onChange={(e) => setForm({ ...form, guardianEmail: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Pathfinder Login Email
                  </label>
                  <input
                    type="email"
                    maxLength={FIELD_LIMITS.emailMax}
                    placeholder="youth@example.com"
                    value={form.pathfinderEmail}
                    onChange={(e) => setForm({ ...form, pathfinderEmail: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Joined Date
                  </label>
                  <input
                    type="date"
                    value={form.joinedDate}
                    onChange={(e) => setForm({ ...form, joinedDate: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="flex items-center pt-5">
                  <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.active}
                      onChange={(e) => setForm({ ...form, active: e.target.checked })}
                      className="rounded border-slate-300 text-[#14532d]"
                    />
                    Active member
                  </label>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Emergency / Health Notes
                  </label>
                  <textarea
                    rows={2}
                    maxLength={FIELD_LIMITS.notesMax}
                    value={form.emergencyNotes}
                    onChange={(e) => setForm({ ...form, emergencyNotes: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-xs font-medium text-white bg-[#14532d] rounded-lg hover:bg-[#166534] disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Register Member'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
