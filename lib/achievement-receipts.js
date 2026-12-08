// Notification receipts do not change achievement eligibility.
export function initAwardReceipts(db){
 db.exec("CREATE TABLE IF NOT EXISTS achievement_receipts(user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,lesson_id INTEGER NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,PRIMARY KEY(user_id,lesson_id))");
 // Existing achievements are historical, not new awards on the first upgraded visit.
 db.prepare("INSERT OR IGNORE INTO achievement_receipts(user_id,lesson_id) SELECT user_id,lesson_id FROM progress WHERE completed=1 AND homework_url IS NOT NULL AND length(homework_url)>0").run();
}
export function firstAchievement(db,userId,lessonId,title){
 const row=db.prepare("SELECT p.completed,p.homework_url FROM progress p JOIN lessons l ON l.id=p.lesson_id JOIN courses c ON c.id=l.course_id WHERE p.user_id=? AND p.lesson_id=? AND l.published=1 AND c.active IN (1,2)").get(userId,lessonId);
 if(row?.completed!==1||!row.homework_url)return null;
 const result=db.prepare("INSERT OR IGNORE INTO achievement_receipts(user_id,lesson_id) VALUES(?,?)").run(userId,lessonId);
 return result.changes?{lesson_id:lessonId,title:title+' Boss'}:null;
}
