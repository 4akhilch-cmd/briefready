/**
 * @module components/Tabs
 * Accessible tabs (WAI-ARIA pattern, arrow keys move between tabs).
 */
import {
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
} from 'react';

/** One tab and its panel. */
export interface TabSpec {
  readonly name: string;
  readonly panel: ReactNode;
}

interface ArrowKeyOptions {
  readonly active: number;
  readonly count: number;
  readonly setActive: (i: number) => void;
  readonly refs: { readonly current: (HTMLButtonElement | null)[] };
}

/** Left/right arrows move to the previous/next tab and focus it. */
function useArrowKeys({ active, count, setActive, refs }: ArrowKeyOptions) {
  return (event: KeyboardEvent<HTMLDivElement>): void => {
    const step = STEP[event.key];
    if (step === undefined) return;
    const next = (active + step + count) % count;
    setActive(next);
    refs.current[next]?.focus();
  };
}

const STEP: Readonly<Record<string, number>> = { ArrowRight: 1, ArrowLeft: -1 };

/**
 * Renders a tab list and the selected panel.
 * @param props The tabs to show.
 * @returns The tab widget.
 */
export function Tabs({ tabs }: { readonly tabs: readonly TabSpec[] }): ReactElement {
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const id = useId();
  const onKey = useArrowKeys({ active, count: tabs.length, setActive, refs });
  const tabId = (i: number) => `${id}-t${String(i)}`;
  return (
    <div className="tabs">
      <div role="tablist" aria-label="Review results" onKeyDown={onKey}>
        {tabs.map((t, i) => (
          <button
            key={t.name}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={tabId(i)}
            aria-selected={i === active}
            aria-controls={`${id}-panel`}
            tabIndex={i === active ? 0 : -1}
            onClick={() => {
              setActive(i);
            }}
          >
            {t.name}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={tabId(active)} className="tabpanel">
        {tabs[active]?.panel}
      </div>
    </div>
  );
}
