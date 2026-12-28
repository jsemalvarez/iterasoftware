"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { MountOptions } from "@/three/mount";

/** Igual que la variante `phone` de globals.css. */
const PHONE = "(width < 40rem), ((width < 48rem) and (aspect-ratio < 1))";

/** En celular las escenas se preparan de a una, para no demorar la que se está viendo. */
let queue: Promise<void> = Promise.resolve();

/**
 * Escena 3D con carga diferida: three.js se descarga recién cuando el bloque
 * está por entrar en pantalla (en celular, con más anticipación). Sin WebGL muestra el contenido de `fallback`.
 */
export function Scene3D({
  name,
  className = "",
  fallback,
  onStats,
  energy = 0,
}: Omit<MountOptions, "getEnergy"> & { className?: string; fallback?: ReactNode; energy?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const latest = useRef({ onStats, energy });
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");

  useEffect(() => {
    latest.current = { onStats, energy };
  });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let cancelled = false;
    let unmount: (() => void) | undefined;
    const phone = window.matchMedia(PHONE).matches;
    const prepare = async () => {
      if (cancelled) return;
      try {
        const { mountScene } = await import("@/three/mount");
        if (cancelled) return;
        const mounted = mountScene(el, {
          name,
          onStats: (a, b) => latest.current.onStats?.(a, b),
          getEnergy: () => latest.current.energy,
        });
        unmount = mounted.unmount;
        await mounted.ready;
        if (!cancelled) setState("ready");
      } catch {
        if (!cancelled) setState("failed");
      }
    };
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        io.disconnect();
        if (phone) queue = queue.then(prepare);
        else prepare();
      },
      { rootMargin: phone ? "150% 0px" : "400px" },
    );
    io.observe(el);
    return () => {
      cancelled = true;
      io.disconnect();
      unmount?.();
    };
  }, [name]);

  return (
    <div aria-hidden className={className}>
      <div
        ref={ref}
        className={`absolute inset-0 transition-opacity duration-1000 ${state === "ready" ? "opacity-100" : "opacity-0"}`}
      />
      {state === "failed" && fallback}
    </div>
  );
}
