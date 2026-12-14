import test from 'node:test';
import assert from 'node:assert/strict';
import {today,addDays,remaining,freshness,validDate,decode,encode,consumeOne,stepQuantity,validateItem,saveSnapshot,STORAGE_KEY} from '../lib/pantry.ts';
const egg={id:'eggs-1',name:'Eggs',quantity:2.5,unit:'eggs',location:'Fridge',purchased:'2026-09-01',target:'2026-09-22'};
test('freshness thresholds and inclusive use-soon range',()=>{
 for(const [days,label] of [[8,'Estimated freshness'],[7,'Use within a week'],[4,'Use within a week'],[3,'Use within 3 days'],[1,'Use within 3 days'],[0,'Estimated date today'],[-1,'Past estimated date']]) assert.equal(freshness(days).label,label);
});
test('calendar arithmetic survives DST, leap dates, and year boundaries',()=>{
 assert.equal(remaining('2026-03-09','2026-03-07'),2);
 assert.equal(remaining('2026-11-02','2026-10-31'),2);
 assert.equal(addDays('2028-02-28',1),'2028-02-29');
 assert.equal(addDays('2026-12-31',1),'2027-01-01');
 assert.equal(today(new Date(2026,8,19,23,59)),'2026-09-19');
 assert.equal(addDays('2026-02-30',2),'');
 assert.equal(addDays('2026-01-01',1.5),'');
 assert.equal(validDate('2026-02-29'),false);
});
test('separate purchases and fractional quantities survive save/reload',()=>{
 const second={...egg,id:'eggs-2',purchased:'2026-09-03',target:'2026-09-24'};
 assert.deepEqual(decode(encode([egg,second])),[egg,second]);
 const updated=consumeOne([egg,second],egg.id);
 assert.equal(updated[0].quantity,1.5);
 assert.equal(updated[0].target,egg.target);
 assert.deepEqual(updated[1],second);
 assert.deepEqual(consumeOne([{...egg,quantity:.5}],egg.id),[]);
});
test('whole-unit steps preserve fractional remainders through save and reload',()=>{
 for(const [quantity,expected] of [[1.1,.1],[1.0000001,.0000001],[2.12345678,1.12345678]]) {
   const [item]=decode(encode(consumeOne([{...egg,quantity}],egg.id)));
   assert.equal(item.quantity,expected);
   assert.equal(stepQuantity(item.quantity,1),quantity);
 }
});
test('editing quantity preserves manually chosen target dates',()=>{
 const edited={...egg,quantity:5,target:'2026-09-09'};
 assert.equal(decode(encode(consumeOne([edited],egg.id)))[0].target,'2026-09-09');
});
test('invalid items and malformed snapshots are rejected',()=>{
 for(const change of [{name:''},{quantity:0},{quantity:-1},{quantity:NaN},{location:'Garage'},{target:'2026-08-01'},{purchased:'not-a-date'}]) assert.throws(()=>validateItem({...egg,...change}));
 for(const raw of ['invalid','null','{}','{"version":2,"items":[]}',JSON.stringify({version:1,items:[egg,egg]})]) assert.throws(()=>decode(raw));
 assert.deepEqual(decode(null),[]);
 assert.deepEqual(decode(encode([])),[]);
});
test('saving is atomic from the app perspective; failures leave previous state intact',()=>{
 let raw=null;
 const storage={getItem:key=>{assert.equal(key,STORAGE_KEY);return raw;},setItem:(_key,next)=>{raw=next;}};
 const first=saveSnapshot(storage,null,[egg]);
 assert.throws(()=>saveSnapshot(storage,first,[egg,egg]),/Duplicate/);
 assert.deepEqual(decode(raw),[egg]);
 const removed=saveSnapshot(storage,first,[]);
 assert.deepEqual(decode(raw),[]);
 saveSnapshot(storage,removed,[egg]); // undo
 assert.deepEqual(decode(raw),[egg]);
 assert.throws(()=>saveSnapshot(storage,null,[]),/another window/);
 assert.deepEqual(decode(raw),[egg]);
 assert.throws(()=>saveSnapshot({...storage,setItem:()=>{throw Error('QuotaExceeded');}},raw,[]));
 assert.deepEqual(decode(raw),[egg]);
});

test('unit defaults prioritize remembered choices, existing purchases, then catalog', async()=>{
 const {suggestedUnit}=await import('../lib/pantry.ts');
 assert.equal(suggestedUnit(' GREEN   ONIONS ',{},[]),'bunches');
 assert.equal(suggestedUnit('Spinach',{},[]),'items');
 assert.equal(suggestedUnit('spinach',{},[{...egg,name:'Spinach',unit:'bags'}]),'bags');
 assert.equal(suggestedUnit('EGGS',{eggs:'cartons'},[egg]),'cartons');
 assert.equal(suggestedUnit('toString',{},[]),'items');
});
test('unit preferences survive pantry removal and preserve unrelated preferences', async()=>{
 const {rememberUnit,readUnitPreferences,suggestedUnit}=await import('../lib/pantry.ts');
 let raw=null;
 const storage={getItem:()=>raw,setItem:(_key,value)=>{raw=value;}};
 rememberUnit(storage,'Spinach','bags');
 rememberUnit(storage,' Green   Onions ','packs');
 assert.equal(suggestedUnit('spinach',readUnitPreferences(storage),[]),'bags');
 rememberUnit(storage,'SPINACH','bunches');
 const preferences=readUnitPreferences(storage);
 assert.equal(preferences.spinach,'bunches');
 assert.equal(preferences['green onions'],'packs');
});
test('invalid or unwritable unit preferences do not overwrite existing data', async()=>{
 const {rememberUnit}=await import('../lib/pantry.ts');
 let raw='broken preferences';
 const storage={getItem:()=>raw,setItem:(_key,value)=>{raw=value;}};
 assert.throws(()=>rememberUnit(storage,'Spinach','bags'));
 assert.equal(raw,'broken preferences');
 assert.throws(()=>rememberUnit({getItem:()=>null,setItem:()=>{throw Error('QuotaExceeded');}},'Spinach','bags'));
});

test('storage and freshness filters intersect, sort by date, and preserve inventory', async()=>{
 const {filterPantry}=await import('../lib/pantry.ts');
 const date='2026-09-21';
 const items=[{...egg,id:'later',target:'2026-09-29'}, {...egg,id:'week',target:'2026-09-28'}, {...egg,id:'past',target:'2026-09-20'}, {...egg,id:'today',target:date}, {...egg,id:'frozen',location:'Freezer',target:'2026-09-23'}];
 const original=structuredClone(items);
 assert.deepEqual(filterPantry(items,'all','all',date).map(i=>i.id),['past','today','frozen','week','later']);
 assert.deepEqual(filterPantry(items,'Fridge','soon',date).map(i=>i.id),['today','week']);
 assert.deepEqual(filterPantry(items,'all','past',date).map(i=>i.id),['past']);
 assert.deepEqual(filterPantry(items,'all','later',date).map(i=>i.id),['later']);
 assert.deepEqual(filterPantry(items,'Pantry','soon',date),[]);
 assert.deepEqual(items,original);
});
test('view preference defaults to list and restores only recognized values', async()=>{
 const {readPantryView}=await import('../lib/pantry.ts');
 for(const value of [null,'list','invalid']) assert.equal(readPantryView({getItem:()=>value}),'list');
 assert.equal(readPantryView({getItem:()=> 'cards'}),'cards');
 assert.equal(readPantryView({getItem:()=>{throw Error('Storage blocked');}}),'list');
});

test('quantities use singular units for exactly one built-in unit', async()=>{
 const {formatQuantity}=await import('../lib/pantry.ts');
 assert.equal(formatQuantity(1,'packs'),'1 pack');
 assert.equal(formatQuantity(1,'bunches'),'1 bunch');
 assert.equal(formatQuantity(2,'packs'),'2 packs');
 assert.equal(formatQuantity(0.5,'liters'),'0.5 liters');
 assert.equal(formatQuantity(1,'cartons'),'1 carton');
 assert.equal(formatQuantity(1,'sleeves'),'1 sleeves');
});
test('next-day refresh lands on local midnight', async()=>{
 const {msUntilNextDay}=await import('../lib/pantry.ts');
 assert.equal(msUntilNextDay(new Date(2026,8,19,23,59,0)),60000);
 assert.equal(msUntilNextDay(new Date(2026,8,19,0,0,0)),86400000);
});
