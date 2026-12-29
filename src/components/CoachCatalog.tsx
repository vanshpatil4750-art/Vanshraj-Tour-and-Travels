import { useMemo, useState } from 'react';
import { ArrowUpDown, ChevronLeft, ChevronRight, Search, SlidersHorizontal, X } from 'lucide-react';
import type { CoachRecord } from '../shared/types';
import { CoachCard } from './CoachCard';

interface CoachCatalogProps {
  coaches: CoachRecord[];
  fromCity: string;
  toCity: string;
  journeyDate: string;
  onSelectCoach: (coach: CoachRecord) => void;
  onClearRouteFilter: () => void;
}

const PAGE_SIZE = 10;

export function CoachCatalog({
  coaches,
  fromCity,
  toCity,
  journeyDate,
  onSelectCoach,
  onClearRouteFilter,
}: CoachCatalogProps) {
  const [scope, setScope] = useState<'all' | 'top10'>('all');
  const [coachSearch, setCoachSearch] = useState('');
  const [travelsSearch, setTravelsSearch] = useState('');
  const [coachNumFilter, setCoachNumFilter] = useState('');
  const [sortBy, setSortBy] = useState<'default' | 'cheapest'>('default');
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    let list = [...coaches];
    if (scope === 'top10') {
      list = list.filter((c) => c.id <= 10);
    }
    if (coachSearch.trim()) {
      const q = coachSearch.trim().toLowerCase();
      list = list.filter(
        (c) =>
          c.coachCode.toLowerCase().includes(q) ||
          String(c.id) === q ||
          `${c.fromCity} ${c.toCity}`.toLowerCase().includes(q)
      );
    }
    if (travelsSearch.trim()) {
      const q = travelsSearch.trim().toLowerCase();
      list = list.filter((c) => c.operatorName.toLowerCase().includes(q));
    }
    if (coachNumFilter.trim()) {
      const q = coachNumFilter.trim().toLowerCase();
      list = list.filter((c) => c.coachNumber.toLowerCase().includes(q));
    }
    if (sortBy === 'cheapest') {
      list.sort((a, b) => a.baseFare - b.baseFare);
    } else {
      list.sort((a, b) => a.id - b.id);
    }
    return list;
  }, [coaches, scope, coachSearch, travelsSearch, coachNumFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const resetFilters = () => {
    setCoachSearch('');
    setTravelsSearch('');
    setCoachNumFilter('');
    setSortBy('default');
    setScope('all');
    setPage(1);
    onClearRouteFilter();
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6 animate-vtt-in">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-red-600 uppercase tracking-wider">
            {fromCity && toCity ? `${fromCity} → ${toCity}` : 'Complete Fleet Directory'} · {journeyDate}
          </p>
          <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-[#0B192C] mt-1">
            {scope === 'top10' ? 'Top 10 Sleeper Coaches' : `All ${coaches.length} Luxury Sleeper Coaches`}
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Showing <strong className="tabular-nums">{filtered.length}</strong> individual coaches · Every coach has 36 sleeper berths (L1–L18 Lower, U1–U18 Upper).
          </p>
        </div>

        {/* Scope Segmented Buttons */}
        <div className="inline-flex items-center p-1 bg-slate-200/80 rounded-xl shrink-0">
          <button
            type="button"
            onClick={() => {
              setScope('all');
              setPage(1);
            }}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
              scope === 'all' ? 'bg-white text-[#0B192C] shadow-xs' : 'text-slate-600 hover:text-[#0B192C]'
            }`}
          >
            All {coaches.length} Buses
          </button>
          <button
            type="button"
            onClick={() => {
              setScope('top10');
              setPage(1);
            }}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
              scope === 'top10' ? 'bg-white text-[#0B192C] shadow-xs' : 'text-slate-600 hover:text-[#0B192C]'
            }`}
          >
            Top 10 Buses
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 vtt-card-shadow grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
        <div>
          <label className="block text-[11px] font-semibold text-slate-500 mb-1">
            Coach Search (#1–#70)
          </label>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={coachSearch}
              onChange={(e) => {
                setCoachSearch(e.target.value);
                setPage(1);
              }}
              placeholder="e.g. Coach #4 or Pune"
              className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-300 text-sm focus:border-red-500 focus:ring-2 focus:ring-red-100 outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-500 mb-1">
            Travels Name
          </label>
          <input
            type="text"
            value={travelsSearch}
            onChange={(e) => {
              setTravelsSearch(e.target.value);
              setPage(1);
            }}
            placeholder="e.g. Bhagyalaxmi"
            className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:border-red-500 focus:ring-2 focus:ring-red-100 outline-none"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-500 mb-1">
            Coach Number
          </label>
          <input
            type="text"
            value={coachNumFilter}
            onChange={(e) => {
              setCoachNumFilter(e.target.value);
              setPage(1);
            }}
            placeholder="e.g. MH-12-VT-9601"
            className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:border-red-500 focus:ring-2 focus:ring-red-100 outline-none"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-500 mb-1 inline-flex items-center gap-1">
            <ArrowUpDown className="w-3 h-3" /> Sort Order
          </label>
          <select
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value as 'default' | 'cheapest');
              setPage(1);
            }}
            className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm font-medium bg-white focus:border-red-500 outline-none"
          >
            <option value="default">Default Order (#1–#70)</option>
            <option value="cheapest">Cheapest First</option>
          </select>
        </div>

        <button
          type="button"
          onClick={resetFilters}
          className="h-10 px-4 rounded-lg border border-slate-300 hover:bg-slate-100 text-slate-700 text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
          Reset Filters
        </button>
      </div>

      {/* Results List */}
      {pageItems.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
          <SlidersHorizontal className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="font-display font-bold text-lg text-[#0B192C]">No matching coaches found</h3>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Try clearing your coach name or number filter to explore all 70 sleeper coaches.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="px-5 py-2.5 rounded-xl bg-[#0B192C] text-white text-sm font-semibold cursor-pointer"
          >
            Show All 70 Coaches
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {pageItems.map((coach) => (
            <CoachCard key={coach.id} coach={coach} onSelect={onSelectCoach} />
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4">
          <p className="text-xs text-slate-600 tabular-nums">
            Page <strong>{safePage}</strong> of <strong>{totalPages}</strong> · Showing{' '}
            {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filtered.length)} of{' '}
            {filtered.length} coaches
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => {
                setPage((p) => Math.max(1, p - 1));
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed text-sm font-semibold text-slate-700 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              Previous
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => {
                setPage((p) => Math.min(totalPages, p + 1));
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B192C] hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed text-sm font-semibold text-white cursor-pointer"
            >
              Next
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
