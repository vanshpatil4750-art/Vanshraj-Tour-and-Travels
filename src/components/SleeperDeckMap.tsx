import { useMemo } from 'react';
import type { Berth, DeckType } from '../shared/types';

interface SleeperDeckMapProps {
  berths: Berth[];
  selectedCodes: string[];
  onToggleBerth: (berth: Berth) => void;
  allowSoldSelection?: boolean; // true inside Operator Berth & Fare Editor
  title?: string;
  compact?: boolean;
}

/**
 * Steering wheel SVG matching the clean grey redBus deck header icon.
 */
function SteeringWheelIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="w-6 h-6 text-[#9ea3ae] shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-label="Driver side"
    >
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="2.2" />
      <path d="M12 14.2V21" />
      <path d="M3.6 9.5L9.9 11.2" />
      <path d="M20.4 9.5L14.1 11.2" />
    </svg>
  );
}

export function SleeperDeckMap({
  berths,
  selectedCodes,
  onToggleBerth,
  allowSoldSelection = false,
  title,
  compact = false,
}: SleeperDeckMapProps) {
  const selectedSet = useMemo(() => new Set(selectedCodes), [selectedCodes]);

  const lowerRows = useMemo(() => buildRows(berths, 'lower'), [berths]);
  const upperRows = useMemo(() => buildRows(berths, 'upper'), [berths]);

  const renderBerth = (berth: Berth | undefined) => {
    if (!berth) {
      return <div className="h-[88px]" />;
    }

    const isSelected = selectedSet.has(berth.code);
    const isSold = berth.status === 'sold';
    const disabled = isSold && !allowSoldSelection;

    // Exact redBus vertical sleeper capsule styling matching reference image:
    // Available: pure white fill + crisp thin green border + soft green pillow bar at bottom
    // Selected: rich dark green fill + white pillow bar + white label
    // Sold: soft flat neutral grey fill + subtle "Sold" caption underneath
    let capsuleClasses =
      'bg-white border-[1.5px] border-[#2e8b57] hover:bg-emerald-50/70 cursor-pointer';
    let pillowClasses = 'bg-[#bfe6cf]';
    let codeClasses = 'text-slate-400';
    let priceText = `₹${Math.round(berth.fare)}`;
    let priceClasses = 'text-[#555b66] font-medium';

    if (isSelected) {
      capsuleClasses =
        'bg-[#166534] border-[1.5px] border-[#14532d] shadow-sm scale-[1.03] cursor-pointer';
      pillowClasses = 'bg-emerald-200';
      codeClasses = 'text-emerald-100 font-semibold';
      priceClasses = 'text-[#166534] font-bold';
    } else if (isSold) {
      capsuleClasses = allowSoldSelection
        ? 'bg-[#e6e7ea] border-[1.5px] border-slate-400 hover:border-amber-500 cursor-pointer'
        : 'bg-[#e6e7ea] border-[1.5px] border-[#e6e7ea] cursor-not-allowed';
      pillowClasses = 'bg-[#d5d7dc]';
      codeClasses = 'text-slate-400/70';
      priceText = allowSoldSelection ? `Sold · ₹${Math.round(berth.fare)}` : 'Sold';
      priceClasses = allowSoldSelection ? 'text-slate-500 font-medium' : 'text-[#9ea3ae] font-normal';
    }

    return (
      <div key={berth.code} className="flex flex-col items-center gap-1 select-none">
        <button
          type="button"
          disabled={disabled}
          onClick={() => onToggleBerth(berth)}
          title={`${berth.code} · ${berth.deck.toUpperCase()} ${berth.berthType} · ₹${Math.round(berth.fare)} (${isSold ? 'Sold' : 'Available'})`}
          className={`relative ${
            compact ? 'w-[38px] sm:w-[44px] h-[72px] sm:h-[78px]' : 'w-[42px] sm:w-[48px] h-[78px] sm:h-[86px]'
          } rounded-[6px] flex flex-col items-center justify-between py-1.5 px-1 transition-all duration-150 ${capsuleClasses}`}
        >
          <span className={`font-mono text-[9px] leading-none tracking-tight ${codeClasses}`}>
            {berth.code}
          </span>
          {/* Horizontal bottom pillow indicator matching redBus reference */}
          <span
            className={`w-[74%] h-[6px] rounded-[2px] ${pillowClasses}`}
            aria-hidden="true"
          />
        </button>
        <span className={`text-[10.5px] leading-none tabular-nums whitespace-nowrap ${priceClasses}`}>
          {priceText}
        </span>
      </div>
    );
  };

  const renderDeck = (label: string, rows: (Berth | undefined)[][], isLower: boolean) => {
    return (
      <div className="bg-[#f4f5f7] rounded-2xl p-2.5 sm:p-3 flex flex-col flex-1 min-w-[205px]">
        {/* Deck Header */}
        <div className="flex items-center justify-between px-2 pb-2.5 h-10">
          <h4 className="font-display font-bold text-[15px] text-[#1d2026] tracking-tight">
            {label}
          </h4>
          {isLower && <SteeringWheelIcon />}
        </div>

        {/* Inner white rounded deck frame matching redBus screenshot */}
        <div className="bg-white rounded-2xl border border-[#e6e7eb] px-3 sm:px-4 py-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <div className="space-y-3">
            {rows.map((row, rowIdx) => (
              <div
                key={rowIdx}
                className="grid grid-cols-[1fr_minmax(18px,1fr)_1fr_1fr] gap-x-1.5 sm:gap-x-2 items-start"
              >
                {/* Single window berth on left */}
                <div className="flex justify-center">{renderBerth(row[0])}</div>
                {/* Walking aisle spacer */}
                <div aria-hidden="true" />
                {/* Double berth pair on right */}
                <div className="flex justify-center">{renderBerth(row[1])}</div>
                <div className="flex justify-center">{renderBerth(row[2])}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-3">
      {title && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display font-bold text-base text-[#0B192C]">{title}</h3>
          <div className="flex flex-wrap items-center gap-3.5 text-xs font-medium text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3.5 h-4 rounded-[3px] bg-white border-[1.5px] border-[#2e8b57] inline-block" />
              Available
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3.5 h-4 rounded-[3px] bg-[#166534] inline-block" />
              Selected
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3.5 h-4 rounded-[3px] bg-[#e6e7ea] inline-block" />
              Sold
            </span>
          </div>
        </div>
      )}

      {/* Side-by-side Lower deck & Upper deck matching redBus reference */}
      <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 items-stretch">
        {renderDeck('Lower deck', lowerRows, true)}
        {renderDeck('Upper deck', upperRows, false)}
      </div>

      {!title && (
        <div className="flex flex-wrap items-center justify-center gap-4 pt-1 text-[11px] font-medium text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-4 rounded-[3px] bg-white border-[1.5px] border-[#2e8b57] inline-block" />
            Available
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-4 rounded-[3px] bg-[#166534] inline-block" />
            Selected
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-4 rounded-[3px] bg-[#e6e7ea] inline-block" />
            Sold
          </span>
        </div>
      )}
    </div>
  );
}

function buildRows(berths: Berth[], deck: DeckType): (Berth | undefined)[][] {
  const map = new Map<string, Berth>();
  for (const b of berths) {
    if (b.deck === deck) map.set(`${b.row}-${b.col}`, b);
  }
  const rows: (Berth | undefined)[][] = [];
  for (let r = 0; r < 6; r++) {
    rows.push([map.get(`${r}-0`), map.get(`${r}-1`), map.get(`${r}-2`)]);
  }
  return rows;
}
