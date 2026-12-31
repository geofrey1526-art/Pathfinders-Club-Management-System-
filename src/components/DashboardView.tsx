import React from 'react';
import {
  ArrowRight,
  CalendarDays,
  CreditCard,
  Megaphone,
  Plus,
  Sparkles,
  Users,
} from 'lucide-react';
import type {
  Announcement,
  AppView,
  ClubEvent,
  ClubMember,
  PaymentRecord,
} from '../lib/types';
import { formatCurrency } from '../lib/types';
import { PATHFINDER_LOGO_URL } from './BrandMark';

interface DashboardViewProps {
  isAdmin: boolean;
  displayName: string;
  members: ClubMember[];
  payments: PaymentRecord[];
  announcements: Announcement[];
  events: ClubEvent[];
  onNavigate: (view: AppView) => void;
  onSeedStarterData: () => Promise<void>;
  seeding: boolean;
  hasSeeded: boolean;
  pushPermission: NotificationPermission | 'unsupported';
  onEnablePush: () => Promise<void>;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  isAdmin,
  displayName,
  members,
  payments,
  announcements,
  events,
  onNavigate,
  onSeedStarterData,
  seeding,
  hasSeeded,
  pushPermission,
  onEnablePush,
}) => {
  const paidTotalsByCurrency = payments.reduce<Record<string, number>>((acc, p) => {
    if (p.status === 'Paid' || p.status === 'Partial') {
      acc[p.currency] = (acc[p.currency] || 0) + p.amount;
    }
    return acc;
  }, {});
  const primaryCurrency = (Object.keys(paidTotalsByCurrency)[0] ||
    payments[0]?.currency ||
    'TZS') as PaymentRecord['currency'];
  const totalCollected = paidTotalsByCurrency[primaryCurrency] || 0;
  const pendingCount = payments.filter((p) => p.status !== 'Paid').length;

  const upcomingEvents = [...events]
    .sort((a, b) => a.eventDate.localeCompare(b.eventDate))
    .slice(0, 4);

  const sortedAnnouncements = [...announcements]
    .sort((a, b) => Number(b.pinned) - Number(a.pinned))
    .slice(0, 3);

  const showStarterPrompt =
    isAdmin && !hasSeeded && members.length === 0 && events.length === 0 && announcements.length === 0;

  return (
    <div className="space-y-8">
      {/* Greeting Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-white border border-slate-200 p-1.5 shrink-0 flex items-center justify-center">
            <img
              src={PATHFINDER_LOGO_URL}
              alt="Pathfinder Club emblem"
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain"
            />
          </div>
          <div className="space-y-1 min-w-0">
            <p className="text-xs font-medium text-slate-500">
              {isAdmin ? 'Club Leadership Console' : 'Member & Guardian Portal'}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 truncate">
              Welcome back, {displayName.split(' ')[0]}
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {pushPermission === 'default' && (
            <button
              onClick={onEnablePush}
              className="px-3.5 py-2 text-xs font-medium text-[#14532d] border border-[#14532d]/30 bg-emerald-50/60 rounded-lg hover:bg-emerald-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Enable Push Alerts
            </button>
          )}
          <button
            onClick={() => onNavigate(isAdmin ? 'members' : 'devotions')}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#14532d] rounded-lg hover:bg-[#166534] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isAdmin ? (
              <>
                <Plus className="w-3.5 h-3.5" />
                Register Member
              </>
            ) : (
              <>
                Log Devotion
                <ArrowRight className="w-3.5 h-3.5" />
              </>
            )}
          </button>
        </div>
      </div>

      {/* Optional One-Time Starter Setup for Empty Admin Workspace */}
      {showStarterPrompt && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Start with sample club data?
            </h3>
            <p className="text-sm text-slate-600 max-w-xl">
              Load 4 leadership profiles with portraits, 3 registered Pathfinders, upcoming club
              events, announcements, and sample payment receipts so you can explore right away.
            </p>
          </div>
          <button
            onClick={onSeedStarterData}
            disabled={seeding}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#b45309] text-white text-xs font-medium hover:bg-[#92400e] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {seeding ? 'Loading data...' : 'Load Sample Club Data'}
          </button>
        </div>
      )}

      {/* Key Metrics Strip (Single-level elevation, tabular numerals) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          onClick={() => onNavigate('members')}
          className="text-left bg-white border border-slate-200 rounded-xl p-4 sm:p-5 hover:border-slate-300 transition-colors cursor-pointer"
        >
          <p className="text-xs text-slate-500 flex items-center justify-between">
            <span>{isAdmin ? 'Registered Members' : 'Linked Accounts'}</span>
            <Users className="w-3.5 h-3.5 text-slate-400" />
          </p>
          <p className="font-display text-2xl sm:text-3xl font-bold text-slate-900 mt-2 font-mono tabular-nums">
            {members.length}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {members.filter((m) => m.active).length} active
          </p>
        </button>

        <button
          onClick={() => onNavigate('payments')}
          className="text-left bg-white border border-slate-200 rounded-xl p-4 sm:p-5 hover:border-slate-300 transition-colors cursor-pointer"
        >
          <p className="text-xs text-slate-500 flex items-center justify-between">
            <span>{isAdmin ? 'Payments Recorded' : 'Total Paid'}</span>
            <CreditCard className="w-3.5 h-3.5 text-slate-400" />
          </p>
          <p className="font-display text-2xl sm:text-3xl font-bold text-slate-900 mt-2 font-mono tabular-nums truncate">
            {formatCurrency(totalCollected, primaryCurrency)}
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {pendingCount} pending or partial
          </p>
        </button>

        <button
          onClick={() => onNavigate('announcements')}
          className="text-left bg-white border border-slate-200 rounded-xl p-4 sm:p-5 hover:border-slate-300 transition-colors cursor-pointer"
        >
          <p className="text-xs text-slate-500 flex items-center justify-between">
            <span>Announcements</span>
            <Megaphone className="w-3.5 h-3.5 text-slate-400" />
          </p>
          <p className="font-display text-2xl sm:text-3xl font-bold text-slate-900 mt-2 font-mono tabular-nums">
            {announcements.length}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {announcements.filter((a) => a.pinned).length} pinned
          </p>
        </button>

        <button
          onClick={() => onNavigate('calendar')}
          className="text-left bg-white border border-slate-200 rounded-xl p-4 sm:p-5 hover:border-slate-300 transition-colors cursor-pointer"
        >
          <p className="text-xs text-slate-500 flex items-center justify-between">
            <span>Upcoming Events</span>
            <CalendarDays className="w-3.5 h-3.5 text-slate-400" />
          </p>
          <p className="font-display text-2xl sm:text-3xl font-bold text-slate-900 mt-2 font-mono tabular-nums">
            {events.length}
          </p>
          <p className="text-xs text-slate-500 mt-1 truncate">
            {upcomingEvents[0] ? upcomingEvents[0].eventDate : 'None scheduled'}
          </p>
        </button>
      </div>

      {/* Main Two-Column Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Announcements Panel */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Latest Announcements
            </h3>
            <button
              onClick={() => onNavigate('announcements')}
              className="text-xs font-medium text-[#14532d] hover:underline whitespace-nowrap cursor-pointer"
            >
              View all
            </button>
          </div>
          {sortedAnnouncements.length === 0 ? (
            <div className="px-5 py-10 text-center space-y-2">
              <p className="text-sm font-medium text-slate-800">No announcements published yet</p>
              <p className="text-xs text-slate-500">
                {isAdmin
                  ? 'Publish your first club notice so every member and guardian sees it immediately.'
                  : 'Club notices from your leaders will appear here once published.'}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {sortedAnnouncements.map((item) => (
                <li key={item.id} className="px-5 py-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span>{item.category}</span>
                    {item.pinned && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#b45309] font-medium">Pinned</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>{item.authorName}</span>
                  </div>
                  <h4 className="font-display text-sm font-semibold text-slate-900">
                    {item.title}
                  </h4>
                  <p className="text-sm text-slate-600 line-clamp-2 leading-relaxed">
                    {item.body}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Upcoming Events Panel */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Upcoming Schedule
            </h3>
            <button
              onClick={() => onNavigate('calendar')}
              className="text-xs font-medium text-[#14532d] hover:underline whitespace-nowrap cursor-pointer"
            >
              Open calendar
            </button>
          </div>
          {upcomingEvents.length === 0 ? (
            <div className="px-5 py-10 text-center space-y-2">
              <p className="text-sm font-medium text-slate-800">No upcoming events</p>
              <p className="text-xs text-slate-500">
                {isAdmin
                  ? 'Add meetings, camporees, or investitures on the Calendar tab.'
                  : 'Scheduled programs will show up here.'}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {upcomingEvents.map((ev) => (
                <li
                  key={ev.id}
                  onClick={() => onNavigate('calendar')}
                  className="px-5 py-3.5 hover:bg-slate-50 transition-colors cursor-pointer flex items-start gap-4"
                >
                  <div className="w-12 shrink-0 text-center py-1 rounded-lg bg-slate-100 text-slate-900 font-mono tabular-nums">
                    <div className="text-[11px] text-slate-500 uppercase">
                      {ev.eventDate.slice(5, 7)}
                    </div>
                    <div className="text-sm font-bold leading-tight">{ev.eventDate.slice(8, 10)}</div>
                  </div>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="text-sm font-semibold text-slate-900 truncate">{ev.title}</p>
                    <p className="text-xs text-slate-500 truncate">
                      {ev.startTime} · {ev.location}
                    </p>
                    <p className="text-xs text-[#14532d]">{ev.category}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Member Notice for Unlinked Non-Admin Users */}
      {!isAdmin && members.length === 0 && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
          <h3 className="font-display text-base font-semibold text-slate-900">
            Waiting for your Pathfinder account link
          </h3>
          <p className="text-sm text-slate-600 max-w-2xl leading-relaxed">
            Your club leader links each Pathfinder&apos;s email and guardian email during
            registration. Once your sign-in email is attached to a member profile, their progress,
            daily devotions, badges, and payment history will automatically appear here.
          </p>
          <button
            onClick={() => onNavigate('leadership')}
            className="mt-2 inline-flex items-center gap-2 text-xs font-medium text-[#14532d] hover:underline cursor-pointer"
          >
            Contact club leadership
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </section>
      )}
    </div>
  );
};
