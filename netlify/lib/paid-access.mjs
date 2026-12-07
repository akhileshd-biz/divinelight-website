import { getStore } from '@netlify/blobs';
import Stripe from 'stripe';

// Who may open /media/Paid/: an active $25/month member, or anyone who bought the $100 library.
const liveStatuses = new Set(['active', 'trialing']);
const recheckMs = 60 * 60 * 1000;

const accountsStore = () => getStore({ name: 'member-accounts', consistency: 'strong' });
const keyFor = user => encodeURIComponent(user.id);

// Remember the answer for an hour so seeking in the player does not call Stripe each time.
export async function rememberPaidAccess(user, paid) {
  await accountsStore().setJSON(`${keyFor(user)}/paid-access`, { paid: Boolean(paid), checked: Date.now() });
}

export async function hasPaidAccess(user) {
  const accounts = accountsStore();
  const userKey = keyFor(user);
  const cached = await accounts.get(`${userKey}/paid-access`, { type: 'json' });
  if (cached && Date.now() - cached.checked < recheckMs) return cached.paid;

  let paid = (await accounts.get(`${userKey}/library`)) === 'owned';
  const price = process.env.STRIPE_MEMBERSHIP_PRICE_ID;
  const stripeKey = process.env.STRIPE_SECRET_KEY;
  const customer = await accounts.get(userKey);
  if (!paid && price && stripeKey && customer) {
    const stripe = new Stripe(stripeKey);
    for await (const sub of stripe.subscriptions.list({ customer, status: 'all', limit: 100 })) {
      if (liveStatuses.has(sub.status) && sub.items.data.some(item => item.price.id === price)) { paid = true; break; }
    }
  }
  await rememberPaidAccess(user, paid);
  return paid;
}
