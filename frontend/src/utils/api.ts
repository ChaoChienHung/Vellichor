import { getLang, translate } from '../i18n';

export type AuthErrorCode = 'invalid_credentials' | 'username_taken' | 'missing_fields' | 'signup_failed';

/** Auth error with a stable code; the message is in the current UI language. */
function authError(code: AuthErrorCode): Error & { code: AuthErrorCode } {
  return Object.assign(new Error(translate(`auth.${code}`)), { code });
}

import { DiaryEntry, Note } from '../types';

type ApiUser = { username: string; penName: string; isLoggedIn: boolean };

async function req<T>(input: RequestInfo | URL, init?: RequestInit): Promise<T> {
  const resp = await fetch(input, { credentials: 'same-origin', ...init });
  if (resp.status === 401) {
    throw new Error('not_authenticated');
  }
  if (!resp.ok) {
    const text = await resp.text().catch(() => '');
    throw new Error(text || `http_${resp.status}`);
  }
  return (await resp.json()) as T;
}

export async function getState(): Promise<{ entries: DiaryEntry[]; currentUser: ApiUser }> {
  return req<{ entries: DiaryEntry[]; currentUser: ApiUser }>('/api/entries/full');
}

export interface AnalyticsEntry {
  date: string;
  mood: string;
  tags: string[];
}

export async function getAnalyticsEntries(): Promise<AnalyticsEntry[]> {
  const result = await req<{ entries: AnalyticsEntry[] }>('/api/entries/analytics');
  return result.entries;
}

export async function apiLogin(payload: { username: string; password: string }): Promise<{ ok: boolean; user?: any }> {
  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      return await res.json();
    }
    if (res.status === 401) {
      throw authError('invalid_credentials');
    }
  } catch (err: any) {
    if (err?.code === 'invalid_credentials') throw err;
  }

  // Graceful fallback to form POST /login for live backward-compatibility
  const formData = new URLSearchParams();
  formData.append('username', payload.username);
  formData.append('password', payload.password);
  const formRes = await fetch('/login', {
    method: 'POST',
    credentials: 'same-origin',
    body: formData,
  });
  if (formRes.ok || formRes.redirected) {
    const test = await fetch('/api/entries/full', { credentials: 'same-origin' });
    if (test.ok) return { ok: true };
  }
  throw authError('invalid_credentials');
}

export async function apiSignup(payload: { username: string; password: string; pen_name?: string }): Promise<{ ok: boolean; user?: any }> {
  try {
    const res = await fetch('/api/auth/signup', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      return await res.json();
    }
    // Server messages are not localized, so map known statuses to UI text.
    if (res.status === 409) throw authError('username_taken');
    if (res.status === 400) throw authError('missing_fields');
    throw authError('signup_failed');
  } catch (err: any) {
    if (err?.code) {
      throw err;
    }
  }

  const formData = new URLSearchParams();
  formData.append('username', payload.username);
  formData.append('password', payload.password);
  formData.append('pen_name', payload.pen_name || payload.username);
  const formRes = await fetch('/signup', {
    method: 'POST',
    credentials: 'same-origin',
    body: formData,
  });
  if (formRes.ok || formRes.redirected) {
    const test = await fetch('/api/entries/full', { credentials: 'same-origin' });
    if (test.ok) return { ok: true };
  }
  throw authError('signup_failed');
}

export async function apiLogout(): Promise<{ ok: boolean }> {
  try {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
  } catch {}
  try {
    await fetch('/logout', { credentials: 'same-origin' });
  } catch {}
  return { ok: true };
}

export async function getSuggestedUser(): Promise<{ username: string; pen_name: string }> {
  try {
    const res = await fetch('/api/auth/suggested-user', { credentials: 'same-origin' });
    if (!res.ok) return { username: '', pen_name: '' };
    return await res.json();
  } catch {
    return { username: '', pen_name: '' };
  }
}

export async function createEntry(payload: {
  title: string;
  content: string;
  date?: string;
  tags?: string[];
  mood?: string;
  moodNote?: string;
}): Promise<{ entry_id: string }> {
  return req<{ entry_id: string }>('/api/entries', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export async function updateEntry(
  entryId: string,
  payload: {
    title: string;
    content: string;
    date?: string;
    tags?: string[];
    mood?: string;
    moodNote?: string;
  }
): Promise<{ ok: boolean; entry_id: string }> {
  return req<{ ok: boolean; entry_id: string }>(`/api/entries/${encodeURIComponent(entryId)}`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export async function deleteEntry(entryId: string): Promise<{ ok: boolean }> {
  return req<{ ok: boolean }>(`/api/entries/${encodeURIComponent(entryId)}`, { method: 'DELETE' });
}

export async function updatePenName(penName: string): Promise<{ user_id: string; username: string; pen_name: string }> {
  return req<{ user_id: string; username: string; pen_name: string }>('/api/me', {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ pen_name: penName }),
  });
}

export async function rekey(oldPassword: string, newPassword: string): Promise<{ ok: boolean }> {
  return req<{ ok: boolean }>('/api/rekey', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ old_password: oldPassword, new_password: newPassword }),
  });
}

export function getExportUrl(
  format: 'zip' | 'json' | 'markdown' | 'vellichor' = 'zip',
  entryId?: string,
  mode: 'encrypted' | 'plaintext' = 'encrypted',
  password?: string
): string {
  const params = new URLSearchParams({ format, mode });
  if (entryId) {
    params.set('entry_id', entryId);
  }
  if (password) {
    params.set('password', password);
  }
  return `/api/entries/export?${params.toString()}`;
}

export async function importEntriesFile(
  files: File[],
  password?: string
): Promise<{ ok: boolean; total: number; imported: number; errors: string[] }> {
  const formData = new FormData();
  files.forEach((file) => formData.append('file', file));
  if (password) {
    formData.append('password', password);
  }
  const resp = await fetch('/api/entries/import', {
    method: 'POST',
    credentials: 'same-origin',
    body: formData,
  });
  if (resp.status === 401) {
    throw new Error('not_authenticated');
  }
  if (!resp.ok) {
    const text = await resp.text().catch(() => '');
    let errMsg = translate('io.importFailedFormat');
    // Server details are Chinese-only; show them only in the Chinese UI.
    if (getLang() === 'zh-TW') {
      try {
        const data = JSON.parse(text);
        if (data?.detail?.message) {
          errMsg = data.detail.message;
        } else if (typeof data?.detail === 'string') {
          errMsg = data.detail;
        }
      } catch {
        if (text) errMsg = text;
      }
    }
    throw new Error(errMsg);
  }
  return resp.json();
}

export async function importEntriesJson(entries: any[]): Promise<{ ok: boolean; total: number; imported: number; errors: string[] }> {
  return req<{ ok: boolean; total: number; imported: number; errors: string[] }>('/api/entries/import', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ entries }),
  });
}

// --- Guides: read-only Markdown in the mounted Vault -------------------------

export interface Guide { name: string; content: string }

/** The guides the notebook can offer as pages; empty when no Vault is mounted. */
export async function listGuides(): Promise<Guide[]> {
  return (await req<{ guides: Guide[] }>('/api/guides')).guides;
}

// --- Notes: pads (entryId null) and sticky notes (entryId set) ---------------

/** List the pads, or the sticky notes stuck on one entry. Finished ones are hidden by default. */
export async function listNotes(opts: { entryId?: string; includeFinished?: boolean } = {}): Promise<Note[]> {
  const params = new URLSearchParams();
  if (opts.entryId) params.set('entry_id', opts.entryId);
  if (opts.includeFinished) params.set('include_finished', 'true');
  const query = params.toString();
  const result = await req<{ notes: Note[] }>(`/api/notes${query ? `?${query}` : ''}`);
  return result.notes;
}

export async function createNote(payload: { content: string; entryId?: string | null; color?: string | null }): Promise<string> {
  const result = await req<{ note_id: string }>('/api/notes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      content: payload.content,
      entryId: payload.entryId ?? undefined,
      color: payload.color ?? undefined,
    }),
  });
  return result.note_id;
}

/** Only the keys present are changed; everything else is left as it is. */
export async function updateNote(
  noteId: string,
  patch: { content?: string; pinned?: boolean; done?: boolean; color?: string; consumedEntryId?: string | null },
): Promise<{ ok: boolean }> {
  return req<{ ok: boolean }>(`/api/notes/${encodeURIComponent(noteId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
}

export async function deleteNote(noteId: string): Promise<{ ok: boolean }> {
  return req<{ ok: boolean }>(`/api/notes/${encodeURIComponent(noteId)}`, { method: 'DELETE' });
}
