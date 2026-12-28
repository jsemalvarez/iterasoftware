/**
 * Reemplaza a la lista de pasos en celular, para dejarle lugar a la escena.
 * El punto del paso activo se estira y se va llenando con el scroll (--p de la sección).
 */
export function StepDots({ count, active, className = "" }: { count: number; active: number; className?: string }) {
  return (
    <div aria-hidden className={`hidden items-center gap-2 phone:flex ${className}`}>
      {Array.from({ length: count }, (_, i) => (
        <span
          key={i}
          className={`relative h-1.5 overflow-hidden rounded-full bg-muted/35 transition-[width] duration-500 motion-reduce:transition-none ${i === active ? "w-8" : "w-1.5"}`}
        >
          <span className="absolute inset-0 origin-left bg-accent" style={{ transform: `scaleX(clamp(0, var(--p) * ${count} - ${i}, 1))` }} />
        </span>
      ))}
    </div>
  );
}
