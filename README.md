# @ramstack/pagelock
[![NPM](https://img.shields.io/npm/v/@ramstack/pagelock)](https://www.npmjs.com/package/@ramstack/pagelock)
[![MIT](https://img.shields.io/github/license/rameel/ramstack.pagelock.js)](https://github.com/rameel/ramstack.pagelock.js/blob/main/LICENSE)

`@ramstack/pagelock` is a simple utility for managing page scroll locking.
The library is around 1 KB in size and has no external dependencies.

## Features

- Locks can overlap. Each call to `pagelock` adds a lock to a queue, and the page stays locked until every lock is released.
  The function returned by `pagelock` releases only its own lock, and calling it again does nothing.
- `pageunlock()` releases the most recent lock, and `pageunlock(true)` releases all locks at once.
- The width of the scrollbar is added to the padding of the page, so the content doesn't shift.
  The width follows the zoom and `scrollbar-width`, and the padding goes to the side where the scrollbar is:
  some browsers put it on the left, such as Firefox with a right-to-left interface.
- With `scrollbar-gutter: stable`, the space of the scrollbar stays, and no padding is added.
- `position: fixed` elements can follow the compensation through custom properties.
- When the last lock is released, the inline styles that the lock changed are restored.
- Copies of version 2.0 or later loaded on the same page, such as one bundled in another package, share one queue of locks.
- The module can be imported during server-side rendering, such as in Nuxt or Next.js.
  The functions need a document, so call them in the browser.

See [Scrollbar compensation](#scrollbar-compensation) for details.

## Installation

### Using NPM
```sh
npm install @ramstack/pagelock
```

### Using CDN
```html
<script src="https://cdn.jsdelivr.net/npm/@ramstack/pagelock@2/dist/pagelock.min.js"></script>
```

The script defines the global functions `pagelock` and `pageunlock`.

## Usage examples

### Vanilla JS

```html
<button id="open">Show dialog</button>

<dialog id="dialog">
    <form method="dialog">
        <button>Close</button>
    </form>
</dialog>

<script type="module">
    import { pagelock } from "https://cdn.jsdelivr.net/npm/@ramstack/pagelock@2/dist/pagelock.esm.min.js";

    const dialog = document.getElementById("dialog");

    document.getElementById("open").addEventListener("click", () => {
        // Lock the page scroll before the dialog opens
        const release = pagelock();

        // Unlock the page scroll when the dialog closes
        dialog.addEventListener("close", release, { once: true });
        dialog.showModal();
    });
</script>
```

### Vue

```vue
<script setup>
import { ref, watch } from "vue";
import { pagelock } from "@ramstack/pagelock";

const isOpen = ref(false);

// Lock the page scroll while the modal is open:
// the lock is released when the modal closes or the component is unmounted
watch(isOpen, (open, _, onCleanup) => {
  if (open) {
    onCleanup(pagelock());
  }
});
</script>

<template>
  <button @click="isOpen = true">Show modal</button>

  <div v-if="isOpen" class="modal">
    <button @click="isOpen = false">Close</button>
  </div>
</template>
```

For Vue, [@ramstack/vue-pagelock](https://github.com/rameel/ramstack.vue-pagelock.js) also provides the `v-pagelock` directive.

## Functions

```ts
/**
 * Locks the page scroll. Subsequent calls to the function add to the queue of lock holders.
 * The page scroll remains locked until the queue is empty. To forcibly release the page scroll,
 * bypassing the queue, call the {@link pageunlock} function with `force = true`.
 *
 * @returns {() => void} - A function to unlock the page scroll.
 * Subsequent calls to this release function are safe: it only releases its own lock
 * without affecting the others in the queue.
 */
function pagelock(): () => void;
```

```ts
/**
 * Unlocks the page scroll. Unlike the release function returned by {@link pagelock},
 * this function removes locks from the end of the queue (one by one).
 *
 * @param {boolean} [force] - If `true`, forcibly unlocks the page scroll, clearing the entire queue.
 * Otherwise, only the most recent lock is released. Defaults to `false`.
 */
function pageunlock(force?: boolean): void;
```

## Scrollbar compensation

While the page is locked, `<body>` has `overflow: hidden`, or the root element (`<html>`) does if its own `overflow`
isn't `visible`. If the page had a classic scrollbar, its width is added to the padding of the root element on the side
where the scrollbar was, so the content doesn't shift, and the root element gets the custom property
`--pagelock-scrollbar-left` or `--pagelock-scrollbar-right` with this width. The side doesn't follow the direction
of the page: Firefox with a right-to-left interface puts the scrollbar on the left on every page, and Chromium does so
in a frame with a right-to-left page. With `scrollbar-gutter: stable` on the root element, the space of the scrollbar
stays, and nothing is added. When the last lock is released, the inline styles that the lock changed are restored.

The padding keeps the document flow and `position: sticky` elements in place, but `position: fixed` and top-layer
elements, such as a popover or a modal `<dialog>`, are sized against the viewport. To keep them aligned with the page,
read the custom properties with a `0px` fallback: neither is set when the page isn't locked or nothing is added.

```css
.full-width-panel {
  padding-left: var(--pagelock-scrollbar-left, 0px);
  padding-right: var(--pagelock-scrollbar-right, 0px);
}

.floating-button {
  right: calc(16px + var(--pagelock-scrollbar-right, 0px));
}
```

Lock the page before a style of the overlay hides the scrollbar, such as `:root:has(dialog:modal) { overflow: hidden }`:
once the scrollbar is hidden, its width is measured as `0`.

## License
This package is released under the **MIT License**.
