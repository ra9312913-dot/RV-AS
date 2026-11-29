// Android 8.1 Oreo (API 27 / Chrome 61+ / System WebView) Runtime Polyfills
// Must be imported first before React, PDF.js, or application modules.

(function installAndroid81Polyfills() {
  // 1. globalThis (Chrome < 71)
  if (typeof globalThis === 'undefined') {
    const g =
      typeof self !== 'undefined'
        ? self
        : typeof window !== 'undefined'
          ? window
          : ({} as typeof globalThis);
    try {
      Object.defineProperty(g, 'globalThis', {
        value: g,
        configurable: true,
        writable: true,
      });
    } catch {
      // Ignore read-only environments
    }
  }

  // 2. queueMicrotask (Chrome < 71)
  if (typeof globalThis.queueMicrotask !== 'function') {
    globalThis.queueMicrotask = (cb: VoidFunction) => {
      Promise.resolve()
        .then(cb)
        .catch((err) => {
          setTimeout(() => {
            throw err;
          }, 0);
        });
    };
  }

  // 3. Object.fromEntries (Chrome < 73)
  if (typeof Object.fromEntries !== 'function') {
    Object.fromEntries = function <T = unknown>(
      entries: Iterable<readonly [PropertyKey, T]>
    ): Record<string, T> {
      const obj: Record<string, T> = {};
      for (const entry of entries) {
        if (entry && entry.length >= 2) {
          obj[String(entry[0])] = entry[1];
        }
      }
      return obj;
    };
  }

  // 4. Array.prototype.flat & flatMap (Chrome < 69)
  if (typeof Array.prototype.flat !== 'function') {
    Object.defineProperty(Array.prototype, 'flat', {
      configurable: true,
      writable: true,
      value: function flat<T>(this: T[], depth = 1): unknown[] {
        const res: unknown[] = [];
        const walk = (arr: unknown[], d: number) => {
          for (let i = 0; i < arr.length; i++) {
            if (!(i in arr)) continue;
            const item = arr[i];
            if (Array.isArray(item) && d > 0) {
              walk(item, d - 1);
            } else {
              res.push(item);
            }
          }
        };
        walk(this, Math.floor(depth));
        return res;
      },
    });
  }

  if (typeof Array.prototype.flatMap !== 'function') {
    Object.defineProperty(Array.prototype, 'flatMap', {
      configurable: true,
      writable: true,
      value: function flatMap<T, U>(
        this: T[],
        callback: (value: T, index: number, array: T[]) => U | readonly U[],
        thisArg?: unknown
      ): U[] {
        const mapped = this.map(callback, thisArg);
        return (mapped as unknown as { flat: (d?: number) => U[] }).flat(1);
      },
    });
  }

  // 5. String.prototype.replaceAll (Chrome < 85)
  if (typeof String.prototype.replaceAll !== 'function') {
    Object.defineProperty(String.prototype, 'replaceAll', {
      configurable: true,
      writable: true,
      value: function replaceAll(
        this: string,
        search: string | RegExp,
        replacement: string | ((substring: string, ...args: unknown[]) => string)
      ): string {
        if (search instanceof RegExp) {
          if (!search.global) {
            throw new TypeError('replaceAll must be called with a global RegExp');
          }
          return this.replace(search, replacement as string);
        }
        const s = String(search);
        if (s === '') {
          return typeof replacement === 'function'
            ? this.split('').map((c, i) => replacement(c, i, this)).join('')
            : replacement + this.split('').join(replacement) + replacement;
        }
        return this.split(s).join(
          typeof replacement === 'function' ? replacement(s) : String(replacement)
        );
      },
    });
  }

  // 6. String.prototype.matchAll (Chrome < 73)
  if (typeof String.prototype.matchAll !== 'function') {
    Object.defineProperty(String.prototype, 'matchAll', {
      configurable: true,
      writable: true,
      value: function* matchAll(this: string, regexp: RegExp): IterableIterator<RegExpExecArray> {
        if (!regexp.global) {
          throw new TypeError('matchAll must be called with a global RegExp');
        }
        const clone = new RegExp(regexp.source, regexp.flags);
        clone.lastIndex = regexp.lastIndex;
        let match: RegExpExecArray | null;
        while ((match = clone.exec(this)) !== null) {
          yield match;
          if (match[0] === '') clone.lastIndex += 1;
        }
      },
    });
  }

  // 7. Promise.allSettled (Chrome < 76)
  if (typeof Promise.allSettled !== 'function') {
    Promise.allSettled = function <T>(
      promises: Iterable<T | PromiseLike<T>>
    ): Promise<PromiseSettledResult<Awaited<T>>[]> {
      return Promise.all(
        Array.from(promises).map((p) =>
          Promise.resolve(p).then(
            (value) => ({ status: 'fulfilled' as const, value: value as Awaited<T> }),
            (reason) => ({ status: 'rejected' as const, reason })
          )
        )
      );
    };
  }

  // 8. Promise.withResolvers (Chrome < 119)
  if (typeof (Promise as unknown as { withResolvers?: unknown }).withResolvers !== 'function') {
    (
      Promise as unknown as {
        withResolvers: <T>() => {
          promise: Promise<T>;
          resolve: (value: T | PromiseLike<T>) => void;
          reject: (reason?: unknown) => void;
        };
      }
    ).withResolvers = function <T>() {
      let resolve!: (value: T | PromiseLike<T>) => void;
      let reject!: (reason?: unknown) => void;
      const promise = new Promise<T>((res, rej) => {
        resolve = res;
        reject = rej;
      });
      return { promise, resolve, reject };
    };
  }

  // 9. Blob.prototype.arrayBuffer & Blob.prototype.text (Chrome < 76, Android 8.1 WebView)
  if (typeof Blob !== 'undefined') {
    if (typeof Blob.prototype.arrayBuffer !== 'function') {
      Blob.prototype.arrayBuffer = function arrayBuffer(this: Blob): Promise<ArrayBuffer> {
        return new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as ArrayBuffer);
          reader.onerror = () => reject(reader.error || new Error('Failed to read Blob'));
          reader.readAsArrayBuffer(this);
        });
      };
    }
    if (typeof Blob.prototype.text !== 'function') {
      Blob.prototype.text = function text(this: Blob): Promise<string> {
        return new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result ?? ''));
          reader.onerror = () => reject(reader.error || new Error('Failed to read Blob text'));
          reader.readAsText(this);
        });
      };
    }
  }

  // 10. AbortController / AbortSignal (Chrome < 66)
  if (typeof globalThis.AbortController === 'undefined') {
    class SimpleAbortSignal {
      aborted = false;
      onabort: ((this: AbortSignal, ev: Event) => unknown) | null = null;
      private listeners: Array<EventListenerOrEventListenerObject> = [];
      addEventListener(_type: string, listener: EventListenerOrEventListenerObject | null) {
        if (listener) this.listeners.push(listener);
      }
      removeEventListener(_type: string, listener: EventListenerOrEventListenerObject | null) {
        this.listeners = this.listeners.filter((l) => l !== listener);
      }
      dispatchEvent() {
        this.aborted = true;
        const ev = typeof Event === 'function' ? new Event('abort') : ({ type: 'abort' } as Event);
        if (typeof this.onabort === 'function') this.onabort.call(this as unknown as AbortSignal, ev);
        for (const l of this.listeners) {
          if (typeof l === 'function') l(ev);
          else if (l && typeof l.handleEvent === 'function') l.handleEvent(ev);
        }
        return true;
      }
    }

    class SimpleAbortController {
      signal = new SimpleAbortSignal() as unknown as AbortSignal;
      abort() {
        (this.signal as unknown as SimpleAbortSignal).dispatchEvent();
      }
    }

    globalThis.AbortController = SimpleAbortController as unknown as typeof AbortController;
    globalThis.AbortSignal = SimpleAbortSignal as unknown as typeof AbortSignal;
  }

  // 11. structuredClone fallback (Chrome < 98)
  if (typeof globalThis.structuredClone !== 'function') {
    globalThis.structuredClone = function <T>(val: T): T {
      if (val === null || typeof val !== 'object') return val;
      if (val instanceof ArrayBuffer) return val.slice(0) as unknown as T;
      if (ArrayBuffer.isView(val)) {
        const view = val as unknown as ArrayBufferView;
        const copy = view.buffer.slice(view.byteOffset, view.byteOffset + view.byteLength);
        return new (val.constructor as { new (buf: ArrayBufferLike): T })(copy);
      }
      return JSON.parse(JSON.stringify(val)) as T;
    };
  }

  // 12. crypto.randomUUID fallback (Chrome < 92)
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID !== 'function') {
    try {
      Object.defineProperty(crypto, 'randomUUID', {
        configurable: true,
        value: () => {
          const bytes = new Uint8Array(16);
          crypto.getRandomValues(bytes);
          bytes[6] = (bytes[6] & 0x0f) | 0x40;
          bytes[8] = (bytes[8] & 0x3f) | 0x80;
          const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
          return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(
            16,
            20
          )}-${hex.slice(20)}`;
        },
      });
    } catch {
      // Ignore if crypto is frozen
    }
  }

  // 13. Detect Flexbox `gap` support (missing on Chrome 61-83 in stock Android 8.1 WebView)
  if (typeof document !== 'undefined') {
    const checkFlexGap = () => {
      if (!document.body) return;
      const flex = document.createElement('div');
      flex.style.display = 'flex';
      flex.style.flexDirection = 'column';
      flex.style.rowGap = '1px';
      flex.style.position = 'absolute';
      flex.style.visibility = 'hidden';
      flex.appendChild(document.createElement('div'));
      flex.appendChild(document.createElement('div'));
      document.body.appendChild(flex);
      const supported = flex.scrollHeight === 1;
      document.body.removeChild(flex);
      if (!supported) {
        document.documentElement.classList.add('no-flex-gap');
      }
    };
    if (document.body) {
      checkFlexGap();
    } else {
      window.addEventListener('DOMContentLoaded', checkFlexGap, { once: true });
    }
  }
})();

export {};
