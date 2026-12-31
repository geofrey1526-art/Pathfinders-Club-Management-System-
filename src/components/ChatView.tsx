import React, { useEffect, useRef, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { ImagePlus, Lock, Send, Trash2, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { ChatChannelId, ChatMessage } from '../lib/types';
import { FIELD_LIMITS, makeSafeId } from '../lib/types';
import { compressImageFile } from '../lib/imageUpload';
import { ImageLightbox } from './ImageLightbox';

interface ChatViewProps {
  isAdmin: boolean;
  currentUid: string;
  senderName: string;
  senderRole: 'Admin' | 'Pathfinder' | 'Guardian';
}

const CHANNELS: { id: ChatChannelId; label: string; desc: string; adminOnly?: boolean }[] = [
  { id: 'general', label: 'General Club', desc: 'Open chat for Pathfinders, guardians, and leaders' },
  { id: 'parents', label: 'Parents & Guardians', desc: 'Uniform swaps, transport, and family questions' },
  { id: 'camporee', label: 'Camporee Planning', desc: 'Packing checklists, tents, and trail updates' },
  { id: 'leaders', label: 'Leadership Room', desc: 'Private coordination channel for club admins', adminOnly: true },
];

export const ChatView: React.FC<ChatViewProps> = ({
  isAdmin,
  currentUid,
  senderName,
  senderRole,
}) => {
  const [channelId, setChannelId] = useState<ChatChannelId>('general');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [imageData, setImageData] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [processingImage, setProcessingImage] = useState(false);
  const [lightboxSrc, setLightboxSrc] = useState<{ src: string; alt: string } | null>(null);
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const visibleChannels = CHANNELS.filter((c) => !c.adminOnly || isAdmin);
  const activeChannel = visibleChannels.find((c) => c.id === channelId) || visibleChannels[0];

  useEffect(() => {
    const q = query(
      collection(db, 'chatMessages'),
      where('channelId', '==', channelId),
      limit(120)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ChatMessage, 'id'>) }))
          .sort((a, b) => {
            const ta = a.createdAt?.toMillis ? a.createdAt.toMillis() : Date.now();
            const tb = b.createdAt?.toMillis ? b.createdAt.toMillis() : Date.now();
            return ta - tb;
          });
        setMessages(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'chatMessages')
    );
    return unsub;
  }, [channelId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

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

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim().slice(0, FIELD_LIMITS.chatTextMax);
    if (!text && !imageData) return;
    setSending(true);
    try {
      const id = makeSafeId('msg');
      const payload: Record<string, unknown> = {
        channelId,
        senderUid: currentUid,
        senderName: senderName.slice(0, FIELD_LIMITS.displayNameMax) || 'Member',
        senderRole,
        text,
        createdAt: serverTimestamp(),
      };
      if (imageData) {
        payload.imageData = imageData;
      }
      await setDoc(doc(db, 'chatMessages', id), payload);
      setDraft('');
      setImageData(null);
      setImageError(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'chatMessages');
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async (msg: ChatMessage) => {
    try {
      await deleteDoc(doc(db, 'chatMessages', msg.id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `chatMessages/${msg.id}`);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          Club Chat
        </h2>
        <p className="text-sm text-slate-600">
          Live messaging and photo sharing across club members, guardians, and leadership.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[520px] max-h-[72vh]">
        {/* Channels Sidebar */}
        <div className="md:col-span-4 lg:col-span-3 border-b md:border-b-0 md:border-r border-slate-200 p-3 flex md:flex-col gap-1 overflow-x-auto">
          {visibleChannels.map((ch) => {
            const active = ch.id === channelId;
            return (
              <button
                key={ch.id}
                onClick={() => setChannelId(ch.id)}
                className={`text-left px-3 py-2.5 rounded-lg transition-colors shrink-0 md:w-full cursor-pointer ${
                  active
                    ? 'bg-[#14532d] text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <div className="flex items-center gap-2 text-sm font-medium whitespace-nowrap">
                  {ch.adminOnly && <Lock className="w-3.5 h-3.5 shrink-0" />}
                  <span>{ch.label}</span>
                </div>
                <p
                  className={`hidden md:block text-xs mt-0.5 line-clamp-1 ${
                    active ? 'text-emerald-100' : 'text-slate-500'
                  }`}
                >
                  {ch.desc}
                </p>
              </button>
            );
          })}
        </div>

        {/* Message Pane */}
        <div className="md:col-span-8 lg:col-span-9 flex flex-col min-h-[400px] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200">
            <h3 className="font-display text-sm font-semibold text-slate-900">
              {activeChannel.label}
            </h3>
            <p className="text-xs text-slate-500">{activeChannel.desc}</p>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {messages.length === 0 ? (
              <div className="h-full flex items-center justify-center text-center text-sm text-slate-500 py-12">
                No messages yet in {activeChannel.label}. Start the conversation or share a photo below.
              </div>
            ) : (
              messages.map((msg) => {
                const isMine = msg.senderUid === currentUid;
                const timeStr = msg.createdAt?.toDate
                  ? msg.createdAt.toDate().toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : '';
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                  >
                    <div className="flex items-center gap-2 text-[11px] text-slate-500 mb-1 px-1">
                      <span className="font-medium text-slate-700">{msg.senderName}</span>
                      <span aria-hidden="true">·</span>
                      <span>{msg.senderRole}</span>
                      {timeStr && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{timeStr}</span>
                        </>
                      )}
                    </div>
                    <div className="group flex items-center gap-1.5 max-w-[85%] sm:max-w-[75%]">
                      {isMine && (
                        <button
                          onClick={() => handleDelete(msg)}
                          aria-label="Delete message"
                          className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-red-700 transition-opacity cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <div
                        className={`rounded-xl overflow-hidden text-sm leading-relaxed break-words ${
                          isMine
                            ? 'bg-[#14532d] text-white'
                            : 'bg-slate-100 text-slate-900'
                        }`}
                      >
                        {msg.imageData && (
                          <button
                            type="button"
                            onClick={() =>
                              setLightboxSrc({
                                src: msg.imageData!,
                                alt: msg.text || `Photo shared by ${msg.senderName}`,
                              })
                            }
                            className="block w-full cursor-pointer hover:opacity-95 transition-opacity"
                          >
                            <img
                              src={msg.imageData}
                              alt={msg.text || `Photo shared by ${msg.senderName}`}
                              referrerPolicy="no-referrer"
                              className="w-full max-w-[340px] max-h-[260px] object-cover"
                            />
                          </button>
                        )}
                        {msg.text && <p className="px-4 py-2.5">{msg.text}</p>}
                      </div>
                      {!isMine && isAdmin && (
                        <button
                          onClick={() => handleDelete(msg)}
                          aria-label="Moderate message"
                          className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-red-700 transition-opacity cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={bottomRef} />
          </div>

          {/* Pending Photo Preview & Error */}
          {(imageData || imageError) && (
            <div className="px-3.5 pt-3 border-t border-slate-100 bg-slate-50 flex items-center gap-3">
              {imageData && (
                <div className="relative inline-block">
                  <img
                    src={imageData}
                    alt="Ready to post"
                    className="h-16 w-20 object-cover rounded-lg border border-slate-200"
                  />
                  <button
                    type="button"
                    aria-label="Remove attached photo"
                    onClick={() => setImageData(null)}
                    className="absolute -top-1.5 -right-1.5 p-0.5 rounded-full bg-slate-900 text-white hover:bg-red-700 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}
              {imageError && <p className="text-xs text-red-700">{imageError}</p>}
            </div>
          )}

          <form
            onSubmit={handleSend}
            className="p-3.5 border-t border-slate-200 flex items-center gap-2 bg-white"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              disabled={processingImage || sending}
              onClick={() => fileInputRef.current?.click()}
              aria-label="Attach picture"
              title="Post a picture"
              className="p-2.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 hover:text-[#14532d] disabled:opacity-50 shrink-0 cursor-pointer"
            >
              <ImagePlus className="w-4 h-4" />
            </button>
            <input
              type="text"
              maxLength={FIELD_LIMITS.chatTextMax}
              placeholder={
                processingImage
                  ? 'Preparing picture...'
                  : imageData
                    ? 'Add a caption (optional)...'
                    : `Message ${activeChannel.label}...`
              }
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              className="flex-1 min-w-0 px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:border-[#14532d]"
            />
            <button
              type="submit"
              disabled={sending || processingImage || (!draft.trim() && !imageData)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#14532d] text-white text-xs font-medium hover:bg-[#166534] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Send</span>
            </button>
          </form>
        </div>
      </div>

      <ImageLightbox
        src={lightboxSrc?.src || null}
        alt={lightboxSrc?.alt}
        onClose={() => setLightboxSrc(null)}
      />
    </div>
  );
};
