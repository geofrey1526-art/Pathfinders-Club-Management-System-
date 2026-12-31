import React, { useMemo, useState } from 'react';
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  MapPin,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { deleteDoc, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { ClubEvent, EventCategory, RsvpStatus } from '../lib/types';
import {
  buildIcsEvent,
  EVENT_CATEGORIES,
  FIELD_LIMITS,
  makeSafeId,
  todayIsoDate,
} from '../lib/types';

interface CalendarEventsViewProps {
  isAdmin: boolean;
  currentUid: string;
  displayName: string;
  events: ClubEvent[];
}

export const CalendarEventsView: React.FC<CalendarEventsViewProps> = ({
  isAdmin,
  currentUid,
  displayName,
  events,
}) => {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(todayIsoDate());
  const [modalOpen, setModalOpen] = useState(false);
  const [rsvpFeedback, setRsvpFeedback] = useState<Record<string, RsvpStatus>>({});

  // Create form
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<EventCategory>('Meeting');
  const [eventDate, setEventDate] = useState(todayIsoDate());
  const [startTime, setStartTime] = useState('14:00');
  const [endTime, setEndTime] = useState('16:30');
  const [location, setLocation] = useState('');
  const [notifyEnabled, setNotifyEnabled] = useState(true);
  const [saving, setSaving] = useState(false);

  const monthDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(currentMonth));
    const end = endOfWeek(endOfMonth(currentMonth));
    return eachDayOfInterval({ start, end });
  }, [currentMonth]);

  const eventsByDate = useMemo(() => {
    const map: Record<string, ClubEvent[]> = {};
    events.forEach((ev) => {
      if (!map[ev.eventDate]) map[ev.eventDate] = [];
      map[ev.eventDate].push(ev);
    });
    return map;
  }, [events]);

  const selectedEvents = eventsByDate[selectedDate] || [];
  const upcomingSorted = [...events].sort((a, b) => a.eventDate.localeCompare(b.eventDate));

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !title.trim() || !location.trim()) return;
    setSaving(true);
    try {
      const id = makeSafeId('evt');
      await setDoc(doc(db, 'events', id), {
        title: title.trim().slice(0, FIELD_LIMITS.eventTitleMax),
        description: description.trim().slice(0, FIELD_LIMITS.eventDescMax),
        category,
        eventDate: eventDate || todayIsoDate(),
        startTime: startTime.trim().slice(0, 10) || '14:00',
        endTime: endTime.trim().slice(0, 10),
        location: location.trim().slice(0, FIELD_LIMITS.locationMax),
        visibility: 'club',
        notifyEnabled,
        createdByUid: currentUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (notifyEnabled) {
        const nId = makeSafeId('ntf');
        await setDoc(doc(db, 'notifications', nId), {
          title: `New Event: ${title.trim()}`.slice(0, FIELD_LIMITS.notificationTitleMax),
          body: `${eventDate} at ${startTime} · ${location.trim()}`.slice(
            0,
            FIELD_LIMITS.notificationBodyMax
          ),
          type: 'event',
          eventDate: eventDate || todayIsoDate(),
          targetScope: 'all',
          targetEmails: [],
          createdByUid: currentUid,
          createdAt: serverTimestamp(),
        });
      }

      setTitle('');
      setDescription('');
      setLocation('');
      setSelectedDate(eventDate);
      setModalOpen(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'events');
    } finally {
      setSaving(false);
    }
  };

  const handleRsvp = async (ev: ClubEvent, status: RsvpStatus) => {
    try {
      await setDoc(doc(db, 'events', ev.id, 'rsvps', currentUid), {
        uid: currentUid,
        displayName: displayName.slice(0, FIELD_LIMITS.displayNameMax) || 'Member',
        status,
        reminderEnabled: status !== 'Declined',
        updatedAt: serverTimestamp(),
      });
      setRsvpFeedback((prev) => ({ ...prev, [ev.id]: status }));
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `events/${ev.id}/rsvps/${currentUid}`);
    }
  };

  const handleExportIcs = (ev: ClubEvent) => {
    const ics = buildIcsEvent(ev);
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${ev.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.ics`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDelete = async (ev: ClubEvent) => {
    if (!isAdmin) return;
    if (!window.confirm(`Remove event "${ev.title}"?`)) return;
    try {
      await deleteDoc(doc(db, 'events', ev.id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `events/${ev.id}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Events &amp; Calendar
          </h2>
          <p className="text-sm text-slate-600">
            Plan club meetings, camporees, and service days. Export any event to Apple, Google, or
            Outlook Calendar.
          </p>
        </div>
        {isAdmin && (
          <button
            onClick={() => {
              setEventDate(selectedDate);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#14532d] text-white text-xs font-medium hover:bg-[#166534] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Event
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Monthly Calendar Grid */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-slate-900">
              {format(currentMonth, 'MMMM yyyy')}
            </h3>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
                aria-label="Previous month"
                className="p-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => {
                  const now = new Date();
                  setCurrentMonth(now);
                  setSelectedDate(todayIsoDate());
                }}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                Today
              </button>
              <button
                onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
                aria-label="Next month"
                className="p-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 text-center text-xs font-medium text-slate-500">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="py-1.5">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {monthDays.map((day) => {
              const iso = format(day, 'yyyy-MM-dd');
              const inMonth = isSameMonth(day, currentMonth);
              const isSelected = iso === selectedDate;
              const dayEvents = eventsByDate[iso] || [];
              const today = isToday(day);
              return (
                <button
                  key={iso}
                  onClick={() => setSelectedDate(iso)}
                  className={`relative h-12 sm:h-14 rounded-lg flex flex-col items-center justify-center transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#14532d] text-white'
                      : today
                        ? 'bg-emerald-50 text-[#14532d] font-semibold'
                        : inMonth
                          ? 'text-slate-900 hover:bg-slate-100'
                          : 'text-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <span className="text-xs font-mono tabular-nums">{format(day, 'd')}</span>
                  {dayEvents.length > 0 && (
                    <span
                      className={`mt-1 text-[10px] font-mono tabular-nums ${
                        isSelected ? 'text-amber-300' : 'text-[#b45309] font-semibold'
                      }`}
                    >
                      {dayEvents.length} evt
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* Selected Day + Agenda */}
        <div className="lg:col-span-5 space-y-5">
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-slate-900 font-mono tabular-nums">
                {selectedDate}
              </h3>
              <span className="text-xs text-slate-500">
                {selectedEvents.length} scheduled
              </span>
            </div>
            {selectedEvents.length === 0 ? (
              <p className="p-6 text-xs text-slate-500 text-center">
                No club events on this date.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {selectedEvents.map((ev) => (
                  <li key={ev.id} className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs text-[#14532d] font-medium">{ev.category}</p>
                        <h4 className="font-display text-base font-semibold text-slate-900">
                          {ev.title}
                        </h4>
                      </div>
                      {isAdmin && (
                        <button
                          onClick={() => handleDelete(ev)}
                          aria-label={`Delete ${ev.title}`}
                          className="p-1.5 rounded text-slate-400 hover:text-red-700 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>
                        {ev.startTime}
                        {ev.endTime ? ` – ${ev.endTime}` : ''} · {ev.location}
                      </span>
                    </p>
                    {ev.description && (
                      <p className="text-xs text-slate-600 leading-relaxed">{ev.description}</p>
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                      <div className="flex items-center gap-1.5">
                        {(['Going', 'Maybe', 'Declined'] as RsvpStatus[]).map((st) => (
                          <button
                            key={st}
                            onClick={() => handleRsvp(ev, st)}
                            className={`px-2.5 py-1 text-xs rounded-md border transition-colors cursor-pointer ${
                              rsvpFeedback[ev.id] === st
                                ? 'bg-[#14532d] text-white border-[#14532d]'
                                : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                      <button
                        onClick={() => handleExportIcs(ev)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#14532d] hover:underline cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        .ics
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200">
              <h3 className="font-display text-sm font-semibold text-slate-900">
                All Scheduled Events
              </h3>
            </div>
            {upcomingSorted.length === 0 ? (
              <p className="p-6 text-xs text-slate-500 text-center">No events added yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100 max-h-[260px] overflow-y-auto">
                {upcomingSorted.map((ev) => (
                  <li
                    key={ev.id}
                    onClick={() => setSelectedDate(ev.eventDate)}
                    className="px-5 py-3 hover:bg-slate-50 cursor-pointer flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{ev.title}</p>
                      <p className="text-xs text-slate-500 truncate">
                        {ev.category} · {ev.location}
                      </p>
                    </div>
                    <span className="text-xs font-mono tabular-nums text-slate-600 shrink-0">
                      {ev.eventDate}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      {/* Create Event Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 my-8 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-slate-900">Add Club Event</h3>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateEvent} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Title</label>
                <input
                  required
                  maxLength={FIELD_LIMITS.eventTitleMax}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as EventCategory)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {EVENT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Date</label>
                  <input
                    required
                    type="date"
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Start Time
                  </label>
                  <input
                    required
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">End Time</label>
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Location</label>
                <input
                  required
                  maxLength={FIELD_LIMITS.locationMax}
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  maxLength={FIELD_LIMITS.eventDescMax}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifyEnabled}
                  onChange={(e) => setNotifyEnabled(e.target.checked)}
                  className="rounded border-slate-300"
                />
                Notify all members about this event
              </label>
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
                  {saving ? 'Saving...' : 'Schedule Event'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
