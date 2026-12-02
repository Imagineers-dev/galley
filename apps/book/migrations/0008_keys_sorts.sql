-- A key may sort meetings: it reads the meetings waiting in Arriving and each book's outline, and files meetings into
-- books, but reads no book's records. Older keys sort nothing.
ALTER TABLE keys ADD COLUMN IF NOT EXISTS sorts UInt8 DEFAULT 0
