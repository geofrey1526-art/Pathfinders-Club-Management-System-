import React, { useEffect, useMemo, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { Award, BookOpen, CheckCircle2, Circle, Plus, Trash2 } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  BadgeCategory,
  BadgeRecord,
  BadgeStatus,
  ClassProgress,
  ClubMember,
  DevotionLog,
  ProgressTrack,
} from '../lib/types';
import {
  BADGE_CATEGORIES,
  BADGE_STATUSES,
  FIELD_LIMITS,
  makeSafeId,
  PROGRESS_TRACKS,
  todayIsoDate,
} from '../lib/types';

interface DevotionsBadgesViewProps {
  isAdmin: boolean;
  currentUid: string;
  members: ClubMember[];
  selectedMemberId: string | null;
  onSelectMember: (id: string) => void;
}

export const DevotionsBadgesView: React.FC<DevotionsBadgesViewProps> = ({
  isAdmin,
  currentUid,
  members,
  selectedMemberId,
  onSelectMember,
}) => {
  const activeMember =
    members.find((m) => m.id === selectedMemberId) || members[0] || null;
  const activeMemberId = activeMember?.id || null;

  const [tab, setTab] = useState<'devotions' | 'badges' | 'progress'>('devotions');
  const [devotions, setDevotions] = useState<DevotionLog[]>([]);
  const [badges, setBadges] = useState<BadgeRecord[]>([]);
  const [progressSteps, setProgressSteps] = useState<ClassProgress[]>([]);

  // Devotion form
  const [devDate, setDevDate] = useState(todayIsoDate());
  const [scripture, setScripture] = useState('');
  const [reflection, setReflection] = useState('');

  // Badge form (admin creates)
  const [badgeName, setBadgeName] = useState('');
  const [badgeCategory, setBadgeCategory] = useState<BadgeCategory>('Outdoor Industries');
  const [requirementsTotal, setRequirementsTotal] = useState(8);
  const [badgeNotes, setBadgeNotes] = useState('');

  // Progress form (admin creates)
  const [trackName, setTrackName] = useState<ProgressTrack>('Spiritual Discovery');
  const [requirementTitle, setRequirementTitle] = useState('');

  useEffect(() => {
    if (!activeMemberId) {
      setDevotions([]);
      setBadges([]);
      setProgressSteps([]);
      return;
    }

    const dPath = `members/${activeMemberId}/devotions`;
    const bPath = `members/${activeMemberId}/badges`;
    const pPath = `members/${activeMemberId}/progress`;

    const unsubDev = onSnapshot(
      query(collection(db, dPath), orderBy('devotionDate', 'desc'), limit(60)),
      (snap) => {
        setDevotions(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DevotionLog, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, dPath)
    );

    const unsubBadges = onSnapshot(
      query(collection(db, bPath), limit(50)),
      (snap) => {
        setBadges(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BadgeRecord, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, bPath)
    );

    const unsubProg = onSnapshot(
      query(collection(db, pPath), limit(80)),
      (snap) => {
        setProgressSteps(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ClassProgress, 'id'>) }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, pPath)
    );

    return () => {
      unsubDev();
      unsubBadges();
      unsubProg();
    };
  }, [activeMemberId]);

  const completedDevotionsCount = devotions.filter((d) => d.completed).length;
  const earnedBadgesCount = badges.filter((b) => b.status === 'Earned').length;
  const verifiedProgressCount = progressSteps.filter((p) => p.verifiedByAdmin).length;

  // Compute current devotion streak
  const devotionStreak = useMemo(() => {
    const dates = new Set(devotions.filter((d) => d.completed).map((d) => d.devotionDate));
    let streak = 0;
    const cursor = new Date();
    for (let i = 0; i < 365; i++) {
      const y = cursor.getFullYear();
      const m = String(cursor.getMonth() + 1).padStart(2, '0');
      const d = String(cursor.getDate()).padStart(2, '0');
      const iso = `${y}-${m}-${d}`;
      if (dates.has(iso)) {
        streak++;
      } else if (i > 0) {
        break;
      }
      cursor.setDate(cursor.getDate() - 1);
    }
    return streak;
  }, [devotions]);

  const handleAddDevotion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMemberId || !scripture.trim() || !reflection.trim()) return;
    const newId = makeSafeId('dev');
    try {
      await setDoc(doc(db, 'members', activeMemberId, 'devotions', newId), {
        memberId: activeMemberId,
        devotionDate: devDate || todayIsoDate(),
        scripture: scripture.trim().slice(0, FIELD_LIMITS.scriptureMax),
        reflection: reflection.trim().slice(0, FIELD_LIMITS.reflectionMax),
        completed: true,
        authorUid: currentUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setScripture('');
      setReflection('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `members/${activeMemberId}/devotions`);
    }
  };

  const handleToggleDevotion = async (entry: DevotionLog) => {
    if (!activeMemberId) return;
    try {
      await updateDoc(doc(db, 'members', activeMemberId, 'devotions', entry.id), {
        completed: !entry.completed,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.UPDATE,
        `members/${activeMemberId}/devotions/${entry.id}`
      );
    }
  };

  const handleDeleteDevotion = async (entry: DevotionLog) => {
    if (!activeMemberId) return;
    try {
      await deleteDoc(doc(db, 'members', activeMemberId, 'devotions', entry.id));
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.DELETE,
        `members/${activeMemberId}/devotions/${entry.id}`
      );
    }
  };

  const handleAddBadge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !activeMemberId || !badgeName.trim()) return;
    const total = Math.max(1, Math.min(50, Number(requirementsTotal) || 8));
    const newId = makeSafeId('bdg');
    try {
      await setDoc(doc(db, 'members', activeMemberId, 'badges', newId), {
        memberId: activeMemberId,
        badgeName: badgeName.trim().slice(0, 80),
        category: badgeCategory,
        status: 'In Progress',
        requirementsDone: 0,
        requirementsTotal: total,
        notes: badgeNotes.trim().slice(0, FIELD_LIMITS.badgeNotesMax),
        updatedByUid: currentUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setBadgeName('');
      setBadgeNotes('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `members/${activeMemberId}/badges`);
    }
  };

  const handleIncrementBadge = async (badge: BadgeRecord, delta: number) => {
    if (!activeMemberId) return;
    if (!isAdmin && badge.status === 'Earned') return;
    const nextDone = Math.max(0, Math.min(badge.requirementsTotal, badge.requirementsDone + delta));
    const nextStatus: BadgeStatus =
      nextDone >= badge.requirementsTotal && isAdmin
        ? 'Earned'
        : nextDone >= badge.requirementsTotal
          ? 'Under Review'
          : badge.status === 'Not Started'
            ? 'In Progress'
            : badge.status;
    try {
      await updateDoc(doc(db, 'members', activeMemberId, 'badges', badge.id), {
        requirementsDone: nextDone,
        status: isAdmin ? nextStatus : nextStatus === 'Earned' ? 'Under Review' : nextStatus,
        updatedByUid: currentUid,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.UPDATE,
        `members/${activeMemberId}/badges/${badge.id}`
      );
    }
  };

  const handleSetBadgeStatus = async (badge: BadgeRecord, status: BadgeStatus) => {
    if (!activeMemberId) return;
    if (!isAdmin && (status === 'Earned' || badge.status === 'Earned' || status === 'Not Started')) {
      return;
    }
    try {
      await updateDoc(doc(db, 'members', activeMemberId, 'badges', badge.id), {
        status,
        requirementsDone:
          status === 'Earned' ? badge.requirementsTotal : badge.requirementsDone,
        updatedByUid: currentUid,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.UPDATE,
        `members/${activeMemberId}/badges/${badge.id}`
      );
    }
  };

  const handleAddProgress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !activeMember || !requirementTitle.trim()) return;
    const newId = makeSafeId('prg');
    try {
      await setDoc(doc(db, 'members', activeMember.id, 'progress', newId), {
        memberId: activeMember.id,
        classLevel: activeMember.classLevel,
        trackName,
        requirementTitle: requirementTitle.trim().slice(0, 140),
        completed: false,
        verifiedByAdmin: false,
        notes: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setRequirementTitle('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `members/${activeMember.id}/progress`);
    }
  };

  const handleToggleProgress = async (step: ClassProgress) => {
    if (!activeMemberId) return;
    if (!isAdmin && step.verifiedByAdmin) return;
    try {
      await updateDoc(doc(db, 'members', activeMemberId, 'progress', step.id), {
        completed: !step.completed,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.UPDATE,
        `members/${activeMemberId}/progress/${step.id}`
      );
    }
  };

  const handleVerifyProgress = async (step: ClassProgress) => {
    if (!isAdmin || !activeMemberId) return;
    try {
      await updateDoc(doc(db, 'members', activeMemberId, 'progress', step.id), {
        verifiedByAdmin: !step.verifiedByAdmin,
        completed: !step.verifiedByAdmin ? true : step.completed,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.UPDATE,
        `members/${activeMemberId}/progress/${step.id}`
      );
    }
  };

  if (members.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
        <p className="font-display text-base font-semibold text-slate-900">
          No member selected
        </p>
        <p className="text-sm text-slate-600">
          {isAdmin
            ? 'Register a Pathfinder member first to track daily devotions, badges, and class progress.'
            : 'Once a leader links your email to a Pathfinder profile, their devotions and honors will show here.'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Devotions, Badges &amp; Progress
          </h2>
          <p className="text-sm text-slate-600">
            Daily scripture logs, honor badge requirements, and class track verification.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="member-picker" className="text-xs text-slate-500 whitespace-nowrap">
            Member:
          </label>
          <select
            id="member-picker"
            value={activeMember?.id || ''}
            onChange={(e) => onSelectMember(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg min-w-[200px]"
          >
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.fullName} ({m.classLevel})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Compact Summary Row */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Devotion Streak</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 mt-1">
            {devotionStreak} <span className="text-xs font-sans font-normal text-slate-500">days</span>
          </p>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            {completedDevotionsCount} total logged
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Badges Earned</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-[#14532d] mt-1">
            {earnedBadgesCount} <span className="text-xs font-sans font-normal text-slate-500">/ {badges.length}</span>
          </p>
          <p className="text-xs text-slate-500 mt-0.5">Honors &amp; skills</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Class Verified</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-[#b45309] mt-1">
            {verifiedProgressCount} <span className="text-xs font-sans font-normal text-slate-500">/ {progressSteps.length}</span>
          </p>
          <p className="text-xs text-slate-500 mt-0.5">{activeMember?.classLevel}</p>
        </div>
      </div>

      {/* Segmented Tabs */}
      <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
        <button
          onClick={() => setTab('devotions')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
            tab === 'devotions' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5" />
          Daily Devotions
        </button>
        <button
          onClick={() => setTab('badges')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
            tab === 'badges' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Award className="w-3.5 h-3.5" />
          Badges &amp; Honors
        </button>
        <button
          onClick={() => setTab('progress')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
            tab === 'progress' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          Class Progress
        </button>
      </div>

      {/* Devotions Tab */}
      {tab === 'devotions' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleAddDevotion}
            className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4"
          >
            <h3 className="font-display text-base font-semibold text-slate-900">
              Log Daily Devotion
            </h3>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Date</label>
              <input
                type="date"
                required
                value={devDate}
                onChange={(e) => setDevDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Scripture Reading
              </label>
              <input
                required
                maxLength={FIELD_LIMITS.scriptureMax}
                placeholder="e.g. Psalm 23:1-4"
                value={scripture}
                onChange={(e) => setScripture(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Reflection / Takeaway
              </label>
              <textarea
                required
                rows={3}
                maxLength={FIELD_LIMITS.reflectionMax}
                placeholder="What stood out from today's reading?"
                value={reflection}
                onChange={(e) => setReflection(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-[#14532d] text-white text-xs font-medium hover:bg-[#166534] cursor-pointer"
            >
              Save Devotion Entry
            </button>
          </form>

          <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h3 className="font-display text-base font-semibold text-slate-900">
                Devotional Journal
              </h3>
            </div>
            {devotions.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No devotions logged yet for {activeMember?.fullName}.
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {devotions.map((entry) => (
                  <li key={entry.id} className="p-4 flex items-start gap-3">
                    <button
                      onClick={() => handleToggleDevotion(entry)}
                      aria-label="Toggle devotion completion"
                      className="mt-0.5 text-[#14532d] shrink-0 cursor-pointer"
                    >
                      {entry.completed ? (
                        <CheckCircle2 className="w-5 h-5" />
                      ) : (
                        <Circle className="w-5 h-5 text-slate-300" />
                      )}
                    </button>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900">
                          {entry.scripture}
                        </span>
                        <span className="text-xs font-mono tabular-nums text-slate-500 shrink-0">
                          {entry.devotionDate}
                        </span>
                      </div>
                      <p className="text-sm text-slate-600 leading-relaxed">{entry.reflection}</p>
                    </div>
                    {(isAdmin || entry.authorUid === currentUid) && (
                      <button
                        onClick={() => handleDeleteDevotion(entry)}
                        aria-label="Delete devotion entry"
                        className="p-1.5 rounded text-slate-400 hover:text-red-700 hover:bg-red-50 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {/* Badges Tab */}
      {tab === 'badges' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {isAdmin && (
            <form
              onSubmit={handleAddBadge}
              className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-4"
            >
              <h3 className="font-display text-base font-semibold text-slate-900">
                Assign Badge / Honor
              </h3>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Badge Name
                </label>
                <input
                  required
                  maxLength={80}
                  placeholder="e.g. Camping Skills II"
                  value={badgeName}
                  onChange={(e) => setBadgeName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
                <select
                  value={badgeCategory}
                  onChange={(e) => setBadgeCategory(e.target.value as BadgeCategory)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {BADGE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Total Requirements
                </label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={requirementsTotal}
                  onChange={(e) => setRequirementsTotal(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Notes</label>
                <textarea
                  rows={2}
                  maxLength={FIELD_LIMITS.badgeNotesMax}
                  value={badgeNotes}
                  onChange={(e) => setBadgeNotes(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#14532d] text-white text-xs font-medium hover:bg-[#166534] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Assign Badge
              </button>
            </form>
          )}

          <div
            className={`${isAdmin ? 'lg:col-span-8' : 'lg:col-span-12'} grid grid-cols-1 sm:grid-cols-2 gap-4`}
          >
            {badges.length === 0 ? (
              <div className="sm:col-span-2 bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
                No badges assigned yet for {activeMember?.fullName}.
              </div>
            ) : (
              badges.map((badge) => {
                const pct = Math.round((badge.requirementsDone / badge.requirementsTotal) * 100);
                const locked = !isAdmin && badge.status === 'Earned';
                return (
                  <div
                    key={badge.id}
                    className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs text-slate-500">{badge.category}</p>
                        <h4 className="font-display text-base font-semibold text-slate-900">
                          {badge.badgeName}
                        </h4>
                      </div>
                      <span
                        className={`text-xs font-medium shrink-0 ${
                          badge.status === 'Earned'
                            ? 'text-[#14532d]'
                            : badge.status === 'Under Review'
                              ? 'text-[#b45309]'
                              : 'text-slate-600'
                        }`}
                      >
                        {badge.status}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-mono tabular-nums text-slate-600">
                        <span>
                          {badge.requirementsDone} / {badge.requirementsTotal} requirements
                        </span>
                        <span>{pct}%</span>
                      </div>
                      <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            badge.status === 'Earned' ? 'bg-[#14532d]' : 'bg-[#b45309]'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    {badge.notes && (
                      <p className="text-xs text-slate-600 leading-relaxed">{badge.notes}</p>
                    )}

                    <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <button
                          disabled={locked || badge.requirementsDone <= 0}
                          onClick={() => handleIncrementBadge(badge, -1)}
                          className="px-2.5 py-1 text-xs font-mono border border-slate-200 rounded hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                        >
                          -1
                        </button>
                        <button
                          disabled={locked || badge.requirementsDone >= badge.requirementsTotal}
                          onClick={() => handleIncrementBadge(badge, 1)}
                          className="px-2.5 py-1 text-xs font-mono border border-slate-200 rounded hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                        >
                          +1
                        </button>
                      </div>

                      {isAdmin ? (
                        <select
                          value={badge.status}
                          onChange={(e) =>
                            handleSetBadgeStatus(badge, e.target.value as BadgeStatus)
                          }
                          className="px-2 py-1 text-xs border border-slate-200 rounded bg-white"
                        >
                          {BADGE_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      ) : (
                        !locked &&
                        badge.status !== 'Under Review' && (
                          <button
                            onClick={() => handleSetBadgeStatus(badge, 'Under Review')}
                            className="text-xs font-medium text-[#b45309] hover:underline cursor-pointer"
                          >
                            Submit for Review
                          </button>
                        )
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Class Progress Tab */}
      {tab === 'progress' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {isAdmin && (
            <form
              onSubmit={handleAddProgress}
              className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-4"
            >
              <h3 className="font-display text-base font-semibold text-slate-900">
                Add Class Requirement
              </h3>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Track</label>
                <select
                  value={trackName}
                  onChange={(e) => setTrackName(e.target.value as ProgressTrack)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {PROGRESS_TRACKS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Requirement Title
                </label>
                <textarea
                  required
                  rows={2}
                  maxLength={140}
                  placeholder="Describe the milestone to complete..."
                  value={requirementTitle}
                  onChange={(e) => setRequirementTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-lg bg-[#14532d] text-white text-xs font-medium hover:bg-[#166534] cursor-pointer"
              >
                Add Requirement
              </button>
            </form>
          )}

          <section
            className={`${isAdmin ? 'lg:col-span-8' : 'lg:col-span-12'} bg-white border border-slate-200 rounded-xl overflow-hidden`}
          >
            <div className="px-5 py-4 border-b border-slate-200">
              <h3 className="font-display text-base font-semibold text-slate-900">
                {activeMember?.classLevel} Track Requirements
              </h3>
            </div>
            {progressSteps.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No class requirements added yet.
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {progressSteps.map((step) => (
                  <li key={step.id} className="px-5 py-4 flex items-center gap-3">
                    <button
                      onClick={() => handleToggleProgress(step)}
                      disabled={!isAdmin && step.verifiedByAdmin}
                      className="shrink-0 text-[#14532d] disabled:opacity-60 cursor-pointer"
                      aria-label="Toggle requirement completion"
                    >
                      {step.completed ? (
                        <CheckCircle2 className="w-5 h-5" />
                      ) : (
                        <Circle className="w-5 h-5 text-slate-300" />
                      )}
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-slate-500">
                        {step.trackName} · {step.classLevel}
                      </p>
                      <p
                        className={`text-sm font-medium ${
                          step.completed ? 'text-slate-600 line-through' : 'text-slate-900'
                        }`}
                      >
                        {step.requirementTitle}
                      </p>
                    </div>
                    {isAdmin ? (
                      <button
                        onClick={() => handleVerifyProgress(step)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          step.verifiedByAdmin
                            ? 'border-[#14532d] bg-[#14532d] text-white'
                            : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {step.verifiedByAdmin ? 'Verified' : 'Verify'}
                      </button>
                    ) : (
                      <span className="text-xs font-medium text-slate-500 whitespace-nowrap shrink-0">
                        {step.verifiedByAdmin ? 'Verified by Leader' : step.completed ? 'Pending Sign-off' : 'Open'}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
