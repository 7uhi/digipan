'use client';

import { useRef, useState } from 'react';
import { Plus, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Skeleton } from '@/components/ui/skeleton';
import { usePantry, usePantryView } from '@/hooks/use-pantry';
import { useSyncStatus } from '@/hooks/use-sync';
import { useToday } from '@/hooks/use-today';
import { filterPantry, type FreshnessFilter, type Item, type Location } from '@/lib/pantry';
import { EmptyPantry, NoMatches, ProtectedPantry } from './empty-pantry';
import { ItemDetailsSheet } from './item-details-sheet';
import { ItemFormSheet } from './item-form-sheet';
import { PantryCards, type ItemActions } from './pantry-cards';
import { PantryList } from './pantry-list';
import { PantryToolbar } from './pantry-toolbar';
import { SummaryCounts } from './summary-counts';

export function PantryApp() {
  const pantry = usePantry();
  const { loaded, blocked, items } = pantry;
  const date = useToday();
  const sync = useSyncStatus();
  const [view, setView] = usePantryView();
  const [locationFilter, setLocationFilter] = useState<Location | 'all'>('all');
  const [freshnessFilter, setFreshnessFilter] = useState<FreshnessFilter>('all');
  const [form, setForm] = useState<{ open: boolean; item: Item | null }>({ open: false, item: null });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // The list row that opened the details sheet, so focus can return to it.
  const detailOrigin = useRef<HTMLElement | null>(null);

  const selected = items.find((item) => item.id === selectedId);
  const visible = filterPantry(items, locationFilter, freshnessFilter, date);
  const filtered = locationFilter !== 'all' || freshnessFilter !== 'all';

  function clearFilters() {
    setLocationFilter('all');
    setFreshnessFilter('all');
  }

  function changeView(next: typeof view) {
    if (!setView(next)) toast.warning('View changed, but this device could not remember your preference.');
  }

  function openForm(item: Item | null = null) {
    setForm({ open: true, item });
  }

  function saveItem(item: Item, replacingId: string | null) {
    const unitRemembered = pantry.save(item, replacingId); // throws to the form on failure
    setForm((f) => ({ ...f, open: false }));
    toast.success(replacingId ? 'Item updated' : `${item.name} added`);
    if (!unitRemembered) toast.warning('Your item was saved, but its unit preference could not be remembered on this device.');
  }

  function removeItem(item: Item, reason: 'finished' | 'removed') {
    if (!pantry.remove(item)) return;
    if (selectedId === item.id) setSelectedId(null);
    announceRemoval(item, reason);
  }

  function announceRemoval(item: Item, reason: 'finished' | 'removed') {
    toast.success(`${item.name} ${reason}`, {
      duration: 8000,
      action: { label: 'Undo', onClick: () => pantry.restore(item) },
    });
  }

  const actions: ItemActions = {
    onEdit: (item) => {
      // Editing from the details sheet: close it without returning focus to the row.
      detailOrigin.current = null;
      setSelectedId(null);
      openForm(item);
    },
    onUseOne: (item) => {
      const result = pantry.consume(item);
      if (result === 'finished') {
        if (selectedId === item.id) setSelectedId(null);
        announceRemoval(item, 'finished');
      } else if (result === 'updated') {
        toast.success(`Updated ${item.name}`);
      }
    },
    onFinish: (item) => removeItem(item, 'finished'),
    onDiscard: (item) => removeItem(item, 'removed'),
  };

  return (
    <>
      <main className="workspace">
        <div className="page-heading">
          <div>
            <p className="eyebrow">YOUR EVERYDAY KITCHEN</p>
            <h1>
              My pantry<span>.</span>
            </h1>
            <p className="intro">Know what you have. Use what you love.</p>
          </div>
          <button className="primary add-button" onClick={() => openForm()} disabled={!loaded || blocked}>
            <Plus size={21} />
            Add groceries
          </button>
        </div>

        {pantry.error && (
          <div role="alert" className="error-banner">
            {pantry.error}
          </div>
        )}

        <SummaryCounts
          items={items}
          date={date}
          loaded={loaded}
          activeFilter={locationFilter === 'all' ? freshnessFilter : null}
          onSelect={(filter) => {
            // Reset storage so the results match the count that was tapped.
            setLocationFilter('all');
            setFreshnessFilter(filter);
          }}
        />

        {!loaded ? (
          <div className="card-grid" aria-label="Loading pantry">
            <Skeleton className="h-48" />
            <Skeleton className="h-48" />
          </div>
        ) : blocked ? (
          <ProtectedPantry />
        ) : !items.length ? (
          <EmptyPantry onAdd={() => openForm()} />
        ) : (
          <>
            <PantryToolbar
              location={locationFilter}
              freshness={freshnessFilter}
              view={view}
              onLocationChange={setLocationFilter}
              onFreshnessChange={setFreshnessFilter}
              onViewChange={changeView}
            />
            <div className="results-heading">
              <p role="status">
                {filtered ? `${visible.length} of ${items.length}` : items.length} {items.length === 1 ? 'item' : 'items'} ·
                Soonest date first
              </p>
              {filtered && <button onClick={clearFilters}>Clear filters</button>}
            </div>
            {!visible.length ? (
              <NoMatches onClear={clearFilters} />
            ) : view === 'cards' ? (
              <PantryCards items={visible} date={date} disabled={blocked} {...actions} />
            ) : (
              <PantryList
                items={visible}
                date={date}
                onOpen={(item, origin) => {
                  detailOrigin.current = origin;
                  setSelectedId(item.id);
                }}
              />
            )}
          </>
        )}

        <footer className="pantry-footer">
          <p>
            <ShieldCheck size={17} />
            {sync.email
              ? `Backed up to ${sync.email} and saved on this device.`
              : 'Saved on this device. Clearing browser data removes your pantry.'}
          </p>
          <p>Freshness dates are estimates, not a guarantee of food safety.</p>
        </footer>
      </main>

      <ItemDetailsSheet
        item={selected}
        date={date}
        disabled={blocked}
        onClose={() => setSelectedId(null)}
        returnFocusTo={() => detailOrigin.current}
        {...actions}
      />
      <ItemFormSheet
        open={form.open}
        onOpenChange={(open) => setForm((f) => ({ ...f, open }))}
        item={form.item}
        items={items}
        date={date}
        disabled={blocked}
        onSave={saveItem}
      />
    </>
  );
}
