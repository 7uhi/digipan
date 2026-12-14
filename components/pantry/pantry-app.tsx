'use client';

import { useRef, useState } from 'react';
import { HardDrive, Plus, Search } from 'lucide-react';
import { toast } from 'sonner';
import { usePantry } from '@/hooks/use-pantry';
import { useToday } from '@/hooks/use-today';
import { foodKey, filterPantry, type Item, type Location } from '@/lib/pantry';
import { groupPantry } from '@/lib/pantry-display';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { BackupPanel } from './backup-panel';
import { EmptyPantry, NoMatches, ProtectedPantry } from './empty-pantry';
import { ItemDetailsSheet } from './item-details-sheet';
import { ItemFormSheet } from './item-form-sheet';
import { PantrySection, UseTodayCard } from './pantry-rows';
import { LOCATIONS, type ItemActions } from './shared';

export function PantryApp() {
  const pantry = usePantry();
  const { loaded, blocked, items } = pantry;
  const date = useToday();
  const [backups, setBackups] = useState(false);
  const backupTrigger = useRef<HTMLButtonElement>(null);
  const [query, setQuery] = useState('');
  const [locationFilter, setLocationFilter] = useState<Location | 'all'>('all');
  const [form, setForm] = useState<{ open: boolean; item: Item | null }>({ open: false, item: null });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // The row that opened the details sheet, so focus can return to it.
  const detailOrigin = useRef<HTMLElement | null>(null);

  const selected = items.find((item) => item.id === selectedId);
  const search = foodKey(query);
  const matches = (item: Item) => foodKey(item.name).includes(search);
  const visible = filterPantry(search ? items.filter(matches) : items, locationFilter, 'all', date);
  const groups = groupPantry(visible, date);
  const showList = loaded && !blocked && items.length > 0;

  function showAll() {
    setLocationFilter('all');
    setQuery('');
  }

  function openForm(item: Item | null = null) {
    setForm({ open: true, item });
  }

  function openItem(item: Item, origin: HTMLElement) {
    detailOrigin.current = origin;
    setSelectedId(item.id);
  }

  function saveItem(item: Item, replacingId: string | null, another: boolean) {
    const unitRemembered = pantry.save(item, replacingId, form.item); // throws to the form on failure
    if (!matches(item) || (locationFilter !== 'all' && item.location !== locationFilter)) showAll();
    if (!another) {
      setForm((f) => ({ ...f, open: false }));
      toast.success(replacingId ? 'Item updated' : `${item.name} added`);
    }
    if (!unitRemembered) toast.warning('Your item was saved, but its unit preference could not be remembered on this device.');
  }

  function removeItem(item: Item, reason: 'finished' | 'tossed') {
    if (!pantry.remove(item)) return;
    if (selectedId === item.id) setSelectedId(null);
    announceRemoval(item, reason);
  }

  function announceRemoval(item: Item, reason: 'finished' | 'tossed') {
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
        toast.success(`Used one ${item.name}`);
      }
    },
    onFinish: (item) => removeItem(item, 'finished'),
    onDiscard: (item) => removeItem(item, 'tossed'),
  };

  return (
    <>
      <main className="workspace">
        {pantry.error && (
          <div role="alert" className="error-banner">
            {pantry.error}
          </div>
        )}

        {loaded && !blocked && (
          <div className="pantry-tools">
            {showList && (
              <label className="pantry-search">
                <Search size={18} aria-hidden="true" />
                <input type="search" aria-label="Search pantry" placeholder="Search pantry" value={query} onChange={e => setQuery(e.target.value)} />
              </label>
            )}
            <button className="chip" aria-haspopup="dialog" ref={backupTrigger} onClick={() => setBackups(true)}>
              <HardDrive size={17} aria-hidden="true" /> Backups
            </button>
          </div>
        )}
        {!loaded ? (
          <div className="loading-rows" aria-label="Loading pantry" role="status">
            <span />
            <span />
            <span />
          </div>
        ) : blocked ? (
          <ProtectedPantry />
        ) : !items.length ? (
          <EmptyPantry onAdd={() => openForm()} disabled={blocked} />
        ) : (
          <>
            <div className="location-chips" role="group" aria-label="Show items in">
              {(['all', ...LOCATIONS] as const).map((place) => (
                <button
                  key={place}
                  className="chip"
                  aria-pressed={locationFilter === place}
                  onClick={() => setLocationFilter(place)}
                >
                  {place === 'all' ? 'All' : place}
                </button>
              ))}
            </div>

            {!visible.length ? (
              <NoMatches place={search ? undefined : locationFilter} onClear={showAll} />
            ) : (
              <>
                {groups.hero && (
                  <UseTodayCard
                    item={groups.hero}
                    date={date}
                    disabled={blocked}
                    onOpen={openItem}
                    onUseOne={actions.onUseOne}
                    onDiscard={actions.onDiscard}
                  />
                )}
                <PantrySection title="This week" items={groups.thisWeek} date={date} count onOpen={openItem} />
                <PantrySection title="Later" items={groups.later} date={date} onOpen={openItem} />
              </>
            )}
          </>
        )}
      </main>

      {showList && (
        <button className="add-fab" onClick={() => openForm()} aria-label="Add groceries">
          <Plus size={28} strokeWidth={2.6} aria-hidden="true" />
        </button>
      )}

      <BottomSheet
        open={backups}
        onOpenChange={setBackups}
        title="Pantry backups"
        focusSheet
        onCloseAutoFocus={event => {
          event.preventDefault();
          backupTrigger.current?.focus();
        }}
      >
        <BackupPanel count={items.length} blocked={blocked} onClose={() => setBackups(false)} onRestore={() => {
          toast.dismiss();
          pantry.clearError();
          setSelectedId(null);
          showAll();
        }} />
      </BottomSheet>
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
