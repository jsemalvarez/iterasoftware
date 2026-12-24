/** Clases compartidas por los controles del panel. */

const base =
  "inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-lg border px-4 font-medium transition-colors disabled:cursor-default disabled:opacity-45";

export const button = `${base} border-line bg-surface hover:border-foreground disabled:hover:border-line`;
export const primaryButton = `${base} border-accent bg-accent text-[#0b0f14] hover:border-[#ffb945] hover:bg-[#ffb945]`;
export const dangerButton = `${button} text-danger`;
export const linkButton = "min-h-9 shrink-0 px-1 text-sm text-muted underline underline-offset-4 hover:text-foreground";
export const field =
  "min-h-11 w-full rounded-lg border border-line bg-surface px-3 py-2 text-base font-normal text-foreground placeholder:text-muted/80 hover:border-muted disabled:opacity-60";
export const label = "grid content-start gap-1.5 text-[15px] font-medium";
