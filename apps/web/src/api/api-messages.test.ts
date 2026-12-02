// The in-character lines and the server-message guard (design.md section 6).

import { describe, expect, it } from 'vitest';
import * as messages from './api-messages';

describe('api-messages lines', () => {
  it('uses the exact lines from the status mapping table', () => {
    expect(messages.GRANT_UNREADABLE_MESSAGE).toBe('The Paw cannot read that wish. Try fewer words.');
    expect(messages.CLAUSE_UNREADABLE_MESSAGE).toBe('The Judge cannot read that clause.');
    expect(messages.CURSE_FORGOTTEN_MESSAGE).toBe('The paw has no memory of this curse.');
    expect(messages.RESTING_MESSAGE).toBe('The paw is resting. Browse the examples until it wakes.');
    expect(messages.SERVER_STUMBLE_MESSAGE).toBe('The paw stumbles. Try again in a moment.');
    expect(messages.NETWORK_MESSAGE).toBe('The line to the paw is cut.');
    expect(messages.TIMEOUT_MESSAGE).toBe('The paw is slow to wake.');
    expect(messages.INVALID_RESPONSE_MESSAGE).toBe('The paw mumbles nonsense. Try again.');
  });

  it('uses the wish line and example lines', () => {
    expect(messages.EMPTY_WISH_MESSAGE).toBe('The paw waits for a wish. Write one first.');
    expect(messages.PAW_STIRS_MESSAGE).toBe('The Paw stirs…');
    expect(messages.EXAMPLE_NOTE_MESSAGE).toBe(
      'The paw recites an example. Its curses and verdicts were written in advance. No live model is judging.',
    );
  });

  it('uses the binding card lines', () => {
    expect(messages.JUDGE_STIRS_MESSAGE).toBe('The Judge stirs…');
    expect(messages.PAW_REMEMBERS_MESSAGE).toBe('The paw remembers.');
    expect(messages.EMPTY_CLAUSE_MESSAGE).toBe('The Judge cannot weigh a blank clause. Write one first.');
  });

  it('says where the wish goes, short and in the page\'s voice (Req 3.9, tone.md)', () => {
    const line = messages.WISH_SENT_TO_GEMINI_MESSAGE;
    expect(line).toBe(
      "Wishes and clauses go to Google's Gemini. Google may use them to improve its products, and people there may read them. Keep personal details out.",
    );
    expect(line).toContain('Gemini');
    expect(line.split(/(?<=\.)\s+/)).toHaveLength(3); // three short sentences
    expect(line).not.toMatch(/[!]|\p{Extended_Pictographic}/u);
    expect(line).not.toMatch(/\b(awesome|oops|unfortunately|successfully|AI|model|prompt)\b/i);
  });

  it('says the same for a paid plan, short and in the page\'s voice (Req 3.9, tone.md)', () => {
    const line = messages.WISH_SENT_TO_GEMINI_PAID_MESSAGE;
    expect(line).toBe(
      "Wishes and clauses go to Google's Gemini on a paid plan. Google does not use them to improve its products and keeps them for a limited time only to catch misuse. Keep personal details out.",
    );
    expect(line.split(/(?<=\.)\s+/)).toHaveLength(3); // three short sentences
    expect(line).not.toMatch(/[!]|\p{Extended_Pictographic}/u);
    expect(line).not.toMatch(/\b(awesome|oops|unfortunately|successfully|AI|model|prompt)\b/i);
    expect(line.endsWith('Keep personal details out.')).toBe(true);
    expect(messages.WISH_SENT_TO_GEMINI_MESSAGE.endsWith('Keep personal details out.')).toBe(true);
    expect(line).not.toBe(messages.WISH_SENT_TO_GEMINI_MESSAGE);
  });

  it('keeps every line within the 200 character limit', () => {
    for (const value of Object.values(messages)) {
      if (typeof value === 'string') expect(value.length).toBeLessThanOrEqual(200);
    }
  });
});

describe('serverMessageOf', () => {
  it('accepts a string message of at most 200 characters', () => {
    expect(messages.serverMessageOf({ message: 'The paw trembles and refuses.' })).toBe(
      'The paw trembles and refuses.',
    );
    expect(messages.serverMessageOf({ message: 'x'.repeat(200) })).toBe('x'.repeat(200));
  });

  it('rejects a message of 201 characters', () => {
    expect(messages.serverMessageOf({ message: 'x'.repeat(201) })).toBeUndefined();
  });

  it('rejects an empty or blank message', () => {
    expect(messages.serverMessageOf({ message: '' })).toBeUndefined();
    expect(messages.serverMessageOf({ message: '   ' })).toBeUndefined();
  });

  it('rejects a message that is not a string', () => {
    for (const message of [1, null, undefined, true, ['a'], { a: 'b' }]) {
      expect(messages.serverMessageOf({ message })).toBeUndefined();
    }
  });

  it('rejects bodies that are not objects with a message', () => {
    for (const body of [undefined, null, 'text', 42, [], {}, { error: 'x' }]) {
      expect(messages.serverMessageOf(body)).toBeUndefined();
    }
  });
});
