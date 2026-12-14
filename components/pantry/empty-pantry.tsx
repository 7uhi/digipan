import { Carrot, Egg, Lock, Milk, Plus } from 'lucide-react';

export function EmptyPantry({ onAdd, disabled }: { onAdd: () => void; disabled: boolean }) {
  return (
    <div className="empty-state">
      <div className="empty-blobs" aria-hidden="true">
        <span style={{ background: '#FFF1C9' }}>
          <Egg size={30} strokeWidth={1.8} />
        </span>
        <span style={{ background: '#DFF2DC' }}>
          <Carrot size={34} strokeWidth={1.8} />
        </span>
        <span style={{ background: '#DDECFB' }}>
          <Milk size={30} strokeWidth={1.8} />
        </span>
      </div>
      <h2>Your pantry is empty</h2>
      <p>Add what you bought and we’ll tell you what to use first.</p>
      <button className="primary-button" onClick={onAdd} disabled={disabled}>
        <Plus size={20} strokeWidth={2.8} aria-hidden="true" />
        Add groceries
      </button>
    </div>
  );
}

export function ProtectedPantry() {
  return (
    <div className="empty-state">
      <div className="empty-blobs single" aria-hidden="true">
        <span style={{ background: '#FFE3D8' }}>
          <Lock size={30} strokeWidth={1.8} />
        </span>
      </div>
      <h2>Your pantry is protected</h2>
      <p>We won’t replace saved items we can’t read. Resolve the message above and reopen DigiPan.</p>
    </div>
  );
}

export function NoMatches({ place, onClear }: { place?: string; onClear: () => void }) {
  return (
    <div className="empty-state compact">
      <h2>{place ? 'Nothing in the ' + place.toLowerCase() : 'No matching groceries'}</h2>
      <button className="secondary-button" onClick={onClear}>
        Show all
      </button>
    </div>
  );
}
