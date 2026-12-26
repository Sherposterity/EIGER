// Product review (hike migration 217): reviewers judge single products before
// they can enter the catalog. product_review_list returns the open products
// with the caller's own answer only; the database enforces who may do what.
// Reads return null while the migration is not live, so the site can ship first.
import { isMissingFeature, reviewerMessage } from './reviewGaps.js';

export const VERDICTS = [
  ['list', 'Yes, list it'],
  ['warn', 'Only with a warning'],
  ['leave_out', 'Leave it out'],
  ['unsure', 'Not sure'],
];
export const VERDICT_LABEL = Object.fromEntries(VERDICTS);
export const NOTE_MAX = 1000;

export const PRODUCT_ERROR_COPY = {
  'no such product': 'This product is not on the list any more. Reload the page.',
  'this product is closed for review': 'This product is closed for review, so your answer was not saved. Reload the page.',
  'keep the note to 1000 characters': 'Keep the note to 1000 characters.',
  'the note contains hidden formatting characters; please retype it':
    'The note contains hidden formatting characters, often from a copy and paste. Please type it again by hand.',
};
export const productMessage = (message) => PRODUCT_ERROR_COPY[String(message ?? '').trim()] || reviewerMessage(message);

function unwrap({ data, error, status }) {
  if (!error) return data;
  const e = new Error(productMessage(error.message));
  e.missing = isMissingFeature({ code: error.code, status });
  throw e;
}
const orNull = async (query) => {
  try {
    return unwrap(await query);
  } catch (e) {
    if (e.missing) return null;
    throw e;
  }
};

export function createProductApi(client) {
  return {
    list: () => orNull(client.rpc('product_review_list')),
    save: async (id, { verdict, note }) =>
      unwrap(await client.rpc('save_product_answer', { p_item_id: id, p_verdict: verdict || null, p_note: String(note ?? '').trim() || null })),
    adminList: () => orNull(client.rpc('product_review_admin_list')),
    setStatus: async (id, status) => unwrap(await client.rpc('set_product_item_status', { p_item_id: id, p_status: status })),
  };
}

// A note alone is saved, but only a verdict counts as answered.
export const answeredCount = (items) => (items || []).filter((i) => i.verdict).length;

// Items grouped by gear type, in the order the server sent them.
export function byType(items) {
  const groups = new Map();
  for (const i of items || []) {
    if (!groups.has(i.item_type)) groups.set(i.item_type, { type: i.item_type, name: i.type_name, items: [] });
    groups.get(i.item_type).items.push(i);
  }
  return [...groups.values()];
}

// Only well formed https links become a link on the page.
export const safeLinks = (links) =>
  (Array.isArray(links) ? links : []).filter(([label, url] = []) => {
    try {
      return !!label && new URL(url).protocol === 'https:';
    } catch {
      return false;
    }
  });

export const tally = (answers) =>
  VERDICTS.map(([k, label]) => [label, (answers || []).filter((a) => a.verdict === k).length]).filter(([, n]) => n > 0);
