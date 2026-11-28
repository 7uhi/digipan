'use client';

import { useRef, useState } from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const commonUnits = ['items', 'packs', 'bunches', 'bags', 'boxes', 'bottles', 'cans', 'jars'];
const moreUnits = ['pieces', 'eggs', 'grams', 'kilograms', 'ounces', 'pounds', 'milliliters', 'liters'];
const allUnits = [...commonUnits, ...moreUnits];

export function UnitPicker({ value, onChange }: { value: string; onChange: (unit: string) => void }) {
  const [expanded, setExpanded] = useState(false);
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState(() => !allUnits.includes(value));
  // Choosing "More units…" should keep the menu open to show the extra units,
  // but Select closes itself right after any choice. This skips that one close.
  const keepOpen = useRef(false);
  const visibleUnits = expanded ? allUnits : [...commonUnits, ...(moreUnits.includes(value) ? [value] : [])];

  return (
    <>
      <Select
        open={open}
        onOpenChange={(next) => {
          if (!next && keepOpen.current) {
            keepOpen.current = false;
            return;
          }
          setOpen(next);
        }}
        value={custom ? '__custom' : value}
        onValueChange={(unit) => {
          if (unit === '__more') {
            keepOpen.current = true;
            setExpanded(true);
            return;
          }
          setCustom(unit === '__custom');
          onChange(unit === '__custom' ? '' : unit);
        }}
      >
        <SelectTrigger className="unit-trigger" aria-label="Unit">
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="unit-menu" position="popper" sideOffset={6}>
          {visibleUnits.map((unit) => (
            <SelectItem key={unit} value={unit}>
              {unit}
            </SelectItem>
          ))}
          {!expanded && <SelectItem value="__more">More units…</SelectItem>}
          <SelectItem value="__custom">Other…</SelectItem>
        </SelectContent>
      </Select>
      {custom && (
        <label className="text-field custom-unit">
          <span>Custom unit</span>
          <input
            required
            maxLength={30}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            placeholder="e.g. cartons"
            autoComplete="off"
          />
        </label>
      )}
    </>
  );
}
