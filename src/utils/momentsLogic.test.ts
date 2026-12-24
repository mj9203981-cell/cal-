import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  MomentCheckIn,
  formatCheckInBadge,
  formatMomentDayLabel,
  getLocalDateKey,
  getRecorderFileExtension,
  getTodayCheckInSummary,
  groupMomentsByDay,
  hasBothCheckedInToday,
  isSafeMomentUrl,
  pickSupportedRecorderMimeType,
  toggleMomentLike,
} from './momentsLogic';

const NOW = new Date(2026, 11, 23, 15, 0, 0); // Dec 23, 2026 3:00 PM local

const SAMPLE_MOMENTS: MomentCheckIn[] = [
  {
    id: 'm1',
    secure_url: 'https://res.cloudinary.com/ndm5ftoc/video/upload/v1/hi.webm',
    public_id: 'hi',
    type: 'video',
    caption: 'Grabbing coffee',
    uploadedBy: 'Maya',
    uploadedByUid: 'uid-maya',
    timestamp: new Date(2026, 11, 23, 14, 0, 0).toISOString(),
    dateKey: '2026-12-23',
    duration: 3,
    likedBy: ['uid-liam'],
  },
  {
    id: 'm2',
    secure_url: 'https://res.cloudinary.com/ndm5ftoc/image/upload/v1/wave.gif',
    public_id: 'wave',
    type: 'gif',
    caption: 'Desk break!',
    uploadedBy: 'Liam',
    uploadedByUid: 'uid-liam',
    timestamp: new Date(2026, 11, 23, 13, 15, 0).toISOString(),
    dateKey: '2026-12-23',
    likedBy: [],
  },
  {
    id: 'm3',
    secure_url: '/assets/aistudio/image_3__7__c752446d.png',
    public_id: 'matcha',
    type: 'gif',
    caption: 'Yesterday matcha',
    uploadedBy: 'Maya',
    uploadedByUid: 'uid-maya',
    timestamp: new Date(2026, 11, 22, 9, 30, 0).toISOString(),
    dateKey: '2026-12-22',
    likedBy: [],
  },
];

describe('momentsLogic', () => {
  it('formats local date keys and relative day labels', () => {
    assert.equal(getLocalDateKey(NOW), '2026-12-23');
    assert.equal(formatMomentDayLabel('2026-12-23', NOW), 'Today');
    assert.equal(formatMomentDayLabel('2026-12-22', NOW), 'Yesterday');
    assert.match(formatMomentDayLabel('2026-10-28', NOW), /Oct 28/);
  });

  it('groups moments newest-day-first with newest items first within each day', () => {
    const groups = groupMomentsByDay(SAMPLE_MOMENTS, NOW);
    assert.equal(groups.length, 2);
    assert.equal(groups[0].label, 'Today');
    assert.equal(groups[0].items[0].id, 'm1');
    assert.equal(groups[0].items[1].id, 'm2');
    assert.equal(groups[1].label, 'Yesterday');
    assert.equal(groups[1].items[0].id, 'm3');
  });

  it('detects Both checked in status accurately', () => {
    assert.equal(hasBothCheckedInToday(SAMPLE_MOMENTS, 'uid-maya', NOW), true);
    assert.equal(hasBothCheckedInToday([SAMPLE_MOMENTS[0]], 'uid-maya', NOW), false);
    assert.equal(hasBothCheckedInToday([SAMPLE_MOMENTS[2]], 'uid-maya', NOW), false);

    const summary = getTodayCheckInSummary([SAMPLE_MOMENTS[1]], 'uid-maya', 'Liam', NOW);
    assert.equal(summary.bothCheckedIn, false);
    assert.equal(summary.partnerCheckedIn, true);
    assert.equal(summary.userCheckedIn, false);
    assert.match(summary.prompt, /Liam/);
  });

  it('toggles heart reactions idempotently', () => {
    assert.deepEqual(toggleMomentLike([], 'uid-maya'), ['uid-maya']);
    assert.deepEqual(toggleMomentLike(['uid-maya'], 'uid-maya'), []);
    assert.deepEqual(toggleMomentLike(['uid-liam'], 'uid-maya'), ['uid-liam', 'uid-maya']);
  });

  it('formats hourly check-in time badges and recorder helpers', () => {
    assert.match(formatCheckInBadge(new Date(2026, 11, 23, 14, 0, 0).toISOString()), /2:00 PM Check-In/);
    assert.equal(
      pickSupportedRecorderMimeType((m) => m === 'video/mp4'),
      'video/mp4'
    );
    assert.equal(getRecorderFileExtension('video/mp4'), 'mp4');
    assert.equal(getRecorderFileExtension('video/webm;codecs=vp8'), 'webm');
    assert.equal(isSafeMomentUrl('https://res.cloudinary.com/ndm5ftoc/video/upload/x.webm'), true);
    assert.equal(isSafeMomentUrl('javascript:alert(1)'), false);
  });
});
