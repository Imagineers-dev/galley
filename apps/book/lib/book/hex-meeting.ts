// A meeting as Hex shows it (`hex meetings show <id> --json`, JSON version 1) turned into a meeting arriving in
// Galley. Only a finished meeting comes in: complete, with its final transcript. Pure.
import type { Chapter } from './meeting-types';

type HexEntry = { source: 'microphone' | 'system'; start_ms: number; text: string; speaker?: string };
type HexChapter = { title: string; start_ms: number };
export type HexMeeting = {
  id: string; title: string; timestamp_ms: number; duration_ms: number;
  status: string; transcript_source: string; speakers?: { id: string; name: string }[];
};
export type HexShow = { version: number; meeting: HexMeeting; notes: { title: string; summary: string } | null; chapters?: HexChapter[]; entries: HexEntry[] };

/** Whether Hex has finished with a meeting: stopped, and its final transcript written. */
export const isFinished = (m: HexMeeting) => m.status === 'complete' && m.transcript_source === 'final';

const oneLine = (s: string, most: number) => s.replace(/\s+/g, ' ').trim().slice(0, most);

/** The meeting as it arrives in Galley, or null when Hex is not finished with it or it says nothing. */
export function fromHex(show: HexShow) {
  const m = show.meeting;
  if (show.version !== 1 || !isFinished(m) || !show.entries.length) return null;
  const names = new Map((m.speakers ?? []).map((s) => [s.id, oneLine(s.name, 120)]));
  const people = [...new Set(names.values())].filter(Boolean).slice(0, 50);
  const seconds = Math.floor(m.duration_ms / 1000);
  const chapters: Chapter[] = (show.chapters ?? []).slice(0, 100)
    .map((c) => ({ title: oneLine(c.title, 200) || 'Untitled', at: Math.min(seconds, Math.floor(c.start_ms / 1000)) }));
  const summary = show.notes?.summary?.trim().slice(0, 2_000);
  return {
    source: 'hex' as const,
    sourceId: m.id,
    title: oneLine(show.notes?.title || m.title || 'Meeting', 200) || 'Meeting',
    startedAt: new Date(m.timestamp_ms).toISOString(),
    endedAt: new Date(m.timestamp_ms + seconds * 1000).toISOString(),
    ...(people.length ? { people } : {}),
    ...(summary ? { summary } : {}),
    chapters,
    turns: show.entries.map((e) => ({
      at: Math.floor(e.start_ms / 1000),
      who: (e.speaker && names.get(e.speaker)) || (e.source === 'microphone' ? 'You' : 'Them'),
      text: e.text.slice(0, 20_000),
    })),
  };
}
