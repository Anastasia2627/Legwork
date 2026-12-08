import test from 'node:test';
import assert from 'node:assert/strict';
import Database from 'better-sqlite3';
import {initDiscounts,quoteDiscount,reserveDiscount,discountedItems} from '../lib/discounts.js';
test('promo price calculation respects scope and never creates a free purchase',()=>{
 assert.deepEqual(discountedItems([{kind:'lesson',id:1,amount:1000},{kind:'bundle',id:2,amount:2000}],{scope:'lesson',kind:'percent',value:25}),[{kind:'lesson',id:1,amount:750,discount:250},{kind:'bundle',id:2,amount:2000,discount:0}]);
 assert.equal(discountedItems([{kind:'lesson',id:1,amount:1000}],{scope:'all',kind:'fixed',value:2000})[0].amount,1);
});
test('promo usage is reserved once per group and released only if all discounted orders cancel',()=>{
 const db=new Database(':memory:');db.exec("CREATE TABLE users(id INTEGER PRIMARY KEY);CREATE TABLE orders(id INTEGER PRIMARY KEY,status TEXT);INSERT INTO users VALUES(1),(2);INSERT INTO orders VALUES(1,'pending'),(2,'pending')");
 try{initDiscounts(db);db.prepare("INSERT INTO promo_codes(code,kind,value,scope,enabled,expires_at,max_uses,per_user,created_at) VALUES('SAVE20','percent',20,'all',1,?,1,1,?)").run(Date.now()+60000,Date.now());
 const items=[{kind:'lesson',id:1,amount:1000},{kind:'lesson',id:2,amount:1000}];
 const q=quoteDiscount(db,1,'save20',items);assert.equal(q.total,1600);
 reserveDiscount(db,q,1,[{id:1},{id:2}]);assert.throws(()=>quoteDiscount(db,2,'SAVE20',items));
 db.exec("UPDATE orders SET status='cancelled' WHERE id=1");assert.throws(()=>quoteDiscount(db,2,'SAVE20',items));
 db.exec("UPDATE orders SET status='cancelled' WHERE id=2");assert.equal(quoteDiscount(db,2,'SAVE20',items).total,1600);
 db.exec("UPDATE promo_codes SET enabled=0");assert.throws(()=>quoteDiscount(db,2,'SAVE20',items));
 }finally{db.close()}
});

test('assigned promo cannot be redeemed by another account',()=>{const db=new Database(':memory:');try{db.exec("CREATE TABLE users(id INTEGER PRIMARY KEY);CREATE TABLE orders(id INTEGER PRIMARY KEY,status TEXT);INSERT INTO users VALUES(1),(2)");initDiscounts(db);db.prepare("INSERT INTO promo_codes(code,kind,value,scope,enabled,expires_at,max_uses,per_user,created_at,assigned_user_id) VALUES('PRIVATE10','percent',10,'all',1,?,1,1,?,1)").run(Date.now()+60000,Date.now());const rows=[{kind:'lesson',id:1,amount:1000}];assert.equal(quoteDiscount(db,1,'PRIVATE10',rows).total,900);assert.throws(()=>quoteDiscount(db,2,'PRIVATE10',rows));}finally{db.close()}});

test('promo product scope and minimum order value respect actual basket items',()=>{
 const rows=[{kind:'lesson',id:1,amount:1000},{kind:'lesson',id:2,amount:2000}];
 const coupon={scope:'all',kind:'percent',value:20,product_keys:'["lesson:2"]',minimum_amount:2500};
 assert.equal(discountedItems(rows,coupon)[0].discount,0);
 assert.equal(discountedItems(rows,coupon)[1].discount,400);
 assert.throws(()=>discountedItems([rows[0]],coupon));
});

test('unlimited public promo still enforces per-account limits and scheduled starts',()=>{
 const db=new Database(':memory:');try{
 db.exec("CREATE TABLE users(id INTEGER PRIMARY KEY);CREATE TABLE orders(id INTEGER PRIMARY KEY,status TEXT);INSERT INTO users VALUES(1),(2);INSERT INTO orders VALUES(1,'pending')");
 initDiscounts(db);
 db.prepare("INSERT INTO promo_codes(code,kind,value,scope,enabled,expires_at,max_uses,per_user,created_at,starts_at) VALUES('UNLIMITED','percent',10,'all',1,0,0,1,?,?)").run(Date.now(),Date.now()+60000);
 const items=[{kind:'lesson',id:1,amount:1000}];
 assert.throws(()=>quoteDiscount(db,1,'UNLIMITED',items));
 db.prepare("UPDATE promo_codes SET starts_at=0 WHERE code='UNLIMITED'").run();
 const q=quoteDiscount(db,1,'UNLIMITED',items);assert.equal(q.total,900);
 reserveDiscount(db,q,1,[{id:1}]);
 assert.throws(()=>quoteDiscount(db,1,'UNLIMITED',items));
 assert.equal(quoteDiscount(db,2,'UNLIMITED',items).total,900);
 }finally{db.close()}
});
