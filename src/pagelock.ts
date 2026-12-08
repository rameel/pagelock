type Side = "left" | "right";

// An inline declaration that a lock changes: the style that holds it, its name, its value, and its priority.
type Declaration = [style: CSSStyleDeclaration, name: string, value: string, priority: string];

// The lock state shared by all copies of the library on the page, whatever their versions.
// The copies rely only on these fields, so the way a lock is made can change freely:
// - locks: the ids of the held locks; a copy may replace the array, so read it through this object;
// - sequence: the last issued id;
// - restore: set by the copy that locked the page; the copy that empties the queue calls it and clears it.
// New fields may be added; these keep their meaning.
interface State {
    locks: number[];
    sequence: number;
    restore?: (() => void) | null;
}

interface ExtendedDocument extends Document {
    [key: symbol]: State | undefined;
}

// The state is looked up on each call rather than when the module loads,
// so the module can be imported where there is no document, such as during server-side rendering.
function state(): State {
    return (document as ExtendedDocument)[Symbol.for("@ramstack/pagelock")] ??= { locks: [], sequence: 0 };
}

/**
 * Locks the page scroll. Subsequent calls to the function add to the queue of lock holders.
 * The page scroll remains locked until the queue is empty. To forcibly release the page scroll,
 * bypassing the queue, call the {@link pageunlock} function with `force = true`.
 *
 * @returns {() => void} - A function to unlock the page scroll.
 * Subsequent calls to this release function are safe: it only releases its own lock
 * without affecting the others in the queue.
 */
export function pagelock(): () => void {
    const storage = state();
    storage.restore ??= lock();

    const seq = ++storage.sequence;
    storage.locks.push(seq);

    return () => {
        storage.locks = storage.locks.filter(v => v !== seq);
        release(storage);
    };
}

/**
 * Unlocks the page scroll. Unlike the release function returned by {@link pagelock},
 * this function removes locks from the end of the queue (one by one).
 *
 * @param {boolean} [force] - If `true`, forcibly unlocks the page scroll, clearing the entire queue.
 * Otherwise, only the most recent lock is released. Defaults to `false`.
 */
export function pageunlock(force?: boolean): void {
    const storage = state();
    force ? storage.locks = [] : storage.locks.pop();
    release(storage);
}

function lock(): () => void {
    const root = document.documentElement;
    const body = document.body;
    const computed = getComputedStyle(root);

    // The overflow of the body applies to the viewport while the root element has "overflow: visible",
    // and the body itself then doesn't clip or scroll. Hiding the overflow of the root element instead would turn
    // a body with its own overflow, such as "overflow-x: hidden", into a scroll container: with "height: 100%"
    // it would scroll instead of the page, and sticky elements would stick to the body instead of the viewport.
    const target = body && computed.overflowX === "visible" && computed.overflowY === "visible" ? body : root;

    // The width of the scrollbar of the viewport: 0 when the page has no scrollbar or the scrollbars are overlaid.
    // Unlike a scrolled probe element, it follows the zoom and the scrollbar styles of the page.
    // "scrollbar-gutter: stable" keeps the space of the scrollbar while the overflow is hidden.
    const width = computed.getPropertyValue("scrollbar-gutter").includes("stable")
        ? 0
        : Math.max(0, innerWidth - root.clientWidth);

    const center = position(root);

    // The padding is read before the scrollbar is hidden: a percentage resolves against the width of the viewport,
    // which grows without the scrollbar.
    const padding = {
        left: parseFloat(computed.paddingLeft) || 0,
        right: parseFloat(computed.paddingRight) || 0
    };

    // The longhands are saved instead of the shorthand, which reads as empty when only one of them is set inline.
    const saved = save(target.style, "overflow-x", "overflow-y");
    target.style.overflow = "hidden";

    if (width > 0) {
        // The side of the scrollbar of the viewport doesn't follow the direction of the page:
        // Chromium keeps it on the right, but Firefox with a right-to-left interface puts it on the left on every page,
        // and so does Chromium in a frame with a right-to-left page. The viewport grows on the side of the scrollbar,
        // and the center of the root element moves toward that side or stays in place. The left edge isn't enough:
        // a centered root element moves by only half the width. If the center stays, the side can't be told,
        // and the right side is the common one.
        // Toward a left scrollbar, the doubled center moves by at least the width: half of it as the threshold ignores
        // the rounding of the scroll position, which is clamped when the viewport grows.
        const side: Side = center - position(root) > width / 2 ? "left" : "right";
        const style = root.style;

        saved.push(...save(style, `padding-${side}`, `--pagelock-scrollbar-${side}`));
        style.setProperty(`padding-${side}`, `${padding[side] + width}px`);
        style.setProperty(`--pagelock-scrollbar-${side}`, `${width}px`);
    }

    return () => {
        for (const [style, name, value, priority] of saved) {
            if (value) {
                style.setProperty(name, value, priority);
            }
            else {
                style.removeProperty(name);
            }
        }
    };
}

function release(storage: State): void {
    const restore = storage.restore;

    if (restore && !storage.locks.length) {
        storage.restore = null;
        restore();
    }
}

// The doubled horizontal center of the element on the page. Unlike its center in the viewport, it doesn't depend
// on the horizontal scroll position, which is clamped when the viewport grows at the end of the scroll range.
function position(element: Element): number {
    const rect = element.getBoundingClientRect();
    return rect.left + rect.right + 2 * scrollX;
}

function save(style: CSSStyleDeclaration, ...names: string[]): Declaration[] {
    return names.map(name => [style, name, style.getPropertyValue(name), style.getPropertyPriority(name)]);
}
