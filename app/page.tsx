'use client';

import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { registerPantryTools } from '@/lib/webmcp';
import { Plus, Leaf, Clock3, Package, Refrigerator, Snowflake, ArrowUpRight, Minus, Check, Pencil, Trash2, ShieldCheck, List, LayoutGrid, ChevronRight, CalendarClock } from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { Empty, EmptyHeader, EmptyTitle, EmptyDescription } from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { UnitPicker } from '@/components/unit-picker';
import { Toaster } from '@/components/ui/sonner';
import { toast } from 'sonner';
import { FOODS, SOURCE, STORAGE_KEY, type Item, type Location, today, addDays, remaining, freshness, validateItem, decode, useOne, saveSnapshot, foodKey, suggestedUnit, readUnitPreferences, rememberUnit, type PantryView, type FreshnessFilter, VIEW_KEY, readPantryView, filterPantry } from '@/lib/pantry';

const locations: Location[] = ['Fridge','Freezer','Pantry'];
const locationIcons = { Fridge: Refrigerator, Freezer: Snowflake, Pantry: Package };
const newDraft = () => ({ name:'', quantity:'1', unit:'items', location:'Fridge' as Location, purchased:today(), days:'', target:'', mode:'duration', suggested:false });
type Draft = ReturnType<typeof newDraft>;

export default function Home() {
  const [items,setItems] = useState<Item[]>([]);
  const itemsRef = useRef<Item[]>([]);
  const rawRef = useRef<string | null>(null);
  const [loaded,setLoaded] = useState(false);
  const [blocked,setBlocked] = useState(false);
  const [error,setError] = useState('');
  const [date,setDate] = useState('');
  const [open,setOpen] = useState(false);
  const [editing,setEditing] = useState<string | null>(null);
  const [draft,setDraft] = useState<Draft>(newDraft);
  const [formError,setFormError] = useState('');
  const [undo,setUndo] = useState<Item | null>(null);
  const [view,setView] = useState<PantryView>('list');
  const [locationFilter,setLocationFilter] = useState<Location | 'all'>('all');
  const [freshnessFilter,setFreshnessFilter] = useState<FreshnessFilter>('all');
  const [selectedId,setSelectedId] = useState<string | null>(null);
  const detailOrigin = useRef<HTMLButtonElement | null>(null);
  const selected = items.find(item=>item.id===selectedId);


  useEffect(()=>{
    const read = () => {
      try {
        const raw=localStorage.getItem(STORAGE_KEY);
        const next=decode(raw);
        rawRef.current=raw; itemsRef.current=next; setItems(next); setBlocked(false); setError('');
      } catch { setBlocked(true); setError('Your saved pantry could not be read. It has not been changed. Try reopening this page or restoring browser storage access.'); }
      setLoaded(true);
    };
    read();
    try { setView(readPantryView(localStorage)); } catch { /* Keep the default view when storage access is blocked. */ }
    const refresh=()=>setDate(today()); refresh();
    const onStorage=(event: StorageEvent)=>{ if (event.key === STORAGE_KEY || event.key === null) read(); if(event.key === VIEW_KEY || event.key === null) { try { setView(readPantryView(localStorage)); } catch { /* Keep the current view. */ } } };
    window.addEventListener('storage',onStorage);
    window.addEventListener('focus',refresh);
    document.addEventListener('visibilitychange',refresh);
    const timer=window.setInterval(refresh,1000);
    return ()=>{clearInterval(timer);window.removeEventListener('storage',onStorage);window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh);};
  },[]);

  function changeView(value: string) {
    if(value !== 'list' && value !== 'cards') return;
    setView(value);
    try { localStorage.setItem(VIEW_KEY,value); }
    catch { toast.warning('View changed, but this device could not remember your preference.'); }
  }
  function clearFilters() { setLocationFilter('all'); setFreshnessFilter('all'); }

  function persist(next: Item[]) {
    if (!loaded || blocked) return false;
    try {
      if (localStorage.getItem(STORAGE_KEY) !== rawRef.current) {
        setBlocked(true); setError('Your pantry changed in another window. Reload this page before making more changes.'); return false;
      }
      const raw=saveSnapshot(localStorage,rawRef.current,next); rawRef.current=raw;
      itemsRef.current=next; setItems(next); setError(''); return true;
    } catch { setError('Could not save your changes. Check available browser storage and try again. Your previous pantry is unchanged.'); return false; }
  }
  function rememberSavedUnit(item: Item) {
    try { rememberUnit(localStorage,item.name,item.unit); }
    catch { toast.warning('Your item was saved, but its unit preference could not be remembered on this device.'); }
  }
  const agentActions = useRef({ list: () => itemsRef.current, add: (item: Item) => false });
  agentActions.current = {
    list: () => { if (!loaded || blocked) throw new Error('Pantry storage is unavailable.'); return itemsRef.current; },
    add: (item: Item) => { let saved=false; flushSync(()=>{saved=persist([...itemsRef.current,item]);if(saved) rememberSavedUnit(item);}); return saved; },
  };
  useEffect(() => registerPantryTools({list:()=>agentActions.current.list(), add:item=>agentActions.current.add(item)}), []);

  function start(item?: Item) {
    setEditing(item?.id ?? null); setFormError('');
    setDraft(item ? {name:item.name,quantity:String(item.quantity),unit:item.unit,location:item.location,purchased:item.purchased,days:String(remaining(item.target,item.purchased)),target:item.target,mode:'date',suggested:false} : newDraft());
    setOpen(true);
  }
  function suggest(name: string) {
    const food=FOODS.find(f=>f.name.toLowerCase()===name.toLowerCase());
    let preferences = {};
    try { preferences = readUnitPreferences(localStorage); } catch { /* Pantry entry still works if preferences cannot be read. */ }
    setDraft(d=>({...d,name,
      ...(foodKey(d.name) !== foodKey(name) ? {unit:suggestedUnit(name,preferences,itemsRef.current)} : {}),
      ...(food && d.location==='Fridge' && d.mode==='duration' ? {days:String(food.days),suggested:true} : d.suggested ? {days:'',suggested:false} : {})}));
  }
  function changeLocation(location: Location) {
    setDraft(d=>({...d,location,...(d.suggested ? {days:'',suggested:false} : {})}));
  }
  function save(event: React.FormEvent) {
    event.preventDefault();
    const target=draft.mode==='date' ? draft.target : draft.days.trim() ? addDays(draft.purchased,Number(draft.days)) : '';
    const item: Item={id:editing ?? crypto.randomUUID(),name:draft.name.trim(),quantity:Number(draft.quantity),unit:draft.unit.trim(),location:draft.location,purchased:draft.purchased,target};
    try {
      validateItem(item);
      if (item.purchased > today()) throw new Error('Choose today or an earlier purchase date.');
      const next=editing ? itemsRef.current.map(i=>i.id===editing ? item : i) : [...itemsRef.current,item];
      if (editing && !itemsRef.current.some(i=>i.id===editing)) throw new Error('This item was removed in another window. Close this form and try again.');
      if(persist(next)) { rememberSavedUnit(item); setOpen(false); toast.success(editing ? 'Item updated' : `${item.name} added`); }
      else setFormError('Changes could not be saved. Check the message on your pantry.');
    } catch(e) { setFormError(e instanceof Error ? e.message : 'Check the item details.'); }
  }
  function remove(item: Item, reason: string) {
    if(persist(itemsRef.current.filter(i=>i.id!==item.id))) { if(selectedId===item.id) setSelectedId(null); setUndo(item);toast.success(`${item.name} ${reason}`); }
  }
  function consume(item: Item) {
    if (item.quantity <= 1) {remove(item,'finished'); return;}
    if(persist(useOne(itemsRef.current,item.id))) toast.success(`Updated ${item.name}`);
  }
  const summary = [
    {filter:'all' as const,label:'In pantry',count:items.length,detail:'All purchases',icon:Package,tone:''},
    {filter:'soon' as const,label:'Use soon',count:filterPantry(items,'all','soon',date).length,detail:'Today–7 days',icon:Clock3,tone:'amber'},
    {filter:'past' as const,label:'Past estimate',count:filterPantry(items,'all','past',date).length,detail:'Before today',icon:CalendarClock,tone:'rose'},
  ];
  const visible=filterPantry(items,locationFilter,freshnessFilter,date);
  const filtered=locationFilter!=='all' || freshnessFilter!=='all';
  const food=FOODS.find(f=>f.name.toLowerCase()===draft.name.toLowerCase());
  const targetPreview=draft.mode==='date' ? draft.target : draft.days.trim() ? addDays(draft.purchased,Number(draft.days)) : '';

  function card(item: Item) {
    const status=freshness(remaining(item.target,date));
    const Icon=locationIcons[item.location];
    return <article className="pantry-card" key={item.id}>
      <div className="card-top"><div className={`item-symbol ${status.tone}`}><Icon size={23}/></div><div className="item-heading"><h3>{item.name}</h3><p>{item.quantity} {item.unit} <span>·</span> {item.location}</p></div><button className="icon-button" aria-label={`Edit ${item.name}`} onClick={()=>start(item)} disabled={blocked}><Pencil size={18}/></button></div>
      <div className={`freshness ${status.tone}`}><Clock3 size={15}/><span>{status.label}</span><strong>{status.detail}</strong></div>
      <p className="item-dates">Bought {formatDate(item.purchased)} <span>·</span> Estimate {formatDate(item.target)}</p>
      <div className="card-actions"><button onClick={()=>consume(item)} disabled={blocked}><Minus size={16}/>Used one</button><button onClick={()=>remove(item,'finished')} disabled={blocked}><Check size={16}/>Finished</button><button className="discard" onClick={()=>remove(item,'removed')} aria-label={`Threw away ${item.name}`} disabled={blocked}><Trash2 size={16}/><span>Threw away</span></button></div>
    </article>;
  }
  return <>
    <header className="site-header"><a className="brand" href="/" aria-label="DigiPan home"><span className="brand-icon"><Leaf size={24}/></span>DigiPan<span className="brand-dot">.</span></a><span className="header-note">A little less food waste.</span><span className="personal-label"><span/>My kitchen</span></header>
    <main className="workspace">
      <div className="page-heading"><div><p className="eyebrow">YOUR EVERYDAY KITCHEN</p><h1>My pantry<span>.</span></h1><p className="intro">Know what you have. Use what you love.</p></div><button className="primary add-button" onClick={()=>start()} disabled={!loaded||blocked}><Plus size={21}/>Add groceries</button></div>
      {error && <div role="alert" className="error-banner">{error}</div>}
      <div className="overview summary-counts" role="group" aria-label="Filter by pantry summary">{summary.map(({filter,label,count,detail,icon:Icon,tone})=><button key={filter} className="summary-button" disabled={!loaded} aria-pressed={freshnessFilter===filter && locationFilter==='all'} onClick={()=>{setLocationFilter('all');setFreshnessFilter(filter);}}>
        <span className={`overview-icon ${tone}`}><Icon size={21}/></span><span className="summary-copy"><strong>{loaded ? count : '—'}</strong><span className="summary-label">{label}</span><span className="summary-detail">{detail}</span></span>
      </button>)}</div>
      {!loaded ? <div className="card-grid" aria-label="Loading pantry"><Skeleton className="h-48"/><Skeleton className="h-48"/></div> : blocked && !items.length ? <Empty><EmptyHeader><EmptyTitle>Your pantry is protected</EmptyTitle><EmptyDescription>We won’t replace saved items we can’t read. Resolve the storage message above and reopen DigiPan.</EmptyDescription></EmptyHeader></Empty> : !items.length ? <div className="empty-layout"><Empty className="empty-pantry"><EmptyHeader><span className="empty-number">01 / STOCK YOUR SHELVES</span><EmptyTitle className="empty-title">Your next good meal<br/>starts here.</EmptyTitle><EmptyDescription className="empty-copy">Just got back from the grocery store? Add your first few items. We’ll help you remember what to use next.</EmptyDescription></EmptyHeader><button className="primary" onClick={()=>start()}><Plus size={20}/>Add your first groceries</button><span className="small-note">A few ingredients. A good place to start.</span></Empty><div className="food-photo"><img src="/groceries.jpg" alt="Fresh vegetables ready for your next meal"/><div className="photo-caption"><span>LESS FORGOTTEN.<br/>MORE ENJOYED.</span><ArrowUpRight size={28}/></div><a className="photo-credit" href="https://unsplash.com/photos/green-chili-and-red-chili-peppers-mvu1-Gzg1tg" target="_blank" rel="noreferrer">Photo: Markus Spiske / Unsplash</a></div></div> : <>
        <div className="pantry-toolbar">
          <div className="pantry-filters">
            <div className="field"><label id="storage-filter-label">Storage</label><Select value={locationFilter} onValueChange={value=>setLocationFilter(value as Location | 'all')}><SelectTrigger aria-labelledby="storage-filter-label"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="all">All locations</SelectItem>{locations.map(location=><SelectItem key={location} value={location}>{location}</SelectItem>)}</SelectContent></Select></div>
            <div className="field"><label id="freshness-filter-label">Freshness</label><Select value={freshnessFilter} onValueChange={value=>setFreshnessFilter(value as FreshnessFilter)}><SelectTrigger aria-labelledby="freshness-filter-label"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="all">All dates</SelectItem><SelectItem value="soon">Use soon · 0–7 days</SelectItem><SelectItem value="past">Past estimate</SelectItem><SelectItem value="later">More than 7 days</SelectItem></SelectContent></Select></div>
          </div>
          <ToggleGroup type="single" value={view} onValueChange={changeView} aria-label="Pantry view" className="view-toggle"><ToggleGroupItem value="list" aria-label="List view"><List size={18}/>List</ToggleGroupItem><ToggleGroupItem value="cards" aria-label="Cards view"><LayoutGrid size={18}/>Cards</ToggleGroupItem></ToggleGroup>
        </div>
        <div className="results-heading"><p role="status">{filtered ? `${visible.length} of ${items.length}` : items.length} {items.length===1?'item':'items'} · Soonest date first</p>{filtered && <button onClick={clearFilters}>Clear filters</button>}</div>
        {!visible.length ? <Empty className="filtered-empty"><EmptyHeader><EmptyTitle>No matching groceries</EmptyTitle><EmptyDescription>Try another storage location or freshness range.</EmptyDescription></EmptyHeader><button className="primary" onClick={clearFilters}>Clear filters</button></Empty> : view==='cards' ? <div className="card-grid">{visible.map(card)}</div> : <ul className="pantry-list" aria-label="Pantry items">{visible.map(item=>{
          const status=freshness(remaining(item.target,date));
          const Icon=locationIcons[item.location];
          return <li key={item.id}><button className="pantry-row" aria-haspopup="dialog" onClick={event=>{detailOrigin.current=event.currentTarget;setSelectedId(item.id);}}>
            <span className="row-main"><span className="row-title">{item.name}</span><span className="row-meta">{item.quantity} {item.unit}<span aria-hidden="true"> · </span><Icon size={14}/>{item.location}</span></span>
            <span className={`row-freshness ${status.tone}`}><span className="sr-only">{status.label}: </span>{status.detail}</span><ChevronRight size={18} className="row-chevron"/>
          </button></li>;
        })}</ul>}
      </>}
      <footer className="pantry-footer"><p><ShieldCheck size={17}/>Saved on this device. Clearing browser data removes your pantry.</p><p>Freshness dates are estimates, not a guarantee of food safety.</p></footer>
    </main>
    {undo && <div className="undo-bar" role="status"><span>{undo.name} removed</span><button onClick={()=>{if(persist([...itemsRef.current.filter(i=>i.id!==undo.id),undo])) setUndo(null);}}>Undo</button><button aria-label="Dismiss undo" onClick={()=>setUndo(null)}>×</button></div>}
    <Sheet open={!!selected} onOpenChange={value=>{if(!value) setSelectedId(null);}}><SheetContent className="grocery-sheet" onCloseAutoFocus={event=>{if(detailOrigin.current?.isConnected){event.preventDefault();detailOrigin.current.focus();}}}>
      {selected && <><SheetHeader><p className="eyebrow">IN YOUR PANTRY</p><SheetTitle className="sheet-title detail-title">{selected.name}</SheetTitle><SheetDescription>{selected.quantity} {selected.unit} · {selected.location}</SheetDescription></SheetHeader>
        <div className="item-details"><div className={`freshness ${freshness(remaining(selected.target,date)).tone}`}><Clock3 size={17}/><span>{freshness(remaining(selected.target,date)).label}</span><strong>{freshness(remaining(selected.target,date)).detail}</strong></div>
          <dl className="detail-dates"><div><dt>Purchased</dt><dd>{formatDate(selected.purchased)}</dd></div><div><dt>Estimated date</dt><dd>{formatDate(selected.target)}</dd></div></dl>
          <button className="primary" disabled={blocked} onClick={()=>{detailOrigin.current=null;setSelectedId(null);start(selected);}}><Pencil size={18}/>Edit item</button>
          <div className="detail-actions"><button disabled={blocked} onClick={()=>consume(selected)}><Minus size={18}/>Used one</button><button disabled={blocked} onClick={()=>remove(selected,'finished')}><Check size={18}/>Finished</button><button disabled={blocked} onClick={()=>remove(selected,'removed')}><Trash2 size={18}/>Threw away</button></div>
          <p className="help-text">Freshness dates are estimates, not a guarantee of food safety.</p>
        </div></>}
    </SheetContent></Sheet>
    <Sheet open={open} onOpenChange={setOpen}><SheetContent className="grocery-sheet"><SheetHeader><p className="eyebrow">MAKE ROOM FOR SOMETHING GOOD</p><SheetTitle className="sheet-title">{editing ? 'Edit item' : 'Add groceries'}</SheetTitle><SheetDescription>Each purchase gets its own freshness countdown.</SheetDescription></SheetHeader>
      <form onSubmit={save} className="grocery-form">
        <label>Item name<input required maxLength={100} value={draft.name} onChange={e=>suggest(e.target.value)} placeholder="e.g. Eggs, green onions, rice" autoComplete="off"/></label>
        {!editing && !draft.name && <div className="quick-add"><span>QUICK PICKS</span><div>{FOODS.slice(0,4).map(f=><button type="button" key={f.name} onClick={()=>suggest(f.name)}>{f.name}<Plus size={14}/></button>)}</div></div>}
        <div className="form-row"><label>Quantity<input type="number" required min="0.000001" step="any" inputMode="decimal" value={draft.quantity} onChange={e=>setDraft({...draft,quantity:e.target.value})}/></label><UnitPicker key={foodKey(draft.name)} value={draft.unit} onChange={unit=>setDraft(d=>({...d,unit}))}/></div>
        <div className="field"><label id="location-label">Keep it in</label><Select value={draft.location} onValueChange={v=>changeLocation(v as Location)}><SelectTrigger aria-labelledby="location-label"><SelectValue/></SelectTrigger><SelectContent>{locations.map(l=><SelectItem key={l} value={l}>{l}</SelectItem>)}</SelectContent></Select></div>
        <label>Purchase date<input type="date" required max={date || today()} value={draft.purchased} onChange={e=>setDraft({...draft,purchased:e.target.value})}/></label>
        <div className="freshness-fields"><div className="field"><label id="date-mode-label">Freshness estimate</label><Select value={draft.mode} onValueChange={mode=>setDraft(d=>({...d,mode,suggested:false,target:mode==='date' ? targetPreview : d.target}))}><SelectTrigger aria-labelledby="date-mode-label"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="duration">Days from purchase</SelectItem><SelectItem value="date">Enter a package or target date</SelectItem></SelectContent></Select></div>
        {draft.mode==='duration' ? <label>Estimated shelf life (days)<input type="number" required min="0" max="36500" step="1" value={draft.days} onChange={e=>setDraft({...draft,days:e.target.value,suggested:false})} placeholder="Enter number of days"/></label> : <label>Package or target date<input type="date" required min={draft.purchased} value={draft.target} onChange={e=>setDraft({...draft,target:e.target.value,suggested:false})}/></label>}
        {food && draft.location==='Fridge' && <div className="source-note"><p>{food.condition}, at 40°F / 4°C or below. Suggested starting point: {food.days} {food.days===1?'day':'days'}.</p><a href={food.source ?? SOURCE} target="_blank" rel="noreferrer">{food.sourceName ?? 'FoodSafety.gov'} storage guidance <ArrowUpRight size={14}/></a>{draft.mode==='duration' && <button type="button" onClick={()=>setDraft({...draft,days:String(food.days),suggested:true})}>Use this estimate</button>}</div>}
        {(!food || draft.location!=='Fridge') && <p className="help-text">Use the package guidance or enter your own estimate for this storage location.</p>}
        {targetPreview && <p className="estimate-preview"><Clock3 size={17}/>Estimated date: <strong>{formatDate(targetPreview)}</strong></p>}</div>
        <p className="help-text">Estimates assume the stated storage conditions. Follow package instructions; a countdown cannot tell whether food is safe.</p>
        {formError && <p role="alert" className="form-error">{formError}</p>}
        <button type="submit" className="primary save-button" disabled={blocked}>{editing ? <Check size={19}/> : <Plus size={19}/>} {editing ? 'Save changes' : 'Add to pantry'}</button>
      </form>
    </SheetContent></Sheet><Toaster position="top-center"/>
  </>;
}
function formatDate(value: string) {return new Date(value+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});}
