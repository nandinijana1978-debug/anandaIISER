import { lazy, type ComponentType, type LazyExoticComponent } from 'react';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

export function isDynamicImportError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /failed to fetch dynamically imported module|importing a module script failed|error loading dynamically imported module|loading chunk/i.test(
    msg
  );
}

/**
 * Retries a failed dynamic import once after a brief delay for transient network blips.
 * Never triggers automatic window reloads, avoiding infinite reload loops; persistent
 * failures surface cleanly to a scoped ErrorBoundary with a user-controlled Reload button.
 */
export function lazyWithRetry<T extends ComponentType<any>>(
  importer: () => Promise<{ default: T }>
): LazyExoticComponent<T> {
  return lazy(async () => {
    try {
      return await importer();
    } catch (firstErr) {
      if (!isDynamicImportError(firstErr)) {
        throw firstErr;
      }
      await sleep(250);
      return await importer();
    }
  });
}
