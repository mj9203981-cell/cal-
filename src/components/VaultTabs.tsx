import { FormEvent, useState } from 'react';
import { ArrowRight, CalendarHeart, Plus, Trash2 } from 'lucide-react';
import {
  MemoryItem,
  MilestoneItem,
  MomentItem,
  VaultMessage,
  calculateDaysSince,
  formatCurrentTime,
  formatReadableDate,
} from '../utils/vaultStorage';

/* ---------- HOME TAB ---------- */

interface HomeTabProps {
  milestones: MilestoneItem[];
  memoriesCount: number;
  momentsCount: number;
  messages: VaultMessage[];
  onAddMilestone: (item: MilestoneItem) => void;
  onDeleteMilestone: (id: string) => void;
  onNavigateTab: (tab: 'home' | 'memories' | 'moments' | 'chat') => void;
  onOpenSettings: () => void;
}

export function HomeTab({
  milestones,
  memoriesCount,
  momentsCount,
  messages,
  onAddMilestone,
  onDeleteMilestone,
  onNavigateTab,
  onOpenSettings,
}: HomeTabProps) {
  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState('');

  const primaryMilestone = milestones[0];
  const latestMessage = messages[messages.length - 1];

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !date) return;
    onAddMilestone({
      id: `ms-${Date.now()}`,
      title: title.trim(),
      date,
      note: note.trim(),
    });
    setTitle('');
    setNote('');
    setShowAdd(false);
  };

  return (
    <div className="space-y-5 px-4 py-4">
      {/* Hero Space Card */}
      <section className="rounded-3xl border border-[#3D2C33] bg-[#1E1926] p-5">
        <p className="text-xs text-[#F7B3D1]">
          Private Space<span className="mx-1.5" aria-hidden="true">·</span>Stored locally
        </p>
        <h2 className="mt-1 font-display text-3xl font-semibold tracking-tight text-white">
          {primaryMilestone ? `${calculateDaysSince(primaryMilestone.date)} days` : 'Your Vault'}
        </h2>
        <p className="mt-1 text-sm text-zinc-400">
          {primaryMilestone
            ? `Since ${primaryMilestone.title} (${formatReadableDate(primaryMilestone.date)})`
            : 'Add a milestone date below to start counting.'}
        </p>

        <div className="mt-4 flex items-center gap-4 border-t border-[#3D2C33]/80 pt-3.5 text-xs text-zinc-300 tabular-nums">
          <button
            type="button"
            onClick={() => onNavigateTab('memories')}
            className="min-h-[36px] cursor-pointer text-left hover:text-[#F7B3D1]"
          >
            <span className="font-mono font-semibold text-white">{memoriesCount}</span> memories
          </button>
          <span className="text-[#544249]" aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => onNavigateTab('moments')}
            className="min-h-[36px] cursor-pointer text-left hover:text-[#F7B3D1]"
          >
            <span className="font-mono font-semibold text-white">{momentsCount}</span> moments
          </button>
          <span className="text-[#544249]" aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => onNavigateTab('chat')}
            className="min-h-[36px] cursor-pointer text-left hover:text-[#F7B3D1]"
          >
            <span className="font-mono font-semibold text-white">{messages.length}</span> notes
          </button>
        </div>
      </section>

      {/* Latest Chat Preview */}
      <button
        type="button"
        onClick={() => onNavigateTab('chat')}
        className="flex min-h-[64px] w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border border-[#3D2C33] bg-[#1E1926] px-4 py-3.5 text-left transition-colors hover:bg-[#282133]"
      >
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#F472B6]">Recent Note</p>
          <p className="mt-0.5 truncate text-sm text-zinc-200">
            {latestMessage
              ? latestMessage.text || 'Sent a sticker'
              : 'Tap to start a private note'}
          </p>
        </div>
        <ArrowRight className="h-4 w-4 shrink-0 text-zinc-400" />
      </button>

      {/* Milestones Section */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-xl font-semibold text-white">Milestones</h3>
          <button
            type="button"
            onClick={() => setShowAdd((prev) => !prev)}
            className="flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border border-[#544249] px-3.5 text-xs font-medium text-white transition-colors hover:bg-[#282133]"
          >
            <Plus className="h-3.5 w-3.5 text-[#F472B6]" />
            {showAdd ? 'Cancel' : 'Add date'}
          </button>
        </div>

        {showAdd && (
          <form
            onSubmit={handleSubmit}
            className="space-y-3 rounded-2xl border border-[#3D2C33] bg-[#1E1926] p-4"
          >
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Milestone title (e.g. First Trip)"
              aria-label="Milestone title"
              className="min-h-[44px] w-full rounded-xl border border-[#544249] bg-[#141118] px-3.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#F472B6] focus:outline-none"
            />
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              aria-label="Milestone date"
              className="min-h-[44px] w-full rounded-xl border border-[#544249] bg-[#141118] px-3.5 font-mono text-sm text-white focus:border-[#F472B6] focus:outline-none"
            />
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Short note (optional)"
              aria-label="Milestone note"
              className="min-h-[44px] w-full rounded-xl border border-[#544249] bg-[#141118] px-3.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#F472B6] focus:outline-none"
            />
            <button
              type="submit"
              className="min-h-[44px] w-full cursor-pointer rounded-full bg-[#F472B6] text-sm font-semibold text-[#141118] transition-colors hover:bg-[#F7B3D1]"
            >
              Save Milestone
            </button>
          </form>
        )}

        <div className="space-y-2.5">
          {milestones.map((item) => (
            <article
              key={item.id}
              className="flex items-start justify-between gap-3 rounded-2xl border border-[#3D2C33] bg-[#1E1926] p-4"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-baseline gap-x-2.5">
                  <h4 className="font-semibold text-white">{item.title}</h4>
                  <span className="font-mono text-xs text-[#F472B6] tabular-nums">
                    {calculateDaysSince(item.date)} days ago
                  </span>
                </div>
                <p className="mt-1 text-xs text-zinc-400">
                  {formatReadableDate(item.date)}
                  {item.note ? ` · ${item.note}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onDeleteMilestone(item.id)}
                aria-label={`Delete milestone ${item.title}`}
                className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-zinc-500 hover:bg-[#282133] hover:text-[#F87171]"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </article>
          ))}
        </div>
      </section>

      {/* Subtle shortcut to Vault Settings */}
      <button
        type="button"
        onClick={onOpenSettings}
        className="flex min-h-[48px] w-full cursor-pointer items-center justify-between rounded-2xl border border-[#3D2C33] bg-[#141118] px-4 py-3 text-left text-xs text-zinc-400 transition-colors hover:bg-[#1E1926] hover:text-zinc-200"
      >
        <span className="flex items-center gap-2">
          <CalendarHeart className="h-4 w-4 text-[#F472B6]" />
          Manage secret PIN, auto-lock &amp; install
        </span>
        <ArrowRight className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

/* ---------- MEMORIES TAB ---------- */

interface MemoriesTabProps {
  memories: MemoryItem[];
  onAddMemory: (item: MemoryItem) => void;
  onDeleteMemory: (id: string) => void;
}

const MEMORY_TAGS: Array<'All' | MemoryItem['tag']> = ['All', 'Note', 'Place', 'Date'];

export function MemoriesTab({ memories, onAddMemory, onDeleteMemory }: MemoriesTabProps) {
  const [filter, setFilter] = useState<'All' | MemoryItem['tag']>('All');
  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [tag, setTag] = useState<MemoryItem['tag']>('Note');

  const visibleMemories =
    filter === 'All' ? memories : memories.filter((item) => item.tag === filter);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    onAddMemory({
      id: `mem-${Date.now()}`,
      title: title.trim(),
      body: body.trim(),
      tag,
      dateLabel: new Date().toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }),
    });
    setTitle('');
    setBody('');
    setShowAdd(false);
  };

  return (
    <div className="space-y-4 px-4 py-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-2xl font-semibold text-white">Memories</h2>
          <p className="text-xs text-zinc-400">Saved on this device · Cloud sync in Part 2</p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((prev) => !prev)}
          className="flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-[#F472B6] px-4 text-xs font-semibold text-[#141118] transition-colors hover:bg-[#F7B3D1]"
        >
          <Plus className="h-4 w-4" />
          {showAdd ? 'Close' : 'New'}
        </button>
      </div>

      {/* Filter tabs */}
      <div className="flex items-center gap-1.5" role="tablist" aria-label="Filter memories">
        {MEMORY_TAGS.map((item) => {
          const active = filter === item;
          return (
            <button
              key={item}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(item)}
              className={`min-h-[40px] flex-1 cursor-pointer whitespace-nowrap rounded-full text-xs font-medium transition-colors ${
                active ? 'bg-[#4F2039] text-white' : 'bg-[#1E1926] text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {item}
            </button>
          );
        })}
      </div>

      {showAdd && (
        <form
          onSubmit={handleSubmit}
          className="space-y-3 rounded-2xl border border-[#3D2C33] bg-[#1E1926] p-4"
        >
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Memory title"
            aria-label="Memory title"
            className="min-h-[44px] w-full rounded-xl border border-[#544249] bg-[#141118] px-3.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#F472B6] focus:outline-none"
          />
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={3}
            placeholder="Write what happened..."
            aria-label="Memory details"
            className="w-full resize-none rounded-xl border border-[#544249] bg-[#141118] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#F472B6] focus:outline-none"
          />
          <div className="flex items-center gap-2">
            {(['Note', 'Place', 'Date'] as const).map((choice) => (
              <button
                key={choice}
                type="button"
                onClick={() => setTag(choice)}
                className={`min-h-[40px] flex-1 cursor-pointer rounded-full text-xs font-medium ${
                  tag === choice
                    ? 'bg-[#4F2039] text-[#F7B3D1]'
                    : 'bg-[#141118] text-zinc-400'
                }`}
              >
                {choice}
              </button>
            ))}
          </div>
          <button
            type="submit"
            className="min-h-[44px] w-full cursor-pointer rounded-full bg-[#F472B6] text-sm font-semibold text-[#141118] transition-colors hover:bg-[#F7B3D1]"
          >
            Save Memory
          </button>
        </form>
      )}

      {visibleMemories.length === 0 ? (
        <div className="rounded-3xl border border-[#3D2C33] bg-[#1E1926] p-8 text-center">
          <p className="font-display text-xl font-semibold text-white">No memories here yet</p>
          <p className="mt-1 text-xs text-zinc-400">Tap New to keep a favorite moment or place.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleMemories.map((item) => (
            <article
              key={item.id}
              className="rounded-2xl border border-[#3D2C33] bg-[#1E1926] p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs text-[#F7B3D1]">
                    {item.tag}<span className="mx-1.5" aria-hidden="true">·</span>{item.dateLabel}
                  </p>
                  <h3 className="mt-1 text-base font-semibold text-white">{item.title}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteMemory(item.id)}
                  aria-label={`Delete memory ${item.title}`}
                  className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-zinc-500 hover:bg-[#282133] hover:text-[#F87171]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-zinc-300">{item.body}</p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------- MOMENTS TAB ---------- */

interface MomentsTabProps {
  moments: MomentItem[];
  onAddMoment: (item: MomentItem) => void;
  onDeleteMoment: (id: string) => void;
}

const MOODS: MomentItem['mood'][] = ['Warm', 'Happy', 'Missing you', 'Calm', 'Sleepy'];

export function MomentsTab({ moments, onAddMoment, onDeleteMoment }: MomentsTabProps) {
  const [selectedMood, setSelectedMood] = useState<MomentItem['mood']>('Warm');
  const [caption, setCaption] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!caption.trim()) return;
    onAddMoment({
      id: `mom-${Date.now()}`,
      mood: selectedMood,
      caption: caption.trim(),
      timestamp: `Today · ${formatCurrentTime()}`,
    });
    setCaption('');
  };

  return (
    <div className="space-y-4 px-4 py-4">
      <div>
        <h2 className="font-display text-2xl font-semibold text-white">Moments</h2>
        <p className="text-xs text-zinc-400">Quick daily check-ins stored locally</p>
      </div>

      {/* Quick check-in composer */}
      <form
        onSubmit={handleSubmit}
        className="space-y-3 rounded-2xl border border-[#3D2C33] bg-[#1E1926] p-4"
      >
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Select mood">
          {MOODS.map((mood) => {
            const active = selectedMood === mood;
            return (
              <button
                key={mood}
                type="button"
                onClick={() => setSelectedMood(mood)}
                className={`min-h-[38px] cursor-pointer whitespace-nowrap rounded-full px-3 text-xs font-medium transition-colors ${
                  active ? 'bg-[#F472B6] text-[#141118]' : 'bg-[#141118] text-zinc-300 hover:bg-[#282133]'
                }`}
              >
                {mood}
              </button>
            );
          })}
        </div>
        <input
          type="text"
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          placeholder="How are you feeling right now?"
          aria-label="Moment caption"
          className="min-h-[44px] w-full rounded-xl border border-[#544249] bg-[#141118] px-3.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#F472B6] focus:outline-none"
        />
        <button
          type="submit"
          className="min-h-[44px] w-full cursor-pointer rounded-full bg-[#4F2039] text-sm font-semibold text-[#F7B3D1] transition-colors hover:bg-[#612746]"
        >
          Post Moment
        </button>
      </form>

      {/* Moments timeline */}
      <div className="space-y-2.5">
        {moments.length === 0 ? (
          <div className="rounded-3xl border border-[#3D2C33] bg-[#1E1926] p-8 text-center">
            <p className="font-display text-xl font-semibold text-white">No moments yet</p>
            <p className="mt-1 text-xs text-zinc-400">Share a quick mood check-in above.</p>
          </div>
        ) : (
          moments.map((item) => (
            <article
              key={item.id}
              className="flex items-start justify-between gap-2 rounded-2xl border border-[#3D2C33] bg-[#1E1926] p-4"
            >
              <div className="min-w-0">
                <p className="font-mono text-xs text-[#F472B6] tabular-nums">
                  {item.mood}<span className="mx-1.5 text-[#544249]" aria-hidden="true">·</span>
                  <span className="text-zinc-400">{item.timestamp}</span>
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-zinc-100">{item.caption}</p>
              </div>
              <button
                type="button"
                onClick={() => onDeleteMoment(item.id)}
                aria-label={`Delete moment from ${item.timestamp}`}
                className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-zinc-500 hover:bg-[#282133] hover:text-[#F87171]"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </article>
          ))
        )}
      </div>
    </div>
  );
}
