import type { DivisionMember, DivisionResult, DivisionState } from './types';

const num = (v: unknown, fallback = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};

const isResult = (v: unknown): v is DivisionResult['result'] => v === 'up' || v === 'stay' || v === 'down';

/** Turns what the database sends back for the class league into safe, typed values. Anything unexpected reads as "not joined". */
export function toDivisionState(raw: unknown): DivisionState {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  if (r.joined !== true) return { joined: false, members: Math.max(0, Math.round(num(r.members))) };

  const group: DivisionMember[] | null = Array.isArray(r.group)
    ? (r.group as Record<string, unknown>[])
        .filter((m) => m && typeof m === 'object' && typeof m.id === 'string')
        .map((m) => ({ id: String(m.id), name: String(m.name ?? ''), cells: Math.max(0, Math.round(num(m.cells))), me: m.me === true }))
    : null;

  const l = r.last && typeof r.last === 'object' ? (r.last as Record<string, unknown>) : null;
  const last: DivisionResult | null =
    l && isResult(l.result) && typeof l.week === 'string'
      ? { week: l.week, division: Math.max(0, Math.round(num(l.division))), rank: Math.max(1, Math.round(num(l.rank, 1))), size: Math.max(1, Math.round(num(l.size, 1))), result: l.result, cells: Math.max(0, Math.round(num(l.cells))) }
      : null;

  return {
    joined: true,
    division: Math.max(0, Math.min(4, Math.round(num(r.division)))),
    week: typeof r.week === 'string' ? r.week : '',
    pending: r.pending === true,
    group,
    last,
  };
}
