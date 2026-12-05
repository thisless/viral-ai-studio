import { Link } from "wouter";

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <p className="font-mono text-[12px] uppercase tracking-[0.16em] text-muted-foreground">Error 404</p>
      <h1 className="mt-3 font-display text-[26px] font-semibold text-foreground">This page isn't in the studio.</h1>
      <p className="mt-2 max-w-[42ch] text-[13px] text-muted-foreground">
        The route may have moved, or the package it pointed to was deleted.
      </p>
      <Link
        href="/studio"
        className="mt-5 inline-flex rounded-[5px] border border-border px-3 py-1.5 text-[12.5px] text-foreground transition-colors hover:border-white/25"
        data-testid="link-not-found-studio"
      >
        Back to the studio
      </Link>
    </div>
  );
}
