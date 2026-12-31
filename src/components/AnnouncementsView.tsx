import React, { useRef, useState } from 'react';
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { ImagePlus, Pin, Plus, Trash2, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { Announcement, AnnouncementCategory } from '../lib/types';
import { ANNOUNCEMENT_CATEGORIES, FIELD_LIMITS, makeSafeId } from '../lib/types';
import { compressImageFile } from '../lib/imageUpload';
import { ImageLightbox } from './ImageLightbox';

interface AnnouncementsViewProps {
  isAdmin: boolean;
  currentUid: string;
  authorName: string;
  announcements: Announcement[];
}

export const AnnouncementsView: React.FC<AnnouncementsViewProps> = ({
  isAdmin,
  currentUid,
  authorName,
  announcements,
}) => {
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState<AnnouncementCategory>('General');
  const [pinned, setPinned] = useState(false);
  const [sendAlert, setSendAlert] = useState(true);
  const [imageData, setImageData] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [processingImage, setProcessingImage] = useState(false);
  const [lightboxSrc, setLightboxSrc] = useState<{ src: string; alt: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const visible = announcements
    .filter((a) => (categoryFilter === 'All' ? true : a.category === categoryFilter))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned));

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImageError(null);
    setProcessingImage(true);
    try {
      const result = await compressImageFile(file);
      setImageData(result.dataUrl);
    } catch (err) {
      setImageError(err instanceof Error ? err.message : 'Unable to attach picture.');
    } finally {
      setProcessingImage(false);
    }
  };

  const resetForm = () => {
    setTitle('');
    setBody('');
    setCategory('General');
    setPinned(false);
    setImageData(null);
    setImageError(null);
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !title.trim() || !body.trim()) return;
    setSaving(true);
    try {
      const id = makeSafeId('ann');
      const payload: Record<string, unknown> = {
        title: title.trim().slice(0, FIELD_LIMITS.announcementTitleMax),
        body: body.trim().slice(0, FIELD_LIMITS.announcementBodyMax),
        category,
        pinned,
        published: true,
        authorUid: currentUid,
        authorName: authorName.slice(0, FIELD_LIMITS.displayNameMax) || 'Club Leader',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (imageData) {
        payload.imageData = imageData;
      }
      await setDoc(doc(db, 'announcements', id), payload);

      if (sendAlert) {
        const notifId = makeSafeId('ntf');
        await setDoc(doc(db, 'notifications', notifId), {
          title: title.trim().slice(0, FIELD_LIMITS.notificationTitleMax),
          body: body.trim().slice(0, FIELD_LIMITS.notificationBodyMax),
          type: 'announcement',
          eventDate: '',
          targetScope: 'all',
          targetEmails: [],
          createdByUid: currentUid,
          createdAt: serverTimestamp(),
        });
      }

      resetForm();
      setModalOpen(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'announcements');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePin = async (item: Announcement) => {
    if (!isAdmin) return;
    try {
      await updateDoc(doc(db, 'announcements', item.id), {
        pinned: !item.pinned,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `announcements/${item.id}`);
    }
  };

  const handleDelete = async (item: Announcement) => {
    if (!isAdmin) return;
    if (!window.confirm(`Delete "${item.title}"?`)) return;
    try {
      await deleteDoc(doc(db, 'announcements', item.id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `announcements/${item.id}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Club Announcements
          </h2>
          <p className="text-sm text-slate-600">
            Every published notice and photo is broadcast live to all Pathfinders and guardians.
          </p>
        </div>
        {isAdmin && (
          <button
            onClick={() => {
              resetForm();
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#14532d] text-white text-xs font-medium hover:bg-[#166534] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Publish Announcement
          </button>
        )}
      </div>

      <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto max-w-full">
        {['All', ...ANNOUNCEMENT_CATEGORIES].map((cat) => (
          <button
            key={cat}
            onClick={() => setCategoryFilter(cat)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              categoryFilter === cat ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
          <p className="font-display text-base font-semibold text-slate-900">
            No announcements here yet
          </p>
          <p className="text-xs text-slate-500">
            {isAdmin
              ? 'Click "Publish Announcement" to share updates and pictures with everyone.'
              : 'Notices published by club leadership will appear here automatically.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {visible.map((item) => (
            <article
              key={item.id}
              className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-3"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span
                      className={
                        item.category === 'Urgent'
                          ? 'text-red-700 font-medium'
                          : 'text-[#14532d] font-medium'
                      }
                    >
                      {item.category}
                    </span>
                    {item.pinned && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#b45309] font-medium">Pinned</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>Posted by {item.authorName}</span>
                  </div>
                  <h3 className="font-display text-lg font-semibold text-slate-900">
                    {item.title}
                  </h3>
                </div>

                {isAdmin && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => handleTogglePin(item)}
                      aria-label={item.pinned ? 'Unpin announcement' : 'Pin announcement'}
                      className={`p-2 rounded-lg transition-colors cursor-pointer ${
                        item.pinned
                          ? 'text-[#b45309] bg-amber-50'
                          : 'text-slate-500 hover:bg-slate-100'
                      }`}
                    >
                      <Pin className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(item)}
                      aria-label="Delete announcement"
                      className="p-2 rounded-lg text-slate-500 hover:text-red-700 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                {item.body}
              </p>

              {item.imageData && (
                <button
                  type="button"
                  onClick={() => setLightboxSrc({ src: item.imageData!, alt: item.title })}
                  className="block rounded-lg overflow-hidden border border-slate-200 max-w-2xl hover:opacity-95 transition-opacity cursor-pointer"
                >
                  <img
                    src={item.imageData}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    className="w-full max-h-[380px] object-cover"
                  />
                </button>
              )}
            </article>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 my-8 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-slate-900">
                Publish Announcement
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handlePublish} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Title</label>
                <input
                  required
                  maxLength={FIELD_LIMITS.announcementTitleMax}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as AnnouncementCategory)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {ANNOUNCEMENT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Message</label>
                <textarea
                  required
                  rows={4}
                  maxLength={FIELD_LIMITS.announcementBodyMax}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              {/* Optional Picture Attachment */}
              <div className="space-y-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={processingImage}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                  >
                    <ImagePlus className="w-4 h-4 text-[#14532d]" />
                    {processingImage ? 'Preparing photo...' : imageData ? 'Change Picture' : 'Attach Picture'}
                  </button>
                  {imageData && (
                    <button
                      type="button"
                      onClick={() => setImageData(null)}
                      className="text-xs text-red-700 hover:underline cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
                {imageError && <p className="text-xs text-red-700">{imageError}</p>}
                {imageData && (
                  <div className="rounded-lg overflow-hidden border border-slate-200 max-h-48">
                    <img
                      src={imageData}
                      alt="Announcement preview"
                      className="w-full h-44 object-cover"
                    />
                  </div>
                )}
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-4 text-xs text-slate-700">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pinned}
                    onChange={(e) => setPinned(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  Pin to top
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sendAlert}
                    onChange={(e) => setSendAlert(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  Send push notification to all users
                </label>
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
                  disabled={saving || processingImage}
                  className="px-4 py-2 text-xs font-medium text-white bg-[#14532d] rounded-lg hover:bg-[#166534] disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Publishing...' : 'Publish Now'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ImageLightbox
        src={lightboxSrc?.src || null}
        alt={lightboxSrc?.alt}
        onClose={() => setLightboxSrc(null)}
      />
    </div>
  );
};
