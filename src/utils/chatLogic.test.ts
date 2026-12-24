import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ChatMessage,
  formatChatTime,
  formatPresenceStatus,
  isSafeChatMediaUrl,
  mergeMessagesWithOptimistic,
  sortMessagesChronologically,
  validateChatMediaFile,
} from './chatLogic';

describe('chatLogic', () => {
  it('sorts messages chronologically using clientCreatedAt fallback without jumping', () => {
    const items: ChatMessage[] = [
      { id: '2', senderUid: 'a', senderName: 'A', text: 'Second', createdAt: '', clientCreatedAt: 2000 },
      { id: '1', senderUid: 'b', senderName: 'B', text: 'First', createdAt: '1970-01-01T00:00:01.000Z' },
    ];
    const sorted = sortMessagesChronologically(items);
    assert.deepEqual(sorted.map((m) => m.id), ['1', '2']);
  });

  it('deduplicates optimistic messages once Firestore confirms matching clientId', () => {
    const server: ChatMessage[] = [
      {
        id: 'fs-abc',
        clientId: 'cli-1',
        senderUid: 'u1',
        senderName: 'A',
        text: 'Hello',
        createdAt: '2026-12-23T14:00:00.000Z',
        clientCreatedAt: 1000,
      },
    ];
    const optimistic: ChatMessage[] = [
      {
        id: 'cli-1',
        clientId: 'cli-1',
        senderUid: 'u1',
        senderName: 'A',
        text: 'Hello',
        createdAt: '2026-12-23T14:00:00.000Z',
        clientCreatedAt: 1000,
        deliveryStatus: 'sending',
      },
      {
        id: 'cli-2',
        clientId: 'cli-2',
        senderUid: 'u1',
        senderName: 'A',
        text: 'Still sending',
        createdAt: '2026-12-23T14:00:01.000Z',
        clientCreatedAt: 2000,
        deliveryStatus: 'sending',
      },
    ];
    const merged = mergeMessagesWithOptimistic(server, optimistic);
    assert.deepEqual(merged.map((m) => m.id), ['fs-abc', 'cli-2']);
  });

  it('computes Online, typing..., and Last seen presence statuses cleanly', () => {
    const now = new Date('2026-12-23T15:00:00.000Z');
    assert.deepEqual(
      formatPresenceStatus(
        {
          uid: 'u2',
          displayName: 'Partner',
          online: true,
          typing: false,
          isTyping: true,
          lastSeen: '2026-12-23T14:59:50.000Z',
        },
        'firebase',
        now
      ),
      { label: 'typing...', isOnline: true, isTyping: true }
    );
    assert.deepEqual(
      formatPresenceStatus(
        {
          uid: 'u2',
          displayName: 'Partner',
          online: true,
          typing: false,
          isTyping: false,
          lastSeen: '2026-12-23T14:59:00.000Z',
        },
        'firebase',
        now
      ),
      { label: 'Online', isOnline: true, isTyping: false }
    );
    const stale = formatPresenceStatus(
      {
        uid: 'u2',
        displayName: 'Partner',
        online: true,
        typing: false,
        lastSeen: '2026-12-23T14:00:00.000Z',
      },
      'firebase',
      now
    );
    assert.equal(stale.isOnline, false);
    assert.match(stale.label, /^Last seen /);
  });

  it('validates chat media files and safe URLs', () => {
    assert.deepEqual(validateChatMediaFile({ type: 'image/png', size: 1000, name: 'pic.png' }), {
      valid: true,
      kind: 'image',
    });
    assert.equal(validateChatMediaFile({ type: 'text/plain', size: 100, name: 'a.txt' }).valid, false);
    assert.equal(validateChatMediaFile({ type: 'image/jpeg', size: 20 * 1024 * 1024, name: 'big.jpg' }).valid, false);
    assert.equal(isSafeChatMediaUrl('https://res.cloudinary.com/ndm5ftoc/image/upload/a.jpg'), true);
    assert.equal(isSafeChatMediaUrl('javascript:alert(1)'), false);
    assert.match(formatChatTime('2026-12-23T14:05:00.000Z'), /:/);
  });
});
