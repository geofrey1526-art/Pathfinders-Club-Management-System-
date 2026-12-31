import React, { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  PRIMARY_ADMIN_EMAIL,
} from './lib/firebase';
import type {
  Announcement,
  AppView,
  ClubEvent,
  ClubMember,
  ClubNotification,
  LeaderProfile,
  PaymentRecord,
  UserProfile,
} from './lib/types';
import { FIELD_LIMITS } from './lib/types';
import {
  getNotificationPermission,
  requestNotificationPermission,
  sendDeviceNotification,
} from './lib/notifications';
import { seedClubStarterData } from './lib/seedData';
import { AuthLanding } from './components/AuthLanding';
import { LayoutShell } from './components/LayoutShell';
import { DashboardView } from './components/DashboardView';
import { MembersView } from './components/MembersView';
import { DevotionsBadgesView } from './components/DevotionsBadgesView';
import { PaymentsView } from './components/PaymentsView';
import { AnnouncementsView } from './components/AnnouncementsView';
import { ChatView } from './components/ChatView';
import { CalendarEventsView } from './components/CalendarEventsView';
import { LeadershipView } from './components/LeadershipView';
import { NotificationsDrawer } from './components/NotificationsDrawer';
import { ProfileModal } from './components/ProfileModal';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeView, setActiveView] = useState<AppView>('overview');
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [pushPermission, setPushPermission] = useState(getNotificationPermission());
  const [toast, setToast] = useState<{ title: string; body: string } | null>(null);

  const [members, setMembers] = useState<ClubMember[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [events, setEvents] = useState<ClubEvent[]>([]);
  const [leaders, setLeaders] = useState<LeaderProfile[]>([]);
  const [notifications, setNotifications] = useState<ClubNotification[]>([]);
  const [hasSeeded, setHasSeeded] = useState(true);
  const [seeding, setSeeding] = useState(false);

  const initialNotifLoadRef = useRef(true);
  const seenNotifIdsRef = useRef<Set<string>>(new Set());

  // 1. Auth & profile initialization
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (!currentUser) {
        setIsAdmin(false);
        setProfile(null);
        setMembers([]);
        setPayments([]);
        setAnnouncements([]);
        setEvents([]);
        setLeaders([]);
        setNotifications([]);
        setAuthReady(true);
        return;
      }

      try {
        const emailLower = (currentUser.email || '').toLowerCase();
        const isEmailAdmin =
          currentUser.emailVerified && emailLower === PRIMARY_ADMIN_EMAIL.toLowerCase();

        let adminFlag = isEmailAdmin;
        if (!adminFlag && currentUser.emailVerified) {
          try {
            const adminSnap = await getDoc(doc(db, 'admins', currentUser.uid));
            adminFlag = adminSnap.exists();
          } catch {
            adminFlag = false;
          }
        }
        setIsAdmin(adminFlag);

        // Ensure user profile exists
        const userRef = doc(db, 'users', currentUser.uid);
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
          setProfile(userSnap.data() as UserProfile);
        } else {
          const newProfile = {
            uid: currentUser.uid,
            displayName: (currentUser.displayName || emailLower.split('@')[0] || 'Member').slice(
              0,
              FIELD_LIMITS.displayNameMax
            ),
            email: (currentUser.email || 'user@example.com').slice(0, FIELD_LIMITS.emailMax),
            photoURL: (currentUser.photoURL || '').slice(0, 500),
            role: 'guardian' as const,
            phone: '',
            notificationsEnabled: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (currentUser.emailVerified) {
            await setDoc(userRef, newProfile);
            const refreshed = await getDoc(userRef);
            if (refreshed.exists()) {
              setProfile(refreshed.data() as UserProfile);
            }
          }
        }

        if (adminFlag) {
          try {
            const sentinel = await getDoc(doc(db, 'meta', 'clubSeeded'));
            setHasSeeded(sentinel.exists());
          } catch {
            setHasSeeded(true);
          }
        } else {
          setHasSeeded(true);
        }
      } catch (err) {
        console.error('Auth initialization warning:', err);
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
  }, []);

  // 2. Real-time Firestore listeners (strictly gated on authReady && user)
  const uid = user?.uid || null;
  const emailLower = (user?.email || '').toLowerCase();

  useEffect(() => {
    if (!authReady || !uid || !emailLower) return;

    initialNotifLoadRef.current = true;
    seenNotifIdsRef.current = new Set();

    const membersQuery = isAdmin
      ? query(collection(db, 'members'), limit(120))
      : query(
          collection(db, 'members'),
          where('linkedEmails', 'array-contains', emailLower),
          limit(20)
        );

    const paymentsQuery = isAdmin
      ? query(collection(db, 'payments'), limit(150))
      : query(
          collection(db, 'payments'),
          where('linkedEmails', 'array-contains', emailLower),
          limit(100)
        );

    const announcementsQuery = isAdmin
      ? query(collection(db, 'announcements'), orderBy('createdAt', 'desc'), limit(60))
      : query(
          collection(db, 'announcements'),
          where('published', '==', true),
          limit(60)
        );

    const eventsQuery = isAdmin
      ? query(collection(db, 'events'), limit(80))
      : query(collection(db, 'events'), where('visibility', '==', 'club'), limit(80));

    const leadersQuery = isAdmin
      ? query(collection(db, 'leadership'), limit(30))
      : query(collection(db, 'leadership'), where('visibility', '==', 'club'), limit(30));

    const notificationsQuery = isAdmin
      ? query(collection(db, 'notifications'), orderBy('createdAt', 'desc'), limit(50))
      : query(
          collection(db, 'notifications'),
          where('targetScope', '==', 'all'),
          limit(50)
        );

    const unsubMembers = onSnapshot(
      membersQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ClubMember, 'id'>),
        }));
        setMembers(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'members')
    );

    const unsubPayments = onSnapshot(
      paymentsQuery,
      (snap) => {
        setPayments(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PaymentRecord, 'id'>) }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'payments')
    );

    const unsubAnnouncements = onSnapshot(
      announcementsQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Announcement, 'id'>) }))
          .sort((a, b) => {
            const ta = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
            const tb = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
            return tb - ta;
          });
        setAnnouncements(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'announcements')
    );

    const unsubEvents = onSnapshot(
      eventsQuery,
      (snap) => {
        setEvents(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ClubEvent, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'events')
    );

    const unsubLeaders = onSnapshot(
      leadersQuery,
      (snap) => {
        setLeaders(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LeaderProfile, 'id'>) }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'leadership')
    );

    const unsubNotifs = onSnapshot(
      notificationsQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<ClubNotification, 'id'>),
          }))
          .sort((a, b) => {
            const ta = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
            const tb = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
            return tb - ta;
          });
        setNotifications(list);

        if (initialNotifLoadRef.current) {
          list.forEach((n) => seenNotifIdsRef.current.add(n.id));
          initialNotifLoadRef.current = false;
        } else {
          let newCount = 0;
          list.forEach((n) => {
            if (!seenNotifIdsRef.current.has(n.id)) {
              seenNotifIdsRef.current.add(n.id);
              newCount++;
              setToast({ title: n.title, body: n.body });
              sendDeviceNotification(n.title, n.body, n.id);
            }
          });
          if (newCount > 0) {
            setUnreadNotifications((prev) => prev + newCount);
          }
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
    );

    return () => {
      unsubMembers();
      unsubPayments();
      unsubAnnouncements();
      unsubEvents();
      unsubLeaders();
      unsubNotifs();
    };
  }, [authReady, uid, emailLower, isAdmin]);

  // Auto-dismiss in-app notification toast
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5500);
    return () => clearTimeout(t);
  }, [toast]);

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      setAuthError(
        error instanceof Error ? error.message : 'Unable to sign in right now. Please try again.'
      );
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleEnablePush = async () => {
    const result = await requestNotificationPermission();
    setPushPermission(result);
    if (result === 'granted') {
      await sendDeviceNotification(
        'Pathfinders Club Alerts Active',
        'You will now receive push notifications for club events and programs.',
        'welcome-alert'
      );
    }
  };

  const handleSeedStarterData = async () => {
    if (!user || !isAdmin) return;
    setSeeding(true);
    try {
      await seedClubStarterData(
        user.uid,
        profile?.displayName || user.displayName || 'Club Director'
      );
      setHasSeeded(true);
    } finally {
      setSeeding(false);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center">
        <div className="space-y-2 text-center">
          <p className="font-display font-semibold text-lg text-slate-900">
            Pathfinders Club Management System
          </p>
          <p className="text-xs text-slate-500">Loading your club workspace...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthLanding onSignIn={handleSignIn} signingIn={signingIn} authError={authError} />
    );
  }

  const displayName = profile?.displayName || user.displayName || user.email?.split('@')[0] || 'Member';
  const senderRole: 'Admin' | 'Pathfinder' | 'Guardian' = isAdmin
    ? 'Admin'
    : profile?.role === 'member'
      ? 'Pathfinder'
      : 'Guardian';

  return (
    <LayoutShell
      activeView={activeView}
      onSelectView={setActiveView}
      isAdmin={isAdmin}
      userEmail={user.email || ''}
      profile={profile}
      unreadNotifications={unreadNotifications}
      onOpenNotifications={() => {
        setNotificationsOpen(true);
        setUnreadNotifications(0);
      }}
      onOpenProfile={() => setProfileOpen(true)}
      onSignOut={handleSignOut}
    >
      {activeView === 'overview' && (
        <DashboardView
          isAdmin={isAdmin}
          displayName={displayName}
          members={members}
          payments={payments}
          announcements={announcements}
          events={events}
          onNavigate={setActiveView}
          onSeedStarterData={handleSeedStarterData}
          seeding={seeding}
          hasSeeded={hasSeeded}
          pushPermission={pushPermission}
          onEnablePush={handleEnablePush}
        />
      )}

      {activeView === 'members' && (
        <MembersView
          isAdmin={isAdmin}
          currentUid={user.uid}
          members={members}
          payments={payments}
          selectedMemberId={selectedMemberId}
          onSelectMember={setSelectedMemberId}
          onOpenProgress={(id) => {
            setSelectedMemberId(id);
            setActiveView('devotions');
          }}
        />
      )}

      {activeView === 'devotions' && (
        <DevotionsBadgesView
          isAdmin={isAdmin}
          currentUid={user.uid}
          members={members}
          selectedMemberId={selectedMemberId}
          onSelectMember={setSelectedMemberId}
        />
      )}

      {activeView === 'payments' && (
        <PaymentsView
          isAdmin={isAdmin}
          currentUid={user.uid}
          members={members}
          payments={payments}
        />
      )}

      {activeView === 'announcements' && (
        <AnnouncementsView
          isAdmin={isAdmin}
          currentUid={user.uid}
          authorName={displayName}
          announcements={announcements}
        />
      )}

      {activeView === 'chat' && (
        <ChatView
          isAdmin={isAdmin}
          currentUid={user.uid}
          senderName={displayName}
          senderRole={senderRole}
        />
      )}

      {activeView === 'calendar' && (
        <CalendarEventsView
          isAdmin={isAdmin}
          currentUid={user.uid}
          displayName={displayName}
          events={events}
        />
      )}

      {activeView === 'leadership' && <LeadershipView isAdmin={isAdmin} leaders={leaders} />}

      <NotificationsDrawer
        open={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
        isAdmin={isAdmin}
        currentUid={user.uid}
        notifications={notifications}
        pushPermission={pushPermission}
        onEnablePush={handleEnablePush}
      />

      <ProfileModal
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        isAdmin={isAdmin}
        profile={profile}
      />

      {toast && (
        <div
          role="status"
          className="fixed bottom-20 lg:bottom-6 right-4 z-50 max-w-sm bg-slate-900 text-white rounded-xl p-4 shadow-lg border border-slate-700"
        >
          <p className="text-xs font-semibold text-amber-300">Club Alert</p>
          <p className="text-sm font-semibold mt-0.5">{toast.title}</p>
          <p className="text-xs text-slate-300 mt-1 line-clamp-2">{toast.body}</p>
        </div>
      )}
    </LayoutShell>
  );
}
