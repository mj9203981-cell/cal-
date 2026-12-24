import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateDaysTogether,
  generateRoomCode,
  getSpecialDayStatus,
  isValidRoomCode,
  normalizeRoomCode,
  validateEmail,
  validatePassword,
} from './coupleLogic';

test('generates and validates 6-character alphanumeric room codes', () => {
  const code = generateRoomCode();
  assert.equal(code.length, 6);
  assert.equal(isValidRoomCode(code), true);
  assert.equal(normalizeRoomCode('luv-492'), 'LUV492');
  assert.equal(isValidRoomCode('LUV49'), false);
  assert.equal(isValidRoomCode('LUV492'), true);
});

test('calculates days together accurately without negative values', () => {
  const ref = new Date(2026, 11, 23); // Dec 23, 2026
  assert.equal(calculateDaysTogether('2025-12-23', ref), 365);
  assert.equal(calculateDaysTogether('2026-12-23', ref), 0);
  assert.equal(calculateDaysTogether('2027-01-01', ref), 0);
});

test('computes special day countdowns for past, today, future, and recurring annual dates', () => {
  const ref = new Date(2026, 11, 23); // Dec 23, 2026

  assert.deepEqual(getSpecialDayStatus('2027-01-06', false, ref), {
    label: 'In 14 days',
    days: 14,
    isUpcoming: true,
    isToday: false,
  });

  assert.deepEqual(getSpecialDayStatus('2025-12-23', false, ref), {
    label: '365 days ago',
    days: 365,
    isUpcoming: false,
    isToday: false,
  });

  assert.deepEqual(getSpecialDayStatus('2026-12-23', false, ref), {
    label: 'Today',
    days: 0,
    isUpcoming: true,
    isToday: true,
  });

  // Recurring birthday that already passed this year wraps to next year
  const nextBday = getSpecialDayStatus('1998-01-02', true, ref);
  assert.equal(nextBday.label, 'In 10 days');
  assert.equal(nextBday.isUpcoming, true);
});

test('validates email and password cleanly', () => {
  assert.equal(validateEmail('maya@example.com'), true);
  assert.equal(validateEmail('not-an-email'), false);
  assert.equal(validatePassword('12345'), 'Password must be at least 6 characters.');
  assert.equal(validatePassword('secret123'), null);
});
