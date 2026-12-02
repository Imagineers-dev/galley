-- What sorting meetings into books keeps, outside every book: the meetings waiting in Arriving, the editor's rules,
-- the examples the sorting agent learns from, moves between books, where each meeting was placed, and how far Galley
-- has read from each recorder. One row per (kind, id); a change is a new row, and the latest wins. `gone` marks a row
-- taken away (a meeting filed out of Arriving, a rule removed). A waiting meeting's words are kept in the files table
-- under the name "~arriving", which is never a book's name.
CREATE TABLE IF NOT EXISTS sorting (
  kind  LowCardinality(String),
  id    String,
  body  String,
  gone  UInt8,
  at    DateTime64(3, 'UTC')
) ENGINE = MergeTree ORDER BY (kind, id, at)
