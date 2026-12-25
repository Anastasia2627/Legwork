export function watchPositions(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS watch_positions(
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    lesson_id INTEGER NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
    clip TEXT NOT NULL, source_digest TEXT NOT NULL, seconds INTEGER NOT NULL,
    updated_at INTEGER NOT NULL, PRIMARY KEY(user_id,lesson_id,clip))`);
  const read = db.prepare('SELECT seconds FROM watch_positions WHERE user_id=? AND lesson_id=? AND clip=? AND source_digest=?');
  const write = db.prepare(`INSERT INTO watch_positions VALUES(?,?,?,?,?,?)
    ON CONFLICT(user_id,lesson_id,clip) DO UPDATE SET source_digest=excluded.source_digest,
    seconds=excluded.seconds,updated_at=excluded.updated_at`);
  return {
    read: (...key) => read.get(...key)?.seconds || 0,
    save(row, seconds) {
      if (!Number.isSafeInteger(seconds) || seconds < 0 || seconds > 86400) return;
      write.run(row.user_id,row.lesson_id,row.clip,row.source_digest,seconds,Date.now());
    }
  };
}
