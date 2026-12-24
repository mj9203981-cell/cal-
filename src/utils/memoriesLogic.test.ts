import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  MediaItem,
  buildDownloadFilename,
  filterMediaItems,
  formatMediaDate,
  formatVideoDuration,
  getMediaCounts,
  isSafeMediaUrl,
  splitIntoMasonryColumns,
  validateMediaFile,
} from './memoriesLogic';

const SAMPLE_ITEMS: MediaItem[] = [
  {
    id: '1',
    secure_url: 'https://res.cloudinary.com/ndm5ftoc/image/upload/v1/kyoto.jpg',
    public_id: 'kyoto',
    type: 'image',
    category: 'Trips',
    title: 'Kyoto Lantern Walk',
    caption: 'Warm lanterns and quiet streets',
    dateTag: '2026-10-28',
    aspectHint: 'tall',
    uploadedBy: 'Maya',
    createdAt: '2026-10-28T20:00:00.000Z',
  },
  {
    id: '2',
    secure_url: 'https://res.cloudinary.com/ndm5ftoc/video/upload/v1/pier.mp4',
    public_id: 'pier',
    type: 'video',
    category: 'Selfies',
    title: 'Sunset Pier',
    caption: 'Golden hour breeze',
    dateTag: '2026-09-12',
    duration: 74,
    uploadedBy: 'Liam',
    createdAt: '2026-09-12T18:00:00.000Z',
  },
  {
    id: '3',
    secure_url: '',
    public_id: 'note-1',
    type: 'note',
    category: 'Notes',
    caption: 'Missed the last ferry and laughed the whole walk back.',
    dateTag: '2026-08-03',
    uploadedBy: 'Liam',
    createdAt: '2026-08-03T22:00:00.000Z',
  },
];

describe('memoriesLogic', () => {
  it('filters by category and search query case-insensitively', () => {
    assert.equal(filterMediaItems(SAMPLE_ITEMS, 'All').length, 3);
    assert.equal(filterMediaItems(SAMPLE_ITEMS, 'Trips').length, 1);
    assert.equal(filterMediaItems(SAMPLE_ITEMS, 'Dates').length, 0);
    assert.equal(filterMediaItems(SAMPLE_ITEMS, 'All', 'ferry')[0]?.id, '3');
    assert.equal(filterMediaItems(SAMPLE_ITEMS, 'All', 'maya')[0]?.id, '1');
  });

  it('splits items cleanly into two balanced masonry columns', () => {
    const [left, right] = splitIntoMasonryColumns(SAMPLE_ITEMS);
    assert.equal(left.length + right.length, 3);
    assert.equal(left[0]?.id, '1');
    assert.equal(right[0]?.id, '2');
  });

  it('formats video duration and readable dates', () => {
    assert.equal(formatVideoDuration(14), '0:14');
    assert.equal(formatVideoDuration(74), '1:14');
    assert.equal(formatVideoDuration(undefined), '0:00');
    assert.equal(formatMediaDate('2026-10-28'), 'Oct 28, 2026');
  });

  it('validates media mime types and size limits', () => {
    assert.deepEqual(validateMediaFile({ type: 'image/jpeg', size: 1024, name: 'a.jpg' }), {
      valid: true,
      kind: 'image',
    });
    assert.deepEqual(validateMediaFile({ type: 'video/mp4', size: 5_000_000, name: 'b.mp4' }), {
      valid: true,
      kind: 'video',
    });
    assert.equal(validateMediaFile({ type: 'application/pdf', size: 1024, name: 'doc.pdf' }).valid, false);
    assert.equal(validateMediaFile({ type: 'image/png', size: 20 * 1024 * 1024, name: 'huge.png' }).valid, false);
  });

  it('sanitizes download filenames and validates safe URLs', () => {
    assert.equal(buildDownloadFilename(SAMPLE_ITEMS[0]), 'calcplus-kyoto-lantern-walk-2026-10-28.jpg');
    assert.equal(buildDownloadFilename(SAMPLE_ITEMS[1]), 'calcplus-sunset-pier-2026-09-12.mp4');
    assert.equal(isSafeMediaUrl('https://res.cloudinary.com/ndm5ftoc/image/upload/x.jpg'), true);
    assert.equal(isSafeMediaUrl('/assets/aistudio/image_1.png'), true);
    assert.equal(isSafeMediaUrl('javascript:alert(1)'), false);
  });

  it('builds accurate media count subtitles', () => {
    assert.equal(getMediaCounts([]).subtitle, 'No memories backed up yet');
    assert.equal(getMediaCounts(SAMPLE_ITEMS).subtitle, '2 photos & videos · 1 note');
  });
});
