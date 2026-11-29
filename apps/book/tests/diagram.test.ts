// Diagrams: an HTML file an agent drew, shown in a frame of its own shape, read from its viewBox when attached.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { aspectOf } from '../lib/book/diagram';
import { formOf } from '../lib/book/asset-types';
import { DIAGRAM_GUIDE } from '../lib/mcp/diagram-guide';
import { throwawayDatabase } from './helpers/db';

describe('a diagram’s shape', () => {
  it('is the first svg viewBox, width over height, within bounds, and nothing without one', () => {
    expect(aspectOf('<svg viewBox="0 0 1600 900" width="100%">')).toBe(1.778);
    expect(aspectOf("<svg width='100%' viewBox='0,0,1200,1200'>")).toBe(1);
    expect(aspectOf('<svg viewBox="0 0 100 1000">')).toBe(0.25);
    expect(aspectOf('<svg width="10"><rect/></svg>')).toBeUndefined();
    expect(aspectOf('<svg viewBox="0 0 0 10">')).toBeUndefined();
  });

  it('is its own form, and the guide teaches drawing by hand', () => {
    expect(formOf({ diagram: true, file: { name: 'a.html', type: 'text/html', size: 1, hash: 'x' } })).toBe('diagram');
    expect(DIAGRAM_GUIDE).toMatch(/viewBox/);
    expect(DIAGRAM_GUIDE).toMatch(/target="_blank"/);
  });
});

let db: Awaited<ReturnType<typeof throwawayDatabase>>;
let attach: typeof import('../lib/attach');
let writer: typeof import('../lib/write');
beforeAll(async () => {
  db = await throwawayDatabase('book_diagram');
  writer = await import('../lib/write');
  attach = await import('../lib/attach');
});
afterAll(() => db.drop());

describe('attaching a diagram', () => {
  const html = (w: number, h: number) => ({ name: 'arch.html', bytes: new TextEncoder().encode(`<!doctype html><svg viewBox="0 0 ${w} ${h}"></svg>`) });
  it('keeps its shape, takes a new one with a new drawing, and stops being slides', async () => {
    await writer.write('draw', { id: 'project', kind: 'project', by: 'agent:a', replaces: null, body: { title: 'T', forWriter: 'x' } });
    await writer.write('draw', { id: 'feature:f', kind: 'feature', by: 'agent:a', replaces: null, body: { title: 'F', slug: 'f', forWriter: 'x' } });
    const first = await attach.attach('draw', 'agent:a', { title: 'Containers', slides: true, place: { feature: 'feature:f' }, file: html(1600, 900) });
    expect(first.body).toMatchObject({ slides: true });
    const drawn = await attach.attach('draw', 'agent:a', { asset: first.id, diagram: true });
    expect(drawn.body).toMatchObject({ diagram: true });
    expect(drawn.body.slides).toBeUndefined();
    expect(drawn.body.aspect).toBe(1.778); // the drawing already in the book gives its shape
    const again = await attach.attach('draw', 'agent:a', { asset: first.id, file: html(1200, 1200) });
    expect(again.body).toMatchObject({ diagram: true, aspect: 1 });
    const notHtml = attach.attach('draw', 'agent:a', { title: 'Pic', diagram: true, place: { feature: 'feature:f' }, file: { name: 'a.png', bytes: new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1]) } });
    await expect(notHtml).rejects.toThrow(/A diagram is an HTML file/);
  });
});
