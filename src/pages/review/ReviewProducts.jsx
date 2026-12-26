import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { NOTE_MAX, VERDICTS, answeredCount, byType, createProductApi, safeLinks } from '@/lib/productReview';
import RequireReviewer from './ReviewGate';
import { EYEBROW, btnGhost, btnQuiet, fieldSm, focusRing, surface } from './reviewStyles';

// Products to check: one question per product, one press to answer, an
// optional note. Every change saves by itself; there is no submit step.

const products = createProductApi(supabase);

// On the board: the way in. Renders nothing while there is nothing to check
// (or migration 217 is not live).
export function ProductReviewCard() {
  const [items, setItems] = useState(null);
  useEffect(() => {
    let alive = true;
    products.list().then((r) => alive && setItems(r), () => {});
    return () => {
      alive = false;
    };
  }, []);
  if (!items?.length) return null;
  const done = answeredCount(items);
  return (
    <section aria-label="Products to check" className={`${surface} mt-8 flex flex-wrap items-center justify-between gap-4 p-5`}>
      <div className="min-w-0">
        <p className={EYEBROW}>Products to check</p>
        <p className="mt-1 text-body text-fg">Tell us which gear belongs in the app. One question per product.</p>
        <p className="mt-1 font-mono text-small text-fg-muted">
          {done} of {items.length} answered
        </p>
      </div>
      <Link to="/review/products" className={btnQuiet}>
        {done === 0 ? 'Start' : done === items.length ? 'See your answers' : 'Continue'} <ArrowRight aria-hidden="true" className="size-4" />
      </Link>
    </section>
  );
}

const SAVE_TEXT = { saving: 'Saving', saved: 'Saved', failed: 'Not saved' };

function ProductCard({ item, onSaved, toast }) {
  const [verdict, setVerdict] = useState(item.verdict || null);
  const [note, setNote] = useState(item.note || '');
  const [state, setState] = useState(null);
  // Leaving the note and pressing an answer happen in one click, so saves
  // queue up in order instead of locking the buttons.
  const queue = useRef(Promise.resolve());
  const latest = useRef(0);
  const sent = useRef({ verdict: item.verdict || null, note: item.note || '' });

  const save = (next) => {
    const n = ++latest.current;
    sent.current = next;
    setState('saving');
    queue.current = queue.current.then(() =>
      products.save(item.id, next).then(
        () => {
          onSaved(item.id, next);
          if (n === latest.current) setState('saved');
        },
        (e) => {
          if (n === latest.current) setState('failed');
          toast(e.message);
        },
      ),
    );
  };
  const choose = (k) => {
    const v = verdict === k ? null : k;
    setVerdict(v);
    save({ verdict: v, note: note.trim() });
  };
  const leaveNote = () => {
    if (note.trim() !== sent.current.note) save({ verdict, note: note.trim() });
  };

  return (
    <article className={`${surface} p-5`} aria-labelledby={`p-${item.id}`}>
      <h3 id={`p-${item.id}`} className="font-display text-heading font-semibold text-fg">
        {item.product_name}
      </h3>
      <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
        {(item.specs || []).map(([k, v]) => (
          <div key={k}>
            <dt className="text-small text-fg-subtle">{k}</dt>
            <dd className="font-mono text-small text-fg">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
        {safeLinks(item.links).map(([label, url]) => (
          <a key={url} href={url} target="_blank" rel="noopener noreferrer" className={btnGhost}>
            {label}
            <span className="sr-only"> for {item.product_name}, opens in a new tab</span>
          </a>
        ))}
      </p>
      <p className="mt-4 max-w-prose text-body text-fg">{item.question}</p>
      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label={`Your answer for ${item.product_name}`}>
        {VERDICTS.map(([k, label]) => (
          <button
            key={k}
            type="button"
            aria-pressed={verdict === k}
            onClick={() => choose(k)}
            className={`inline-flex min-h-11 items-center rounded-pill border px-4 text-small font-medium transition-colors ${focusRing} ${
              verdict === k ? 'border-fg bg-fg text-bg' : 'border-line-strong text-fg-muted hover:text-fg'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      <label className="mt-4 block">
        <span className="text-small text-fg-muted">Note (optional)</span>
        <textarea
          rows={2}
          value={note}
          maxLength={NOTE_MAX}
          onChange={(e) => setNote(e.target.value)}
          onBlur={leaveNote}
          className={`${fieldSm} mt-1`}
        />
      </label>
      <p className="mt-2 flex min-h-5 items-center gap-3 text-small text-fg-subtle" role="status">
        {SAVE_TEXT[state] || ''}
        {state === 'failed' ? (
          <button type="button" className={btnGhost} onClick={() => save({ verdict, note: note.trim() })}>
            Try again
          </button>
        ) : null}
      </p>
    </article>
  );
}

function Products({ toast }) {
  const [items, setItems] = useState(undefined);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => {
    products.list().then(
      (r) => {
        setFailed(false);
        setItems(r || []);
      },
      (e) => {
        setFailed(true);
        toast(e.message);
      },
    );
  }, [toast]);
  useEffect(load, [load]);
  const onSaved = useCallback((id, next) => setItems((prev) => prev.map((i) => (i.id === id ? { ...i, ...next } : i))), []);

  return (
    <main className="mx-auto max-w-3xl px-4 pb-24 pt-8 sm:px-6 sm:pt-12">
      <Link to="/review" className={btnGhost}>
        Back to the board
      </Link>
      <h1 className="mt-4 font-display text-display-md font-semibold text-fg">Products to check</h1>
      <p className="mt-3 max-w-prose text-body text-fg-muted">
        These products are waiting for a climber&apos;s opinion before they can go in the app. Answer the ones you know and skip the rest.
        Your answers save as you go, and only the Eiger team sees them.
      </p>
      {failed ? (
        <button type="button" className={`${btnQuiet} mt-8`} onClick={load}>
          Load again
        </button>
      ) : items === undefined ? (
        <p className="mt-8 text-small text-fg-subtle">Loading</p>
      ) : items.length === 0 ? (
        <p className="mt-8 text-body text-fg-muted">All caught up. New products will show here.</p>
      ) : (
        <>
          <p className="mt-6 font-mono text-small text-fg-muted" role="status">
            {answeredCount(items)} of {items.length} answered
          </p>
          {byType(items).map((g) => (
            <section key={g.type} className="mt-8" aria-label={g.name}>
              <h2 className={EYEBROW}>{g.name}</h2>
              <div className="mt-3 flex flex-col gap-4">
                {g.items.map((i) => (
                  <ProductCard key={i.id} item={i} onSaved={onSaved} toast={toast} />
                ))}
              </div>
            </section>
          ))}
        </>
      )}
    </main>
  );
}

export default function ReviewProducts() {
  return <RequireReviewer>{(ctx) => <Products {...ctx} />}</RequireReviewer>;
}
