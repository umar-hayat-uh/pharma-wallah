"use client";

/**
 * Recharts, loaded after the page is interactive (2026-11-30, performance Phase 2).
 *
 * Recharts 3 (with its d3 and Redux dependencies) was in the FIRST load of every
 * calculator that draws a graph: ~285–311 kB of first-load JS against ~177 kB for
 * a calculator without one. A tool's inputs, results and worked steps do not need
 * it; only the chart does, and that sits in a fixed-height box below them.
 *
 * A tool opts in by passing its chart as a render function instead of an
 * element, and dropping its static `import … from "recharts"`:
 *
 *   <ChartPanel title="…">
 *     {({ ScatterChart, Scatter, XAxis }) => (
 *       <ScatterChart …>…</ScatterChart>
 *     )}
 *   </ChartPanel>
 *
 * The body of the chart is unchanged — the names are destructured from the
 * module instead of imported. Type-only imports (`import type { TooltipProps }`)
 * are erased and may stay.
 *
 * Hydration: the module is only ever requested from an effect, so the server
 * render and the first client render both show the fallback; a later
 * navigation to another graph tool finds the module already loaded and renders
 * the chart immediately.
 */
import { useEffect, useState, type ReactNode } from "react";

export type Recharts = typeof import("recharts");

let loaded: Recharts | null = null;
let pending: Promise<Recharts> | null = null;

export function loadRecharts(): Promise<Recharts> {
  pending ??= import("recharts").then((m) => (loaded = m));
  return pending;
}

/** The recharts module once loaded, else null (and starts loading it). */
export function useRecharts(): Recharts | null {
  const [mod, setMod] = useState<Recharts | null>(loaded);
  useEffect(() => {
    if (mod) return;
    let alive = true;
    loadRecharts().then(
      (m) => alive && setMod(m),
      (err) => console.error("[recharts] failed to load", err),
    );
    return () => {
      alive = false;
    };
  }, [mod]);
  return mod;
}

/** Renders `children(recharts)` once the module has loaded, `fallback` until then. */
export function WithRecharts({
  children,
  fallback = null,
}: {
  children: (R: Recharts) => ReactNode;
  fallback?: ReactNode;
}) {
  const R = useRecharts();
  return <>{R ? children(R) : fallback}</>;
}
