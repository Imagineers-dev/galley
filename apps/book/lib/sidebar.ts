// Whether the reader hid the book's sidebar, kept in a cookie; without one the sidebar is shown.
export const SIDEBAR_COOKIE = 'book_sidebar';
export type SidebarState = 'hidden';
export const sidebarOf = (value: string | undefined): SidebarState | undefined => (value === 'hidden' ? 'hidden' : undefined);
