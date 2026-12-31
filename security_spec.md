# Security Specification — Pathfinders Club Management System

## 1. Data Invariants
1. Admin privilege is granted strictly to verified email `geofrey1526@gmail.com` (`email_verified == true`) or a UID present in `/admins/{uid}`. Clients can never write to `/admins/{uid}` or set `role: "admin"` on their user profile.
2. Each user profile `/users/{userId}` is private and readable/writable only by `userId` or an admin.
3. Registered Pathfinder records `/members/{memberId}` and their linked subcollections (`devotions`, `badges`, `progress`) are readable only by an admin or verified users whose email is listed in `linkedEmails` (bounded `<= 4`).
4. Payment records `/payments/{paymentId}` are created, updated, and deleted exclusively by admins. Read/list is restricted to admins or verified users whose email is in `linkedEmails`.
5. Badges cannot be self-awarded as `Earned`, and class progress cannot be self-marked `verifiedByAdmin: true`, by non-admin users.
6. Announcements, Events, Leadership profiles, and Notifications can only be created/updated/deleted by admins.
7. Chat channel `leaders` is strictly restricted to admins; public club channels (`general`, `parents`, `camporee`) are accessible to verified signed-in users, and message authors cannot spoof `senderUid` or `senderRole: "Admin"`.
8. All timestamps (`createdAt`, `updatedAt`) are strictly validated against `request.time`.

## 2. Adversarial "Dirty Dozen" Payloads (All Must Fail with PERMISSION_DENIED)
1. **Self-assigned Admin Role**: Non-admin creates `/users/u1` with `{ role: "admin" }`.
2. **Email Spoof Attack**: User with `email: "geofrey1526@gmail.com"` and `email_verified: false` lists `/payments`.
3. **Cross-Account Payment Read**: Non-admin queries `/payments` without filtering to their own `linkedEmails`.
4. **Unauthorized Payment Write**: Pathfinder or guardian attempts to create or edit a payment record.
5. **Self-Awarded Badge**: Non-admin updates `/members/m1/badges/b1` setting `status: "Earned"`.
6. **Self-Verified Class Progress**: Non-admin updates `/members/m1/progress/p1` setting `verifiedByAdmin: true`.
7. **Shadow Field Injection**: User creates `/chatMessages/c1` with extra ghost field `isVerified: true`.
8. **Sender UID Spoofing**: User creates `/chatMessages/c2` with `senderUid: "otherUser"` or `senderRole: "Admin"`.
9. **Private Leaders Channel Leak**: Non-admin reads or writes `/chatMessages` with `channelId: "leaders"`.
10. **Forged Timestamp**: Client creates `/members/m1/devotions/d1` with backdated `createdAt`.
11. **Oversized ID Poisoning**: Client attempts to create `/announcements/<200-char-invalid-id>`.
12. **Blanket User Profile PII Read**: Non-admin attempts `get` or `list` on `/users/otherUser`.
