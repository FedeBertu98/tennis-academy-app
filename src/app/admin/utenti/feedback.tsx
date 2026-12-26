import type { AdminState } from "./actions";

export function Feedback({ state }: { state: AdminState }) {
  if (state.error) return <p className="text-sm text-red-700">{state.error}</p>;
  if (state.ok) return <p className="rounded-lg bg-brand-50 p-2 text-sm text-brand-900 select-all">{state.ok}</p>;
  return null;
}
