import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { shortDate } from '@/lib/reviewApi';
import { VERDICT_LABEL, createProductApi, tally } from '@/lib/productReview';
import { TIERS, btnGhost, surface } from './reviewStyles';

// Admin tab: what reviewers answered per product (hike migration 217).
// Answers are advice: closing a product here changes no gear list.

const products = createProductApi(supabase);
const TIER_LABEL = Object.fromEntries(TIERS);

export default function ProductAnswers({ toast }) {
  // undefined while loading, null while migration 217 is not live.
  const [items, setItems] = useState(undefined);
  const [busyId, setBusyId] = useState(null);
  const load = useCallback(
    () =>
      products.adminList().then(setItems, (e) => {
        setItems((prev) => prev || []);
        toast(e.message);
      }),
    [toast],
  );
  useEffect(() => {
    load();
  }, [load]);

  const toggle = async (item) => {
    setBusyId(item.id);
    try {
      await products.setStatus(item.id, item.status === 'open' ? 'closed' : 'open');
      await load();
    } catch (e) {
      toast(e.message);
    }
    setBusyId(null);
  };

  return (
    <section className="mt-6">
      <h2 className="font-display text-heading font-semibold text-fg">Product answers</h2>
      <p className="mt-2 text-small text-fg-muted">What reviewers think of products that are not in the app yet. Closing one takes it off their list and keeps the answers.</p>
      <div className="mt-4 flex flex-col gap-3">
        {items === undefined ? <p className="text-small text-fg-subtle">Loading</p> : null}
        {items === null ? <p className="text-small text-fg-subtle">Product review is waiting for its database update.</p> : null}
        {items?.length === 0 ? <p className="text-small text-fg-subtle">Nothing here.</p> : null}
        {(items || []).map((i) => (
          <article key={i.id} className={`${surface} p-4`}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-medium text-fg">{i.product_name}</p>
              <button type="button" className={btnGhost} disabled={busyId !== null} onClick={() => toggle(i)}>
                {i.status === 'open' ? 'Close' : 'Reopen'}
              </button>
            </div>
            <p className="mt-1 text-small text-fg-subtle">
              {i.type_name}
              {i.status === 'closed' ? ' · Closed' : ''}
            </p>
            <p className="mt-2 text-small text-fg-muted">{i.question}</p>
            <p className="mt-2 font-mono text-small text-fg">
              {tally(i.answers).map(([label, n]) => `${label}: ${n}`).join(' · ') || 'Waiting for a first answer'}
            </p>
            {i.answers?.length ? (
              <ul className="mt-3 flex flex-col gap-2 border-t border-line pt-3 text-small">
                {i.answers.map((a, n) => (
                  <li key={`${a.answered_at}-${n}`} className="min-w-0 break-words text-fg-muted">
                    <span className="text-fg">{a.reviewer || 'A reviewer'}</span> · {TIER_LABEL[a.tier] || a.tier} · {shortDate(a.answered_at)} ·{' '}
                    <span className="text-fg">{VERDICT_LABEL[a.verdict] || 'Note only'}</span>
                    {a.note ? <p className="mt-1 whitespace-pre-wrap text-fg">{a.note}</p> : null}
                  </li>
                ))}
              </ul>
            ) : null}
          </article>
        ))}
      </div>
    </section>
  );
}
