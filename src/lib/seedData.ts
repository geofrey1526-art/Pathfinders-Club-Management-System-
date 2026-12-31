import { doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';

const LEADER_PORTRAITS = {
  director: '/src/assets/images/leader_director_1798669268072.jpg',
  deputy: '/src/assets/images/leader_deputy_1798669266762.jpg',
  treasurer: '/src/assets/images/leader_treasurer_1798669267970.jpg',
  chaplain: '/src/assets/images/leader_chaplain_1798669266997.jpg',
};

function offsetDate(daysFromToday: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromToday);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export async function seedClubStarterData(adminUid: string, adminName: string): Promise<boolean> {
  const sentinelRef = doc(db, 'meta', 'clubSeeded');
  try {
    const sentinelSnap = await getDoc(sentinelRef);
    if (sentinelSnap.exists()) {
      return false;
    }

    const batch = writeBatch(db);
    const now = serverTimestamp();

    // Leadership profiles (4 portraits generated specifically for this app)
    const leaders = [
      {
        id: 'leader_director',
        fullName: 'Daniel Ochieng',
        roleTitle: 'Club Director',
        department: 'Executive Leadership',
        email: 'director@pathfinders.club',
        phone: '+254 712 400 112',
        officeHours: 'Sat 14:00 – 16:30 · Sun 10:00 – 12:00',
        bio: 'Oversees club vision, annual camporee planning, parent communication, and Master Guide mentorship.',
        photoUrl: LEADER_PORTRAITS.director,
        orderIndex: 1,
      },
      {
        id: 'leader_deputy',
        fullName: 'Amara Mwangi',
        roleTitle: 'Deputy Director & Honors Lead',
        department: 'Curriculum & Badges',
        email: 'honors@pathfinders.club',
        phone: '+254 720 815 339',
        officeHours: 'Sat 13:30 – 16:00',
        bio: 'Coordinates Pathfinder progressive classes (Friend through Guide), badge workshops, and investiture reviews.',
        photoUrl: LEADER_PORTRAITS.deputy,
        orderIndex: 2,
      },
      {
        id: 'leader_treasurer',
        fullName: 'Grace Lin',
        roleTitle: 'Club Treasurer & Secretary',
        department: 'Finance & Records',
        email: 'treasurer@pathfinders.club',
        phone: '+254 733 529 884',
        officeHours: 'Wed 17:00 – 19:00 · Sat 14:00 – 15:30',
        bio: 'Manages member registration, uniform orders, camporee fee ledgers, receipts, and guardian account inquiries.',
        photoUrl: LEADER_PORTRAITS.treasurer,
        orderIndex: 3,
      },
      {
        id: 'leader_chaplain',
        fullName: 'Pastor Thomas Bennett',
        roleTitle: 'Club Chaplain & Counselor',
        department: 'Spiritual Growth',
        email: 'chaplain@pathfinders.club',
        phone: '+254 701 664 218',
        officeHours: 'Fri 16:00 – 18:00 · Sat 13:00 – 16:30',
        bio: 'Leads weekly devotional themes, family counseling, baptismal preparation, and community outreach missions.',
        photoUrl: LEADER_PORTRAITS.chaplain,
        orderIndex: 4,
      },
    ];

    leaders.forEach((l) => {
      batch.set(doc(db, 'leadership', l.id), {
        fullName: l.fullName,
        roleTitle: l.roleTitle,
        department: l.department,
        email: l.email,
        phone: l.phone,
        officeHours: l.officeHours,
        bio: l.bio,
        photoUrl: l.photoUrl,
        orderIndex: l.orderIndex,
        visibility: 'club',
        createdAt: now,
        updatedAt: now,
      });
    });

    // Starter members (3 realistic records)
    const members = [
      {
        id: 'mem_elijah_k',
        fullName: 'Elijah Kamau',
        classLevel: 'Explorer',
        unitName: 'Orion Unit',
        dateOfBirth: '2013-05-14',
        guardianName: 'Sarah Kamau',
        guardianPhone: '+254 711 234 567',
        guardianEmail: 'sarah.kamau@example.com',
        pathfinderEmail: 'elijah.kamau@example.com',
        linkedEmails: ['sarah.kamau@example.com', 'elijah.kamau@example.com'],
        active: true,
        joinedDate: offsetDate(-210),
        emergencyNotes: 'Mild peanut allergy; carries inhaler for trail hikes.',
      },
      {
        id: 'mem_nadia_o',
        fullName: 'Nadia Otieno',
        classLevel: 'Ranger',
        unitName: 'Cedar Unit',
        dateOfBirth: '2012-09-22',
        guardianName: 'David Otieno',
        guardianPhone: '+254 722 987 654',
        guardianEmail: 'david.otieno@example.com',
        pathfinderEmail: 'nadia.otieno@example.com',
        linkedEmails: ['david.otieno@example.com', 'nadia.otieno@example.com'],
        active: true,
        joinedDate: offsetDate(-340),
        emergencyNotes: 'None listed.',
      },
      {
        id: 'mem_sam_m',
        fullName: 'Samuel Mbeki',
        classLevel: 'Friend',
        unitName: 'Falcon Unit',
        dateOfBirth: '2015-02-08',
        guardianName: 'Miriam Mbeki',
        guardianPhone: '+254 734 112 908',
        guardianEmail: 'miriam.mbeki@example.com',
        pathfinderEmail: '',
        linkedEmails: ['miriam.mbeki@example.com'],
        active: true,
        joinedDate: offsetDate(-95),
        emergencyNotes: 'Parent pick-up only after Sunday club meetings.',
      },
    ];

    members.forEach((m) => {
      batch.set(doc(db, 'members', m.id), {
        ...m,
        createdByUid: adminUid,
        createdAt: now,
        updatedAt: now,
      });
    });

    // Subcollection starter progress, badges & devotion for Elijah
    batch.set(doc(db, 'members', 'mem_elijah_k', 'devotions', 'dev_elijah_1'), {
      memberId: 'mem_elijah_k',
      devotionDate: offsetDate(0),
      scripture: 'Psalm 119:105',
      reflection: 'Learning to trust steady steps even when the path ahead feels unfamiliar.',
      completed: true,
      authorUid: adminUid,
      createdAt: now,
      updatedAt: now,
    });
    batch.set(doc(db, 'members', 'mem_elijah_k', 'devotions', 'dev_elijah_2'), {
      memberId: 'mem_elijah_k',
      devotionDate: offsetDate(-1),
      scripture: 'Joshua 1:9',
      reflection: 'Practiced courage while leading our unit flag ceremony during club drill.',
      completed: true,
      authorUid: adminUid,
      createdAt: now,
      updatedAt: now,
    });
    batch.set(doc(db, 'members', 'mem_elijah_k', 'badges', 'bdg_elijah_camping'), {
      memberId: 'mem_elijah_k',
      badgeName: 'Camping Skills II',
      category: 'Outdoor Industries',
      status: 'In Progress',
      requirementsDone: 7,
      requirementsTotal: 10,
      notes: 'Tent pitching and camp safety check passed; knot tying test next Sabbath afternoon.',
      updatedByUid: adminUid,
      createdAt: now,
      updatedAt: now,
    });
    batch.set(doc(db, 'members', 'mem_elijah_k', 'badges', 'bdg_elijah_firstaid'), {
      memberId: 'mem_elijah_k',
      badgeName: 'First Aid — Basic',
      category: 'Health & Science',
      status: 'Earned',
      requirementsDone: 8,
      requirementsTotal: 8,
      notes: 'Completed practical bandage & sprain evaluation with full marks.',
      updatedByUid: adminUid,
      createdAt: now,
      updatedAt: now,
    });
    batch.set(doc(db, 'members', 'mem_elijah_k', 'progress', 'prg_elijah_1'), {
      memberId: 'mem_elijah_k',
      classLevel: 'Explorer',
      trackName: 'Spiritual Discovery',
      requirementTitle: 'Read the Gospel of John and summarize two favorite chapters',
      completed: true,
      verifiedByAdmin: true,
      notes: 'Reviewed during club check-in.',
      createdAt: now,
      updatedAt: now,
    });
    batch.set(doc(db, 'members', 'mem_elijah_k', 'progress', 'prg_elijah_2'), {
      memberId: 'mem_elijah_k',
      classLevel: 'Explorer',
      trackName: 'Outdoor Living',
      requirementTitle: 'Complete a 5 km nature hike and identify 6 local trees',
      completed: false,
      verifiedByAdmin: false,
      notes: 'Scheduled for next trail day.',
      createdAt: now,
      updatedAt: now,
    });

    // Starter payments
    const payments = [
      {
        id: 'pay_seed_1',
        memberId: 'mem_elijah_k',
        memberName: 'Elijah Kamau',
        linkedEmails: ['sarah.kamau@example.com', 'elijah.kamau@example.com'],
        amount: 50000,
        currency: 'TZS',
        category: 'Annual Dues',
        method: 'Mobile Money',
        status: 'Paid',
        receiptNumber: 'PF-2026-101',
        paymentDate: offsetDate(-32),
        notes: 'Full 2026 club registration dues received.',
      },
      {
        id: 'pay_seed_2',
        memberId: 'mem_nadia_o',
        memberName: 'Nadia Otieno',
        linkedEmails: ['david.otieno@example.com', 'nadia.otieno@example.com'],
        amount: 120000,
        currency: 'TZS',
        category: 'Camporee',
        method: 'Bank Transfer',
        status: 'Partial',
        receiptNumber: 'PF-2026-102',
        paymentDate: offsetDate(-12),
        notes: 'First installment for Lakeview District Camporee.',
      },
      {
        id: 'pay_seed_3',
        memberId: 'mem_sam_m',
        memberName: 'Samuel Mbeki',
        linkedEmails: ['miriam.mbeki@example.com'],
        amount: 75000,
        currency: 'TZS',
        category: 'Uniform',
        method: 'Cash',
        status: 'Pending',
        receiptNumber: 'PF-2026-103',
        paymentDate: offsetDate(-2),
        notes: 'Full Class A sash, scarf, and slide order reserved.',
      },
    ];

    payments.forEach((p) => {
      batch.set(doc(db, 'payments', p.id), {
        ...p,
        recordedByUid: adminUid,
        createdAt: now,
        updatedAt: now,
      });
    });

    // Announcements
    batch.set(doc(db, 'announcements', 'ann_seed_1'), {
      title: 'District Camporee Packing Checklist & Departure',
      body: 'Please bring your complete Field Uniform, sleeping bag, canteen, flashlight, and personal devotion booklet. Check-in starts promptly at 06:30 at the Main Courtyard.',
      category: 'Event',
      pinned: true,
      published: true,
      authorUid: adminUid,
      authorName: adminName,
      createdAt: now,
      updatedAt: now,
    });
    batch.set(doc(db, 'announcements', 'ann_seed_2'), {
      title: 'Weekly Honor Sign-Off & Badge Review',
      body: 'Pathfinders completing Camping Skills II, First Aid, or Knot Tying should upload notes in their Badges section and bring signed logbooks this weekend.',
      category: 'General',
      pinned: false,
      published: true,
      authorUid: adminUid,
      authorName: adminName,
      createdAt: now,
      updatedAt: now,
    });

    // Events
    const events = [
      {
        id: 'evt_seed_1',
        title: 'Sabbath Club Meeting & Marching Drill',
        description: 'Opening ceremony, unit devotional reflections, and progressive class workshops.',
        category: 'Meeting',
        eventDate: offsetDate(3),
        startTime: '14:00',
        endTime: '16:30',
        location: 'Fellowship Hall & Lawn',
        notifyEnabled: true,
      },
      {
        id: 'evt_seed_2',
        title: 'Pine Lake District Camporee',
        description: 'Three-day outdoor expedition featuring shelter building, campfire worship, and honor labs.',
        category: 'Camporee',
        eventDate: offsetDate(14),
        startTime: '06:30',
        endTime: '17:00',
        location: 'Pine Lake Youth Grounds',
        notifyEnabled: true,
      },
      {
        id: 'evt_seed_3',
        title: 'Community Park Cleanup Service Day',
        description: 'Service project earning credit toward Serving Others track. Gloves and water provided.',
        category: 'Service',
        eventDate: offsetDate(22),
        startTime: '08:30',
        endTime: '12:00',
        location: 'Cedar Ridge Park',
        notifyEnabled: true,
      },
      {
        id: 'evt_seed_4',
        title: 'Annual Investiture Ceremony',
        description: 'Celebrating completed classes, daily devotion streaks, and newly earned Pathfinder honors.',
        category: 'Investiture',
        eventDate: offsetDate(36),
        startTime: '15:00',
        endTime: '17:30',
        location: 'Main Sanctuary',
        notifyEnabled: true,
      },
    ];

    events.forEach((e) => {
      batch.set(doc(db, 'events', e.id), {
        ...e,
        visibility: 'club',
        createdByUid: adminUid,
        createdAt: now,
        updatedAt: now,
      });
    });

    // Chat welcome message
    batch.set(doc(db, 'chatMessages', 'msg_seed_welcome'), {
      channelId: 'general',
      senderUid: adminUid,
      senderName: adminName,
      senderRole: 'Admin',
      text: 'Welcome to the Pathfinders Club chat! Use this space for weekly program questions, uniform swaps, and encouraging each other in daily devotions.',
      createdAt: now,
    });

    // Notification
    batch.set(doc(db, 'notifications', 'ntf_seed_1'), {
      title: 'Camporee Registration Reminder',
      body: 'District Camporee begins in two weeks. Check the Calendar tab for departure times and RSVP.',
      type: 'event',
      eventDate: offsetDate(14),
      targetScope: 'all',
      targetEmails: [],
      createdByUid: adminUid,
      createdAt: now,
    });

    // Sentinel doc to prevent re-seeding
    batch.set(sentinelRef, {
      seeded: true,
      seededByUid: adminUid,
      seededAt: now,
    });

    await batch.commit();
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'meta/clubSeeded');
  }
}
