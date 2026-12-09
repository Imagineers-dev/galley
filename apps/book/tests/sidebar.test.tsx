// Hiding and showing the book's sidebar: the cookie value it keeps, and the buttons on the canvas, in the breadcrumbs
// and in the inbox's rail so every page of a book can tuck the sidebar away and bring it back.
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Rail } from '../app/ui/inbox/rail';
import { Breadcrumbs } from '../app/ui/shell/breadcrumbs';
import { SidebarToggle } from '../app/ui/shell/sidebar-toggle';
import { SIDEBAR_COOKIE, sidebarOf } from '../lib/sidebar';

describe('hiding and showing the sidebar', () => {
  it('reads only "hidden" from the sidebar cookie, and treats anything else as shown', () => {
    expect(SIDEBAR_COOKIE).toBe('book_sidebar');
    expect(sidebarOf('hidden')).toBe('hidden');
    expect(sidebarOf(undefined)).toBeUndefined();
    expect(sidebarOf('')).toBeUndefined();
    expect(sidebarOf('open')).toBeUndefined();
  });

  it('draws the hide button for the canvas and the show button for the page', () => {
    const hide = renderToStaticMarkup(<SidebarToggle place="canvas" />);
    expect(hide).toContain('aria-label="Hide sidebar"');
    expect(hide).toContain('data-sidebar-toggle="hide"');

    const show = renderToStaticMarkup(<SidebarToggle place="page" />);
    expect(show).toContain('aria-label="Show sidebar"');
    expect(show).toContain('data-sidebar-toggle="show"');
  });

  it('places a show-sidebar button at the start of breadcrumbs and of the inbox rail', () => {
    const crumbs = renderToStaticMarkup(<Breadcrumbs trail={[{ label: 'Galley', to: '/galley' }, { label: 'Diary' }]} aside="3 days" />);
    expect(crumbs).toContain('data-sidebar-toggle="show"');
    expect(crumbs.indexOf('data-sidebar-toggle="show"')).toBeLessThan(crumbs.indexOf('Galley'));
    expect(crumbs).toContain('3 days');

    const rail = renderToStaticMarkup(
      <Rail folders={[{ label: 'Inbox', href: '?', on: true, n: 2 }]} needs={[{ need: 'decision', label: 'Decision', href: '?n=decision', on: false, n: 1 }]} />,
    );
    expect(rail).toContain('data-sidebar-toggle="show"');
    expect(rail.indexOf('data-sidebar-toggle="show"')).toBeLessThan(rail.indexOf('Inbox'));
  });
});
