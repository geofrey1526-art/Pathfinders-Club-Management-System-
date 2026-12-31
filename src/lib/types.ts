import type { Timestamp } from 'firebase/firestore';

export type PathfinderClass =
  | 'Friend'
  | 'Companion'
  | 'Explorer'
  | 'Ranger'
  | 'Voyager'
  | 'Guide';

export type BadgeCategory =
  | 'Nature'
  | 'Outdoor Industries'
  | 'Vocational'
  | 'Spiritual Growth'
  | 'Arts & Crafts'
  | 'Health & Science'
  | 'Household Arts'
  | 'Recreation';

export type BadgeStatus = 'Not Started' | 'In Progress' | 'Under Review' | 'Earned';

export type ProgressTrack =
  | 'Personal Growth'
  | 'Spiritual Discovery'
  | 'Serving Others'
  | 'Making Friends'
  | 'Health & Fitness'
  | 'Nature Study'
  | 'Outdoor Living';

export type PaymentCurrency = 'TZS' | 'USD' | 'KES' | 'EUR' | 'GBP' | 'CAD' | 'ZAR';
export type PaymentCategory =
  | 'Annual Dues'
  | 'Uniform'
  | 'Camporee'
  | 'Honors & Badges'
  | 'Fundraiser'
  | 'Other';
export type PaymentMethod = 'Cash' | 'Bank Transfer' | 'Mobile Money' | 'Card' | 'Check';
export type PaymentStatus = 'Paid' | 'Pending' | 'Partial';

export type AnnouncementCategory = 'General' | 'Urgent' | 'Event' | 'Devotional' | 'Finance';
export type EventCategory =
  | 'Camporee'
  | 'Meeting'
  | 'Service'
  | 'Investiture'
  | 'Devotion'
  | 'Fundraiser';
export type ChatChannelId = 'general' | 'parents' | 'camporee' | 'leaders';
export type RsvpStatus = 'Going' | 'Maybe' | 'Declined';
export type NotificationType = 'event' | 'program' | 'announcement' | 'payment' | 'badge';

export const PATHFINDER_CLASSES: PathfinderClass[] = [
  'Friend',
  'Companion',
  'Explorer',
  'Ranger',
  'Voyager',
  'Guide',
];

export const BADGE_CATEGORIES: BadgeCategory[] = [
  'Nature',
  'Outdoor Industries',
  'Vocational',
  'Spiritual Growth',
  'Arts & Crafts',
  'Health & Science',
  'Household Arts',
  'Recreation',
];

export const BADGE_STATUSES: BadgeStatus[] = [
  'Not Started',
  'In Progress',
  'Under Review',
  'Earned',
];

export const PROGRESS_TRACKS: ProgressTrack[] = [
  'Personal Growth',
  'Spiritual Discovery',
  'Serving Others',
  'Making Friends',
  'Health & Fitness',
  'Nature Study',
  'Outdoor Living',
];

export const PAYMENT_CURRENCIES: PaymentCurrency[] = ['TZS', 'USD', 'KES', 'EUR', 'GBP', 'CAD', 'ZAR'];
export const PAYMENT_CATEGORIES: PaymentCategory[] = [
  'Annual Dues',
  'Uniform',
  'Camporee',
  'Honors & Badges',
  'Fundraiser',
  'Other',
];
export const PAYMENT_METHODS: PaymentMethod[] = [
  'Cash',
  'Bank Transfer',
  'Mobile Money',
  'Card',
  'Check',
];
export const PAYMENT_STATUSES: PaymentStatus[] = ['Paid', 'Pending', 'Partial'];
export const ANNOUNCEMENT_CATEGORIES: AnnouncementCategory[] = [
  'General',
  'Urgent',
  'Event',
  'Devotional',
  'Finance',
];
export const EVENT_CATEGORIES: EventCategory[] = [
  'Camporee',
  'Meeting',
  'Service',
  'Investiture',
  'Devotion',
  'Fundraiser',
];

export const FIELD_LIMITS = {
  displayNameMax: 80,
  memberNameMax: 100,
  unitNameMax: 60,
  emailMax: 160,
  phoneMax: 40,
  notesMax: 400,
  badgeNotesMax: 600,
  scriptureMax: 120,
  reflectionMax: 1000,
  announcementTitleMax: 140,
  announcementBodyMax: 2000,
  eventTitleMax: 140,
  eventDescMax: 1200,
  locationMax: 160,
  chatTextMax: 1200,
  notificationTitleMax: 120,
  notificationBodyMax: 500,
  receiptMax: 40,
  leaderBioMax: 600,
  linkedEmailsMax: 4,
  imageDataMax: 250000,
};

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  role: 'member' | 'guardian';
  phone?: string;
  notificationsEnabled: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface ClubMember {
  id: string;
  fullName: string;
  classLevel: PathfinderClass;
  unitName: string;
  dateOfBirth?: string;
  guardianName: string;
  guardianPhone?: string;
  guardianEmail?: string;
  pathfinderEmail?: string;
  linkedEmails: string[];
  active: boolean;
  joinedDate: string;
  emergencyNotes?: string;
  createdByUid: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface DevotionLog {
  id: string;
  memberId: string;
  devotionDate: string;
  scripture: string;
  reflection: string;
  completed: boolean;
  authorUid: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface BadgeRecord {
  id: string;
  memberId: string;
  badgeName: string;
  category: BadgeCategory;
  status: BadgeStatus;
  requirementsDone: number;
  requirementsTotal: number;
  notes: string;
  updatedByUid: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface ClassProgress {
  id: string;
  memberId: string;
  classLevel: PathfinderClass;
  trackName: ProgressTrack;
  requirementTitle: string;
  completed: boolean;
  verifiedByAdmin: boolean;
  notes: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface PaymentRecord {
  id: string;
  memberId: string;
  memberName: string;
  linkedEmails: string[];
  amount: number;
  currency: PaymentCurrency;
  category: PaymentCategory;
  method: PaymentMethod;
  status: PaymentStatus;
  receiptNumber: string;
  paymentDate: string;
  notes: string;
  recordedByUid: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  category: AnnouncementCategory;
  pinned: boolean;
  published: boolean;
  imageData?: string;
  authorUid: string;
  authorName: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface ChatMessage {
  id: string;
  channelId: ChatChannelId;
  senderUid: string;
  senderName: string;
  senderRole: 'Admin' | 'Pathfinder' | 'Guardian';
  text: string;
  imageData?: string;
  createdAt: Timestamp;
}

export interface ClubEvent {
  id: string;
  title: string;
  description: string;
  category: EventCategory;
  eventDate: string;
  startTime: string;
  endTime: string;
  location: string;
  visibility: 'club';
  notifyEnabled: boolean;
  createdByUid: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface EventRsvp {
  uid: string;
  displayName: string;
  status: RsvpStatus;
  reminderEnabled: boolean;
  updatedAt: Timestamp;
}

export interface LeaderProfile {
  id: string;
  fullName: string;
  roleTitle: string;
  department: string;
  email: string;
  phone: string;
  officeHours: string;
  bio: string;
  photoUrl: string;
  orderIndex: number;
  visibility: 'club';
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface ClubNotification {
  id: string;
  title: string;
  body: string;
  type: NotificationType;
  eventDate: string;
  targetScope: 'all' | 'member';
  targetEmails: string[];
  createdByUid: string;
  createdAt: Timestamp;
}

export type AppView =
  | 'overview'
  | 'members'
  | 'devotions'
  | 'payments'
  | 'announcements'
  | 'chat'
  | 'calendar'
  | 'leadership';

export function formatCurrency(amount: number, currency: PaymentCurrency = 'TZS'): string {
  try {
    if (currency === 'TZS') {
      return `TZS ${new Intl.NumberFormat('en-US', {
        minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
        maximumFractionDigits: 2,
      }).format(amount)}`;
    }
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(currency === 'TZS' ? 0 : 2)}`;
  }
}

export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`;
}

export function buildIcsEvent(event: ClubEvent): string {
  const dateCompact = event.eventDate.replace(/-/g, '');
  const startClean = event.startTime.replace(/[^0-9]/g, '').padEnd(4, '0').slice(0, 4);
  const endClean = (event.endTime || event.startTime)
    .replace(/[^0-9]/g, '')
    .padEnd(4, '0')
    .slice(0, 4);
  const escapeIcs = (value: string) =>
    value.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Pathfinders Club Management System//EN',
    'BEGIN:VEVENT',
    `UID:${event.id}@pathfinders.club`,
    `DTSTART:${dateCompact}T${startClean}00`,
    `DTEND:${dateCompact}T${endClean}00`,
    `SUMMARY:${escapeIcs(event.title)}`,
    `DESCRIPTION:${escapeIcs(event.description)}`,
    `LOCATION:${escapeIcs(event.location)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}
