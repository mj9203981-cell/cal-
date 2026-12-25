import { FormEvent, useState } from 'react';
import { ArrowRight, CalendarHeart, Heart, Pencil, Pin, Plus, Trash2, X } from 'lucide-react';
import {
  SpecialDay,
  SpecialDayCategory,
  calculateDaysTogether,
  formatReadableDate,
  getSpecialDayStatus,
} from '../utils/coupleLogic';
import type { CoupleRoom } from '../services/vaultService';
import type { ChatMessage } from '../utils/chatLogic';
import { getLocalDateKey } from '../utils/momentsLogic';

interface HomeDashboardProps {
  room: CoupleRoom;
  displayName: string;
  specialDays: SpecialDay[];
  memoriesCount: number;
  momentsCount: number;
  messages: ChatMessage[];
  onUpdateAnniversary: (isoDate: string) => Promise<void>;
  onUpdatePinnedNote: (text: string) => Promise<void>;
  onSaveSpecialDay: (day: SpecialDay) => Promise<void>;
  onDeleteSpecialDay: (id: string) => Promise<void>;
  onNavigateTab: (tab: 'home' | 'memories' | 'moments' | 'chat') => void;
}

const CATEGORIES: SpecialDayCategory[] = ['Anniversary', 'First Met', 'Trip', 'Birthday', 'Other'];

export function HomeDashboard({
  room,
  displayName,
  specialDays,
  memoriesCount,
  momentsCount,
  messages,
  onUpdateAnniversary,
  onUpdatePinnedNote,
  onSaveSpecialDay,
  onDeleteSpecialDay,
  onNavigateTab,
}: HomeDashboardProps) {
  // Anniversary editor sheet
  const [editingAnniv, setEditingAnniv] = useState(false);
  const [annivDraft, setAnnivDraft] = useState(room.anniversaryDate);

  // Pinned love note inline edit
  const [editingNote, setEditingNote] = useState(false);
  const [noteDraft, setNoteDraft] = useState(room.pinnedNote?.text || '');

  // Special day add/edit modal sheet
  const [dayModalOpen, setDayModalOpen] = useState(false);
  const [editingDayId, setEditingDayId] = useState<string | null>(null);
  const [dayTitle, setDayTitle] = useState('');
  const [dayDate, setDayDate] = useState('');
  const [dayCategory, setDayCategory] = useState<SpecialDayCategory>('Anniversary');
  const [dayNote, setDayNote] = useState('');
  const [dayRecurring, setDayRecurring] = useState(false);

  const [savingAnniv, setSavingAnniv] = useState(false);
  const [savingNote, setSavingNote] = useState(false);
  const [savingDay, setSavingDay] = useState(false);
  const [formError, setFormError] = useState('');

  const daysTogether = calculateDaysTogether(room.anniversaryDate);
  const latestMessage = messages[messages.length - 1];

  const sortedDays = [...specialDays].sort((a, b) => {
    const sa = getSpecialDayStatus(a.date, a.recurringAnnual);
    const sb = getSpecialDayStatus(b.date, b.recurringAnnual);
    if (sa.isUpcoming !== sb.isUpcoming) return sa.isUpcoming ? -1 : 1;
    return sa.days - sb.days;
  });

  const openAddDay = () => {
    setFormError('');
    setEditingDayId(null);
    setDayTitle('');
    setDayDate(getLocalDateKey());
    setDayCategory('Trip');
    setDayNote('');
    setDayRecurring(false);
    setDayModalOpen(true);
  };

  const openEditDay = (day: SpecialDay) => {
    setFormError('');
    setEditingDayId(day.id);
    setDayTitle(day.title);
    setDayDate(day.date);
    setDayCategory(day.category);
    setDayNote(day.note);
    setDayRecurring(day.recurringAnnual);
    setDayModalOpen(true);
  };

  const handleSaveAnniv = async (e: FormEvent) => {
    e.preventDefault();
    if (!annivDraft || savingAnniv) return;
    setFormError('');
    setSavingAnniv(true);
    try {
      await onUpdateAnniversary(annivDraft);
      setEditingAnniv(false);
    } catch (err) {
      setFormError((err as Error)?.message || 'Could not update anniversary date.');
    } finally {
      setSavingAnniv(false);
    }
  };

  const handleSaveNote = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = noteDraft.trim();
    if (!trimmed) {
      setFormError('Write a short love note before pinning.');
      return;
    }
    if (savingNote) return;
    setFormError('');
    setSavingNote(true);
    try {
      await onUpdatePinnedNote(trimmed);
      setEditingNote(false);
    } catch (err) {
      setFormError((err as Error)?.message || 'Could not save pinned note.');
    } finally {
      setSavingNote(false);
    }
  };

  const handleSaveDay = async (e: FormEvent) => {
    e.preventDefault();
    if (!dayTitle.trim() || !dayDate || savingDay) return;
    setFormError('');
    setSavingDay(true);
    try {
      await onSaveSpecialDay({
        id: editingDayId || `sd-${Date.now()}`,
        title: dayTitle.trim(),
        date: dayDate,
        category: dayCategory,
        note: dayNote.trim(),
        recurringAnnual: dayRecurring,
        createdBy: displayName,
      });
      setDayModalOpen(false);
    } catch (err) {
      setFormError((err as Error)?.message || 'Could not save special day.');
    } finally {
      setSavingDay(false);
    }
  };

  return (
    <div className="space-y-4 px-4 pb-6 pt-4">
      {/* 1. Hero Days Counter Card ("Between" style) */}
      <section className="rounded-3xl border border-[#F472B6]/35 bg-gradient-to-br from-[#4F2039]/60 via-[#1E1926] to-[#1E1926] p-5 shadow-[0_12px_32px_rgba(8,4,14,0.45)]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F7B3D1]">
              <Heart className="h-3.5 w-3.5 fill-[#F472B6] text-[#F472B6]" />
              Together for
            </p>
            <h2
              className="mt-1 font-display text-[2.75rem] font-semibold leading-none tracking-tight text-[#FFF1F2] tabular-nums"
              data-testid="days-together-hero"
            >
              {daysTogether} {daysTogether === 1 ? 'Day' : 'Days'}
            </h2>
            <p className="mt-2 text-xs text-[#D8C7D1]">
              Since {formatReadableDate(room.anniversaryDate)}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setFormError('');
              setAnnivDraft(room.anniversaryDate);
              setEditingAnniv(true);
            }}
            aria-label="Edit anniversary date"
            className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-[#544249] bg-[#282133]/80 px-3 text-xs font-medium text-[#FFF1F2] transition-colors hover:bg-[#4F2039]"
          >
            <Pencil className="h-3.5 w-3.5 text-[#F472B6]" />
            Edit
          </button>
        </div>

        <div className="mt-4 flex items-center gap-3 border-t border-[#FFF1F2]/10 pt-3.5 text-xs text-[#D8C7D1] tabular-nums">
          <button
            type="button"
            onClick={() => onNavigateTab('memories')}
            className="min-h-[44px] cursor-pointer hover:text-[#F7B3D1]"
          >
            <span className="font-mono font-semibold text-[#FFF1F2]">{memoriesCount}</span>{' '}
            {memoriesCount === 1 ? 'photo' : 'photos'}
          </button>
          <span className="text-[#544249]" aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => onNavigateTab('moments')}
            className="min-h-[44px] cursor-pointer hover:text-[#F7B3D1]"
          >
            <span className="font-mono font-semibold text-[#FFF1F2]">{momentsCount}</span>{' '}
            {momentsCount === 1 ? 'moment' : 'moments'}
          </button>
          <span className="text-[#544249]" aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => onNavigateTab('chat')}
            className="min-h-[44px] cursor-pointer hover:text-[#F7B3D1]"
          >
            <span className="font-mono font-semibold text-[#FFF1F2]">{messages.length}</span>{' '}
            {messages.length === 1 ? 'message' : 'messages'}
          </button>
        </div>
      </section>

      {/* 2. Pinned Love Note Sticky Card */}
      <section className="rounded-3xl border border-[#F472B6]/30 bg-[#2B2133] p-4 shadow-[0_8px_24px_rgba(8,4,14,0.35)]">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F7B3D1]">
            <Pin className="h-3.5 w-3.5 text-[#F472B6]" />
            Pinned Love Note
          </div>
          {!editingNote && (
            <button
              type="button"
              onClick={() => {
                setFormError('');
                setNoteDraft(room.pinnedNote?.text || '');
                setEditingNote(true);
              }}
              className="min-h-[36px] cursor-pointer px-2 text-xs font-medium text-[#F472B6] hover:text-[#F7B3D1]"
            >
              Edit note
            </button>
          )}
        </div>

        {editingNote ? (
          <form onSubmit={(e) => void handleSaveNote(e)} className="mt-2.5 space-y-2.5">
            <textarea
              rows={3}
              maxLength={280}
              value={noteDraft}
              disabled={savingNote}
              onChange={(e) => setNoteDraft(e.target.value)}
              placeholder="Write a sweet note to pin for your partner..."
              aria-label="Pinned love note text"
              className="w-full resize-none rounded-xl border border-[#544249] bg-[#141118]/70 px-3.5 py-2.5 text-sm leading-relaxed text-[#FFF1F2] placeholder:text-[#D8C7D1]/50 focus:border-[#F472B6] focus:outline-none disabled:opacity-60"
            />
            {formError && (
              <p className="text-xs font-medium text-[#F87171]" role="alert">
                {formError}
              </p>
            )}
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={savingNote}
                className="min-h-[42px] flex-1 cursor-pointer rounded-full bg-[#F472B6] text-xs font-semibold text-[#3D0026] hover:bg-[#F7B3D1] disabled:opacity-60"
              >
                {savingNote ? 'Saving...' : 'Pin Note'}
              </button>
              <button
                type="button"
                disabled={savingNote}
                onClick={() => {
                  setFormError('');
                  setEditingNote(false);
                }}
                className="min-h-[42px] cursor-pointer rounded-full border border-[#544249] px-4 text-xs font-medium text-[#D8C7D1] disabled:opacity-60"
              >
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <>
            <p
              className="mt-2 text-[15px] leading-relaxed text-[#FFF1F2]"
              data-testid="pinned-love-note-text"
            >
              {room.pinnedNote?.text || 'Leave a sweet sticky note here for your partner.'}
            </p>
            {room.pinnedNote?.authorName && (
              <p className="mt-2 font-mono text-[11px] text-[#D8C7D1]/80 tabular-nums">
                From {room.pinnedNote.authorName}
              </p>
            )}
          </>
        )}
      </section>

      {/* 3. Anniversaries & Special Days Tracker */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CalendarHeart className="h-4.5 w-4.5 text-[#F472B6]" />
            <h3 className="font-display text-[22px] font-semibold leading-tight text-[#FFF1F2]">
              Special Days
            </h3>
          </div>
          <button
            type="button"
            onClick={openAddDay}
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-1 rounded-full bg-[#4F2039] px-3.5 text-xs font-semibold text-[#FFECF2] transition-colors hover:bg-[#612746]"
          >
            <Plus className="h-3.5 w-3.5 text-[#F472B6]" />
            Add day
          </button>
        </div>

        {sortedDays.length === 0 ? (
          <div className="rounded-2xl border border-[#3D2C33] bg-[#1E1926] p-6 text-center">
            <p className="text-sm font-semibold text-[#FFF1F2]">No special days added yet</p>
            <p className="mt-1 text-xs text-[#D8C7D1]">
              Track your anniversary, first trip, and birthdays together.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {sortedDays.map((day) => {
              const status = getSpecialDayStatus(day.date, day.recurringAnnual);
              return (
                <article
                  key={day.id}
                  className="rounded-2xl border border-[#3D2C33] bg-[#1E1926] p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <h4 className="text-[15px] font-semibold text-[#FFF1F2]">{day.title}</h4>
                        <span
                          className={`font-mono text-xs font-medium tabular-nums ${
                            status.isUpcoming ? 'text-[#F472B6]' : 'text-[#F7B3D1]/80'
                          }`}
                        >
                          {status.label}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#D8C7D1]">
                        {day.category}
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        {formatReadableDate(day.date)}
                        {day.recurringAnnual ? ' · Yearly' : ''}
                      </p>
                      {day.note && (
                        <p className="mt-1 text-xs text-[#D8C7D1]/80">{day.note}</p>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditDay(day)}
                        aria-label={`Edit ${day.title}`}
                        className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-[#D8C7D1] hover:bg-[#282133] hover:text-[#FFF1F2]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteSpecialDay(day.id)}
                        aria-label={`Delete ${day.title}`}
                        className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-[#D8C7D1]/70 hover:bg-[#282133] hover:text-[#F87171]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* 4. Latest Chat Shortcut */}
      <button
        type="button"
        onClick={() => onNavigateTab('chat')}
        className="flex min-h-[60px] w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border border-[#3D2C33] bg-[#1E1926] px-4 py-3 text-left transition-colors hover:bg-[#282133]"
      >
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#F472B6]">Latest in Chat</p>
          <p className="mt-0.5 truncate text-sm text-[#FFF1F2]">
            {latestMessage
              ? latestMessage.text ||
                (latestMessage.mediaUrl
                  ? latestMessage.mediaType === 'video'
                    ? 'Sent a video'
                    : 'Sent a photo'
                  : latestMessage.stickerId
                    ? 'Sent a sticker'
                    : 'Open private chat')
              : 'Open private chat'}
          </p>
        </div>
        <ArrowRight className="h-4 w-4 shrink-0 text-[#D8C7D1]" />
      </button>

      {/* Edit Anniversary Date Sheet */}
      {editingAnniv && (
        <div
          className="absolute inset-0 z-50 flex items-end bg-black/70 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Edit anniversary date"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingAnniv(false);
          }}
        >
          <form
            onSubmit={(e) => void handleSaveAnniv(e)}
            className="w-full space-y-4 rounded-t-[2rem] border-t border-[#3D2C33] bg-[#1E1926] px-5 pt-3 pb-[max(2rem,env(safe-area-inset-bottom,0px))] animate-[slideUp_200ms_cubic-bezier(0.16,1,0.3,1)]"
          >
            <div className="mx-auto h-1 w-10 rounded-full bg-[#544249]" aria-hidden="true" />
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-semibold text-[#FFF1F2]">
                Anniversary Date
              </h3>
              <button
                type="button"
                aria-label="Close date editor"
                onClick={() => setEditingAnniv(false)}
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-[#282133] text-[#FFF1F2]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              type="date"
              value={annivDraft}
              disabled={savingAnniv}
              onChange={(e) => setAnnivDraft(e.target.value)}
              aria-label="Choose anniversary date"
              className="min-h-[48px] w-full rounded-xl border border-[#544249] bg-[#141118] px-4 font-mono text-sm text-[#FFF1F2] focus:border-[#F472B6] focus:outline-none [color-scheme:dark] disabled:opacity-60"
            />
            {formError && (
              <p className="text-xs font-medium text-[#F87171]" role="alert">
                {formError}
              </p>
            )}
            <button
              type="submit"
              disabled={savingAnniv}
              className="min-h-[48px] w-full cursor-pointer rounded-full bg-[#F472B6] text-sm font-semibold text-[#3D0026] disabled:opacity-60"
            >
              {savingAnniv ? 'Saving...' : 'Save Date'}
            </button>
          </form>
        </div>
      )}

      {/* Add / Edit Special Day Modal Sheet */}
      {dayModalOpen && (
        <div
          className="absolute inset-0 z-50 flex items-end bg-black/70 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={editingDayId ? 'Edit special day' : 'Add special day'}
          onClick={(e) => {
            if (e.target === e.currentTarget) setDayModalOpen(false);
          }}
        >
          <form
            onSubmit={(e) => void handleSaveDay(e)}
            className="vault-scroll max-h-[88dvh] w-full space-y-3.5 overflow-y-auto rounded-t-[2rem] border-t border-[#3D2C33] bg-[#1E1926] px-5 pt-3 pb-[max(2rem,env(safe-area-inset-bottom,0px))] animate-[slideUp_200ms_cubic-bezier(0.16,1,0.3,1)]"
          >
            <div className="mx-auto h-1 w-10 rounded-full bg-[#544249]" aria-hidden="true" />
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-semibold text-[#FFF1F2]">
                {editingDayId ? 'Edit Special Day' : 'Add Special Day'}
              </h3>
              <button
                type="button"
                aria-label="Close special day form"
                onClick={() => setDayModalOpen(false)}
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-[#282133] text-[#FFF1F2]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <label className="block">
              <span className="text-xs font-medium text-[#D8C7D1]">Title</span>
              <input
                type="text"
                required
                value={dayTitle}
                onChange={(e) => setDayTitle(e.target.value)}
                placeholder="e.g. Kyoto Trip"
                className="mt-1 min-h-[46px] w-full rounded-xl border border-[#544249] bg-[#141118] px-3.5 text-sm text-[#FFF1F2] placeholder:text-[#D8C7D1]/50 focus:border-[#F472B6] focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#D8C7D1]">Date</span>
              <input
                type="date"
                required
                value={dayDate}
                onChange={(e) => setDayDate(e.target.value)}
                className="mt-1 min-h-[46px] w-full rounded-xl border border-[#544249] bg-[#141118] px-3.5 font-mono text-sm text-[#FFF1F2] focus:border-[#F472B6] focus:outline-none"
              />
            </label>

            <div>
              <span className="text-xs font-medium text-[#D8C7D1]">Category</span>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setDayCategory(cat)}
                    className={`min-h-[36px] cursor-pointer rounded-full px-3 text-xs font-medium transition-colors ${
                      dayCategory === cat
                        ? 'bg-[#F472B6] text-[#3D0026]'
                        : 'bg-[#282133] text-[#D8C7D1]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <label className="block">
              <span className="text-xs font-medium text-[#D8C7D1]">Note (optional)</span>
              <input
                type="text"
                value={dayNote}
                onChange={(e) => setDayNote(e.target.value)}
                placeholder="Little reminder or detail"
                className="mt-1 min-h-[46px] w-full rounded-xl border border-[#544249] bg-[#141118] px-3.5 text-sm text-[#FFF1F2] placeholder:text-[#D8C7D1]/50 focus:border-[#F472B6] focus:outline-none"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#3D2C33] bg-[#141118] px-3.5 py-3">
              <span className="text-xs font-medium text-[#FFF1F2]">Repeats every year</span>
              <input
                type="checkbox"
                checked={dayRecurring}
                onChange={(e) => setDayRecurring(e.target.checked)}
                className="h-4.5 w-4.5 rounded border-[#544249] accent-[#F472B6]"
              />
            </label>

            {formError && (
              <p className="text-xs font-medium text-[#F87171]" role="alert">
                {formError}
              </p>
            )}

            <button
              type="submit"
              disabled={savingDay}
              className="min-h-[48px] w-full cursor-pointer rounded-full bg-[#F472B6] text-sm font-semibold text-[#3D0026] disabled:opacity-60"
            >
              {savingDay
                ? 'Saving...'
                : editingDayId
                  ? 'Save Changes'
                  : 'Add Special Day'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
