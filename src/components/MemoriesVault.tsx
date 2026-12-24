import { useMemo, useState } from 'react';
import { Folder, ImagePlus, LayoutGrid, Play, Search, X } from 'lucide-react';
import {
  MEMORY_CATEGORIES,
  MediaCategory,
  MediaItem,
  UPLOADABLE_CATEGORIES,
  filterMediaItems,
  formatVideoDuration,
  getMediaCounts,
  isSafeMediaUrl,
  splitIntoMasonryColumns,
} from '../utils/memoriesLogic';

interface MemoriesVaultProps {
  items: MediaItem[];
  onSelectItem: (item: MediaItem) => void;
  onOpenUpload: (suggestedCategory?: MediaCategory) => void;
}

function UploaderAvatar({ name, avatar }: { name: string; avatar?: string }) {
  if (avatar && isSafeMediaUrl(avatar)) {
    return (
      <img
        src={avatar}
        alt={`Uploaded by ${name}`}
        className="h-6 w-6 shrink-0 rounded-full object-cover ring-2 ring-[#141118]"
      />
    );
  }
  const initial = (name[0] || 'U').toUpperCase();
  return (
    <span
      title={`Uploaded by ${name}`}
      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#4F2039] font-display text-[11px] font-semibold text-[#F7B3D1] ring-2 ring-[#141118]"
    >
      {initial}
    </span>
  );
}

function getCardHeightClass(item: MediaItem): string {
  if (item.aspectHint === 'tall') return 'h-56';
  if (item.aspectHint === 'compact') return 'h-40';
  return 'h-48';
}

export function MemoriesVault({ items, onSelectItem, onOpenUpload }: MemoriesVaultProps) {
  const [selectedCategory, setSelectedCategory] = useState<MediaCategory>('All');
  const [viewMode, setViewMode] = useState<'story' | 'folder'>('story');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const counts = useMemo(() => getMediaCounts(items), [items]);
  const filtered = useMemo(
    () => filterMediaItems(items, selectedCategory, searchQuery),
    [items, selectedCategory, searchQuery]
  );
  const [leftCol, rightCol] = useMemo(() => splitIntoMasonryColumns(filtered), [filtered]);

  const renderCard = (item: MediaItem) => {
    if (item.type === 'note') {
      return (
        <button
          key={item.id}
          type="button"
          onClick={() => onSelectItem(item)}
          data-testid={`memory-card-${item.id}`}
          className="group flex w-full cursor-pointer flex-col gap-3 rounded-[20px] border border-[#3D2C33] bg-[#2B2133] p-3.5 text-left transition-colors hover:border-[#544249] hover:bg-[#32263B] active:scale-[0.985]"
        >
          <p className="line-clamp-5 text-[13px] leading-[19px] text-[#FFF1F2] text-pretty">
            &ldquo;{item.caption}&rdquo;
          </p>
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-full bg-[#1E1926] px-2.5 py-1 text-[11px] font-medium text-[#F472B6]">
              {item.category}
            </span>
            <UploaderAvatar name={item.uploadedBy} avatar={item.uploadedByAvatar} />
          </div>
        </button>
      );
    }

    const validUrl = isSafeMediaUrl(item.secure_url);
    const isVideo = item.type === 'video';

    return (
      <button
        key={item.id}
        type="button"
        onClick={() => onSelectItem(item)}
        data-testid={`memory-card-${item.id}`}
        aria-label={`Open ${item.title || item.caption || item.category} memory`}
        className="group relative block w-full cursor-pointer overflow-hidden rounded-[20px] border border-[#3D2C33] bg-[#1E1926] text-left transition-transform duration-150 active:scale-[0.985]"
      >
        {validUrl ? (
          isVideo ? (
            <video
              src={item.secure_url}
              preload="metadata"
              muted
              playsInline
              className={`${getCardHeightClass(item)} w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]`}
            />
          ) : (
            <img
              src={item.secure_url}
              alt={item.title || item.caption || `${item.category} memory`}
              loading="lazy"
              className={`${getCardHeightClass(item)} w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]`}
            />
          )
        ) : (
          <div className={`${getCardHeightClass(item)} flex w-full items-center justify-center bg-[#282133] px-3 text-center text-xs text-[#D8C7D1]`}>
            Media unavailable
          </div>
        )}

        {/* Top-right video indicator badge */}
        {isVideo && (
          <div className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-[#141118]/80 px-2 py-0.5 text-[#FFF1F2] backdrop-blur-md">
            <Play className="h-3 w-3 fill-current" />
            <span className="font-mono text-[11px] font-medium tabular-nums">
              {formatVideoDuration(item.duration)}
            </span>
          </div>
        )}

        {/* Bottom gradient badge overlay */}
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between bg-gradient-to-t from-[#141118]/92 via-[#141118]/45 to-transparent p-2.5 pt-8">
          <span className="rounded-full border border-[#3D2C33]/80 bg-[#141118]/80 px-2.5 py-0.5 text-[11px] font-medium text-[#FFF1F2] backdrop-blur-md">
            {item.category}
          </span>
          <UploaderAvatar name={item.uploadedBy} avatar={item.uploadedByAvatar} />
        </div>
      </button>
    );
  };

  return (
    <div className="flex flex-col gap-3.5 px-4 pt-3.5 pb-28">
      {/* Compact subtitle + Story/Folder toggle + search control */}
      <div className="flex items-center justify-between gap-2">
        <p className="truncate text-[13px] text-[#D8C7D1]" data-testid="memories-subtitle">
          {counts.subtitle}
        </p>
        <div className="flex shrink-0 items-center gap-1.5">
          <div
            className="flex items-center rounded-full border border-[#3D2C33] bg-[#1E1926] p-0.5"
            role="tablist"
            aria-label="Photos view layout"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'story'}
              onClick={() => setViewMode('story')}
              data-testid="photos-view-story"
              className={`inline-flex min-h-[30px] cursor-pointer items-center gap-1 rounded-full px-2.5 text-[11px] font-medium transition-colors ${
                viewMode === 'story' ? 'bg-[#4F2039] text-[#FFECF2]' : 'text-[#D8C7D1]'
              }`}
            >
              <LayoutGrid className="h-3 w-3" />
              Story
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'folder'}
              onClick={() => setViewMode('folder')}
              data-testid="photos-view-folder"
              className={`inline-flex min-h-[30px] cursor-pointer items-center gap-1 rounded-full px-2.5 text-[11px] font-medium transition-colors ${
                viewMode === 'folder' ? 'bg-[#4F2039] text-[#FFECF2]' : 'text-[#D8C7D1]'
              }`}
            >
              <Folder className="h-3 w-3" />
              Folder
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setSearchOpen((prev) => {
                if (prev) setSearchQuery('');
                return !prev;
              });
            }}
            aria-label={searchOpen ? 'Close search' : 'Search photos'}
            aria-expanded={searchOpen}
            className={`flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors ${
              searchOpen
                ? 'border-[#F472B6] bg-[#4F2039] text-[#FFECF2]'
                : 'border-[#3D2C33] bg-[#282133] text-[#FFF1F2] hover:bg-[#4F2039]'
            }`}
          >
            {searchOpen ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Expandable search bar */}
      {searchOpen && (
        <div className="relative animate-[fadeIn_140ms_ease-out]">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#D8C7D1]/60" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search captions, categories, or who uploaded..."
            aria-label="Search photos"
            autoFocus
            className="min-h-[42px] w-full rounded-full border border-[#3D2C33] bg-[#1E1926] pl-10 pr-9 text-sm text-[#FFF1F2] placeholder:text-[#D8C7D1]/50 focus:border-[#F472B6] focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-[#D8C7D1] hover:bg-[#282133] hover:text-[#FFF1F2]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Horizontal scrollable category filter chips */}
      <div
        role="tablist"
        aria-label="Memory categories"
        className="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {MEMORY_CATEGORIES.map((category) => {
          const active = selectedCategory === category;
          return (
            <button
              key={category}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`memory-chip-${category.toLowerCase()}`}
              onClick={() => setSelectedCategory(category)}
              className={`min-h-[36px] shrink-0 cursor-pointer whitespace-nowrap rounded-full px-4 text-xs font-medium transition-colors duration-150 ${
                active
                  ? 'bg-[#F472B6] font-semibold text-[#3D0026]'
                  : 'border border-[#544249] bg-[#282133] text-[#FFF1F2] hover:bg-[#4F2039]'
              }`}
            >
              {category}
            </button>
          );
        })}
      </div>

      {/* Empty States */}
      {items.length === 0 ? (
        <div
          className="mt-6 flex flex-col items-center rounded-[24px] border border-[#3D2C33] bg-[#1E1926] px-6 py-10 text-center"
          data-testid="memories-empty-state"
        >
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#4F2039] text-[#F472B6]">
            <ImagePlus className="h-6 w-6" />
          </div>
          <h2 className="mt-4 font-display text-2xl font-semibold text-[#FFF1F2]">
            Start your shared gallery
          </h2>
          <p className="mt-1.5 max-w-[260px] text-[13px] leading-relaxed text-[#D8C7D1]">
            Upload photos, videos, or sweet notes to keep every favorite moment backed up together.
          </p>
          <button
            type="button"
            onClick={() => onOpenUpload('Trips')}
            className="mt-5 inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full bg-[#F472B6] px-6 text-sm font-semibold text-[#3D0026] transition-transform active:scale-95"
          >
            <ImagePlus className="h-4 w-4" />
            Upload first memory
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div
          className="mt-6 flex flex-col items-center rounded-[24px] border border-[#3D2C33] bg-[#1E1926] px-6 py-9 text-center"
          data-testid="memories-filter-empty"
        >
          <p className="font-display text-xl font-semibold text-[#FFF1F2]">
            Nothing in {searchQuery ? 'your search' : selectedCategory} yet
          </p>
          <p className="mt-1.5 text-[13px] text-[#D8C7D1]">
            {searchQuery
              ? 'Try another keyword or clear your filter.'
              : `Add a photo, video, or note tagged as ${selectedCategory}.`}
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            {(selectedCategory !== 'All' || searchQuery) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('All');
                  setSearchQuery('');
                }}
                className="min-h-[40px] cursor-pointer rounded-full border border-[#544249] bg-[#282133] px-4 text-xs font-medium text-[#FFF1F2] hover:bg-[#4F2039]"
              >
                Show all
              </button>
            )}
            <button
              type="button"
              onClick={() => onOpenUpload(selectedCategory === 'All' ? 'Trips' : selectedCategory)}
              className="min-h-[40px] cursor-pointer rounded-full bg-[#F472B6] px-4 text-xs font-semibold text-[#3D0026] active:scale-95"
            >
              Add to {selectedCategory === 'All' ? 'Photos' : selectedCategory}
            </button>
          </div>
        </div>
      ) : viewMode === 'folder' && !searchQuery ? (
        /* Category Folder Albums Grid */
        <section
          aria-label="Photo folders"
          className="grid grid-cols-2 gap-3"
          data-testid="photos-folders-grid"
        >
          {UPLOADABLE_CATEGORIES.map((folderCat) => {
            const folderItems = items.filter((item) => item.category === folderCat);
            const cover = folderItems.find((i) => i.type !== 'note' && isSafeMediaUrl(i.secure_url));
            return (
              <button
                key={folderCat}
                type="button"
                onClick={() => {
                  setSelectedCategory(folderCat);
                  setViewMode('story');
                }}
                data-testid={`folder-card-${folderCat.toLowerCase()}`}
                className="group flex cursor-pointer flex-col overflow-hidden rounded-[22px] border border-[#3D2C33] bg-[#1E1926] text-left transition-colors hover:border-[#F472B6]/45 active:scale-[0.985]"
              >
                <div className="relative h-28 w-full overflow-hidden bg-[#282133]">
                  {cover ? (
                    <img
                      src={cover.secure_url}
                      alt={folderCat}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[#F7B3D1]/70">
                      <Folder className="h-7 w-7" />
                    </div>
                  )}
                </div>
                <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                  <span className="text-sm font-semibold text-[#FFF1F2]">{folderCat}</span>
                  <span className="font-mono text-xs text-[#D8C7D1] tabular-nums">
                    {folderItems.length}
                  </span>
                </div>
              </button>
            );
          })}
        </section>
      ) : (
        /* 2-Column Rounded Masonry Photo/Video Grid */
        <section
          aria-label="Shared photo and video grid"
          className="grid grid-cols-2 items-start gap-3"
          data-testid="memories-grid"
        >
          <div className="flex flex-col gap-3">{leftCol.map(renderCard)}</div>
          <div className="flex flex-col gap-3">{rightCol.map(renderCard)}</div>
        </section>
      )}
    </div>
  );
}
