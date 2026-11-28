import Image from 'next/image';
import { ArrowUpRight, Plus } from 'lucide-react';
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty';
import groceries from '@/public/groceries.jpg';

export function EmptyPantry({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="empty-layout">
      <Empty className="empty-pantry">
        <EmptyHeader>
          <span className="empty-number">01 / STOCK YOUR SHELVES</span>
          <EmptyTitle className="empty-title">
            Your next good meal
            <br />
            starts here.
          </EmptyTitle>
          <EmptyDescription className="empty-copy">
            Just got back from the grocery store? Add your first few items. We’ll help you remember what to use next.
          </EmptyDescription>
        </EmptyHeader>
        <button className="primary" onClick={onAdd}>
          <Plus size={20} />
          Add your first groceries
        </button>
        <span className="small-note">A few ingredients. A good place to start.</span>
      </Empty>
      <div className="food-photo">
        <Image
          src={groceries}
          alt="Fresh vegetables ready for your next meal"
          fill
          sizes="(max-width: 700px) 100vw, 520px"
          placeholder="blur"
        />
        <div className="photo-caption">
          <span>
            LESS FORGOTTEN.
            <br />
            MORE ENJOYED.
          </span>
          <ArrowUpRight size={28} />
        </div>
        <a
          className="photo-credit"
          href="https://unsplash.com/photos/green-chili-and-red-chili-peppers-mvu1-Gzg1tg"
          target="_blank"
          rel="noreferrer"
        >
          Photo: Markus Spiske / Unsplash
        </a>
      </div>
    </div>
  );
}

export function ProtectedPantry() {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyTitle>Your pantry is protected</EmptyTitle>
        <EmptyDescription>
          We won’t replace saved items we can’t read. Resolve the storage message above and reopen DigiPan.
        </EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}

export function NoMatches({ onClear }: { onClear: () => void }) {
  return (
    <Empty className="filtered-empty">
      <EmptyHeader>
        <EmptyTitle>No matching groceries</EmptyTitle>
        <EmptyDescription>Try another storage location or freshness range.</EmptyDescription>
      </EmptyHeader>
      <button className="primary" onClick={onClear}>
        Clear filters
      </button>
    </Empty>
  );
}
