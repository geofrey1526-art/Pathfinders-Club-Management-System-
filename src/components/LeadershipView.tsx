import React, { useRef, useState } from 'react';
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { Clock, Edit2, ImagePlus, Mail, Phone, Plus, Trash2, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { LeaderProfile } from '../lib/types';
import { FIELD_LIMITS, makeSafeId } from '../lib/types';
import { compressImageFile } from '../lib/imageUpload';

interface LeadershipViewProps {
  isAdmin: boolean;
  leaders: LeaderProfile[];
}

export const LeadershipView: React.FC<LeadershipViewProps> = ({ isAdmin, leaders }) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<LeaderProfile | null>(null);
  const [fullName, setFullName] = useState('');
  const [roleTitle, setRoleTitle] = useState('');
  const [department, setDepartment] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [officeHours, setOfficeHours] = useState('');
  const [bio, setBio] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [processingPhoto, setProcessingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPhotoError(null);
    setProcessingPhoto(true);
    try {
      const result = await compressImageFile(file);
      setPhotoUrl(result.dataUrl);
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Unable to upload photo.');
    } finally {
      setProcessingPhoto(false);
    }
  };

  const sorted = [...leaders].sort((a, b) => a.orderIndex - b.orderIndex);

  const openCreate = () => {
    setEditing(null);
    setFullName('');
    setRoleTitle('');
    setDepartment('Executive Leadership');
    setEmail('');
    setPhone('');
    setOfficeHours('');
    setBio('');
    setPhotoUrl('');
    setModalOpen(true);
  };

  const openEdit = (l: LeaderProfile) => {
    setEditing(l);
    setFullName(l.fullName);
    setRoleTitle(l.roleTitle);
    setDepartment(l.department);
    setEmail(l.email);
    setPhone(l.phone);
    setOfficeHours(l.officeHours);
    setBio(l.bio);
    setPhotoUrl(l.photoUrl);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !fullName.trim() || !roleTitle.trim()) return;
    setSaving(true);
    try {
      if (editing) {
        await updateDoc(doc(db, 'leadership', editing.id), {
          fullName: fullName.trim().slice(0, 100),
          roleTitle: roleTitle.trim().slice(0, 100),
          department: department.trim().slice(0, 80) || 'Leadership',
          email: email.trim().slice(0, FIELD_LIMITS.emailMax),
          phone: phone.trim().slice(0, FIELD_LIMITS.phoneMax),
          officeHours: officeHours.trim().slice(0, 100),
          bio: bio.trim().slice(0, FIELD_LIMITS.leaderBioMax),
          photoUrl: photoUrl.trim().slice(0, FIELD_LIMITS.imageDataMax),
          updatedAt: serverTimestamp(),
        });
      } else {
        const id = makeSafeId('ldr');
        await setDoc(doc(db, 'leadership', id), {
          fullName: fullName.trim().slice(0, 100),
          roleTitle: roleTitle.trim().slice(0, 100),
          department: department.trim().slice(0, 80) || 'Leadership',
          email: email.trim().slice(0, FIELD_LIMITS.emailMax),
          phone: phone.trim().slice(0, FIELD_LIMITS.phoneMax),
          officeHours: officeHours.trim().slice(0, 100),
          bio: bio.trim().slice(0, FIELD_LIMITS.leaderBioMax),
          photoUrl: photoUrl.trim().slice(0, FIELD_LIMITS.imageDataMax),
          orderIndex: leaders.length + 1,
          visibility: 'club',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setModalOpen(false);
    } catch (err) {
      handleFirestoreError(err, editing ? OperationType.UPDATE : OperationType.CREATE, 'leadership');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (leader: LeaderProfile) => {
    if (!isAdmin) return;
    if (!window.confirm(`Remove ${leader.fullName} from leadership directory?`)) return;
    try {
      await deleteDoc(doc(db, 'leadership', leader.id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `leadership/${leader.id}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Club Leadership Directory
          </h2>
          <p className="text-sm text-slate-600">
            Connect directly with your club director, honors lead, treasurer, and chaplain.
          </p>
        </div>
        {isAdmin && (
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#14532d] text-white text-xs font-medium hover:bg-[#166534] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Leader Profile
          </button>
        )}
      </div>

      {sorted.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
          <p className="font-display text-base font-semibold text-slate-900">
            No leadership profiles listed yet
          </p>
          <p className="text-xs text-slate-500">
            {isAdmin
              ? 'Add director and counselor contact profiles so families can reach leadership quickly.'
              : 'Club leader contact details will appear here once added.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {sorted.map((leader) => (
            <article
              key={leader.id}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row gap-5"
            >
              <div className="w-24 h-24 rounded-xl bg-slate-100 shrink-0 overflow-hidden flex items-center justify-center text-slate-500 font-display font-bold text-xl">
                {leader.photoUrl ? (
                  <img
                    src={leader.photoUrl}
                    alt={leader.fullName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  leader.fullName
                    .split(' ')
                    .map((n) => n[0])
                    .join('')
                    .slice(0, 2)
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs text-[#14532d] font-medium">{leader.department}</p>
                    <h3 className="font-display text-lg font-semibold text-slate-900">
                      {leader.fullName}
                    </h3>
                    <p className="text-xs text-slate-500">{leader.roleTitle}</p>
                  </div>
                  {isAdmin && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => openEdit(leader)}
                        aria-label={`Edit ${leader.fullName}`}
                        className="p-1.5 rounded text-slate-500 hover:bg-slate-100 cursor-pointer"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(leader)}
                        aria-label={`Delete ${leader.fullName}`}
                        className="p-1.5 rounded text-slate-500 hover:text-red-700 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {leader.bio && (
                  <p className="text-xs text-slate-600 leading-relaxed">{leader.bio}</p>
                )}

                <div className="pt-2 border-t border-slate-100 space-y-1.5 text-xs text-slate-700">
                  {leader.email && (
                    <a
                      href={`mailto:${leader.email}`}
                      className="flex items-center gap-2 hover:text-[#14532d]"
                    >
                      <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{leader.email}</span>
                    </a>
                  )}
                  {leader.phone && (
                    <a
                      href={`tel:${leader.phone}`}
                      className="flex items-center gap-2 hover:text-[#14532d] font-mono tabular-nums"
                    >
                      <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{leader.phone}</span>
                    </a>
                  )}
                  {leader.officeHours && (
                    <p className="flex items-center gap-2 text-slate-500">
                      <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{leader.officeHours}</span>
                    </p>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 my-8 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-slate-900">
                {editing ? 'Edit Leader Profile' : 'Add Leader Profile'}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Full Name
                  </label>
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Role Title
                  </label>
                  <input
                    required
                    value={roleTitle}
                    onChange={(e) => setRoleTitle(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Department
                  </label>
                  <input
                    required
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Phone</label>
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Office Hours
                  </label>
                  <input
                    value={officeHours}
                    onChange={(e) => setOfficeHours(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-700">
                  Portrait Photo (optional)
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoChange}
                  className="hidden"
                />
                <div className="flex items-center gap-3">
                  {photoUrl && (
                    <img
                      src={photoUrl}
                      alt="Leader preview"
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-lg object-cover object-top border border-slate-200"
                    />
                  )}
                  <button
                    type="button"
                    disabled={processingPhoto}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                  >
                    <ImagePlus className="w-4 h-4 text-[#14532d]" />
                    {processingPhoto ? 'Processing...' : photoUrl ? 'Change Photo' : 'Upload Photo'}
                  </button>
                  {photoUrl && (
                    <button
                      type="button"
                      onClick={() => setPhotoUrl('')}
                      className="text-xs text-red-700 hover:underline cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
                {photoError && <p className="text-xs text-red-700">{photoError}</p>}
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Short Bio</label>
                <textarea
                  rows={3}
                  maxLength={FIELD_LIMITS.leaderBioMax}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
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
                  disabled={saving || processingPhoto}
                  className="px-4 py-2 text-xs font-medium text-white bg-[#14532d] rounded-lg hover:bg-[#166534] disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Save Profile'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
