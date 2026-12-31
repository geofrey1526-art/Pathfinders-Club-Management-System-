import React, { useEffect, useState } from 'react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { Smartphone, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { UserProfile } from '../lib/types';
import { FIELD_LIMITS } from '../lib/types';
import { usePWAInstall } from '../lib/pwa';

interface ProfileModalProps {
  open: boolean;
  onClose: () => void;
  isAdmin: boolean;
  profile: UserProfile | null;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  open,
  onClose,
  isAdmin,
  profile,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [role, setRole] = useState<'member' | 'guardian'>(profile?.role || 'guardian');
  const [notificationsEnabled, setNotificationsEnabled] = useState(
    profile?.notificationsEnabled ?? true
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open && profile) {
      setDisplayName(profile.displayName || '');
      setPhone(profile.phone || '');
      setRole(profile.role || 'guardian');
      setNotificationsEnabled(profile.notificationsEnabled ?? true);
    }
  }, [open, profile]);

  if (!open || !profile) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateDoc(doc(db, 'users', profile.uid), {
        displayName: displayName.trim().slice(0, FIELD_LIMITS.displayNameMax) || profile.displayName,
        phone: phone.trim().slice(0, FIELD_LIMITS.phoneMax),
        role,
        notificationsEnabled,
        updatedAt: serverTimestamp(),
      });
      onClose();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${profile.uid}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-semibold text-slate-900">Account Settings</h3>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Email Address</label>
            <p className="text-sm font-mono text-slate-800">{profile.email}</p>
            <p className="text-xs text-[#14532d] mt-0.5">
              {isAdmin ? 'Administrator (Leader)' : 'Club Account'}
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Display Name</label>
            <input
              required
              maxLength={FIELD_LIMITS.displayNameMax}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Account Type</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as 'member' | 'guardian')}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="guardian">Guardian / Parent</option>
                <option value="member">Pathfinder</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Phone</label>
              <input
                maxLength={FIELD_LIMITS.phoneMax}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={notificationsEnabled}
              onChange={(e) => setNotificationsEnabled(e.target.checked)}
              className="rounded border-slate-300"
            />
            Receive club event and program alerts
          </label>

          {!isInstalled && (isInstallable || isIOS) && (
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                <Smartphone className="w-4 h-4 text-[#14532d]" />
                <span>Install on this device</span>
              </div>
              {isInstallable ? (
                <button
                  type="button"
                  onClick={install}
                  className="px-3 py-1.5 rounded-lg bg-[#14532d] text-white text-xs font-medium cursor-pointer"
                >
                  Install App
                </button>
              ) : (
                <p className="text-xs text-slate-600">
                  In Safari, tap <strong>Share</strong> and choose <strong>Add to Home Screen</strong>.
                </p>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-medium text-white bg-[#14532d] rounded-lg hover:bg-[#166534] disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Profile'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
