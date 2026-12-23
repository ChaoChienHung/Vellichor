/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface DiaryEntry {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  content: string; // decrypted plain text (used in memory), body only
  mood: string;
  moodNote?: string; // one plain sentence; its own encrypted column, not part of content
  tags: string[];
  signature: string; // the pen name signed onto this diary entry
  createdAt: string;
  updatedAt: string;
  
  // Simulated database ciphertext storage structures to respect the AES-GCM local storage spec
  ciphertext?: string;
  nonce?: string;
  salt?: string;
}

/**
 * A note: a short scrap that is not finished work yet.
 * `entryId` null means a pad (free-floating); set means a bookmark stuck on that
 * entry. `done` only means anything for a bookmark; a pad ends by being written
 * into an entry (`consumedEntryId`) or by being deleted.
 */
export interface Note {
  id: string;
  entryId: string | null;
  createdAt: string;
  updatedAt: string;
  content: string; // decrypted plain text, held in memory only
  heading: string; // first non-empty line, since notes have no title
  pinned: boolean;
  done: boolean;
  color: string | null;
  consumedEntryId: string | null;
}

export const NOTE_COLORS = ['parchment', 'rouge', 'sepia', 'accent'] as const;
export type NoteColor = (typeof NOTE_COLORS)[number];

export interface UserProfile {
  username: string;
  penName: string;
  isLoggedIn: boolean;
  passwordHash?: string; // simulation for testing credentials
}

export type BookViewMode = 'closed' | 'open-write' | 'open-search' | 'open-read';

export interface InkSettings {
  color: string;
  colorName: string;
  fontFamily: string;
  fontName: string;
  fontSize: 'sm' | 'md' | 'lg';
}

export interface DatabaseState {
  entries: DiaryEntry[];
  currentUser: UserProfile;
  masterPasswordSet: boolean;
  securityLogs: string[];
}

