import { getStore } from '@netlify/blobs';
import { divineLightDetails, relaxDetails } from '../../portal/lesson-details.js';
import { getMember, sameOrigin } from '../lib/member-session.mjs';
import Stripe from 'stripe';
import { rememberPaidAccess } from '../lib/paid-access.mjs';

export const config = { path: '/api/membership' };

const headers = { 'Cache-Control': 'private, no-store' };
const json = (data, status = 200) => Response.json(data, { status, headers });
const liveStatuses = new Set(['active', 'trialing']);
const billingStatuses = new Set(['active', 'trialing', 'past_due', 'unpaid', 'paused', 'incomplete']);
const lessons = [
  { id: 'divine', title: 'Divine Light', ...divineLightDetails },
  { id: 'sleep', title: 'Relax', ...relaxDetails },
];

// Full-length recordings in /media/Paid/, shown in the members area to members and library owners.
const memberAudio = [
  { id: "i-am-enough-long", title: "I am worthy, I am enough", minutes: 28, file: "/media/Paid/i-am-enough-long.mp3", name: "Divine-Light-I-Am-Enough-Long.mp3", size: "40 MB" },
  { id: "building-patience-long", title: "Building patience", minutes: 30, file: "/media/Paid/building-patience-long.mp3", name: "Divine-Light-Building-Patience-Long.mp3", size: "42 MB" },
];

// Files a one-time library buyer can download. Add new recordings here.
const downloads = [
  { id: "relax", title: "Relax", file: "/media/relax.mp3", name: "Divine-Light-Relax.mp3", size: "33 MB" },
  { id: "i-am-enough-short", title: "I am worthy, I am enough (short)", file: "/media/Free/i-am-enough-short.mp3", name: "Divine-Light-I-Am-Enough-Short.mp3", size: "18 MB" },
  { id: "i-am-enough-long", title: "I am worthy, I am enough (long)", file: "/media/Paid/i-am-enough-long.mp3", name: "Divine-Light-I-Am-Enough-Long.mp3", size: "40 MB" },
  { id: "building-patience-short", title: "Building patience (short)", file: "/media/Free/building-patience-short.mp3", name: "Divine-Light-Building-Patience-Short.mp3", size: "15 MB" },
  { id: "building-patience-long", title: "Building patience (long)", file: "/media/Paid/building-patience-long.mp3", name: "Divine-Light-Building-Patience-Long.mp3", size: "42 MB" },
];

export function isLibraryPurchase(session, libraryPrice) {
  return session.mode === "payment" && session.payment_status === "paid" && session.metadata?.libraryPrice === libraryPrice;
}

export function matchesMembership(subscription, price, statuses = liveStatuses) {
  return statuses.has(subscription.status) && subscription.items.data.some(item => item.price.id === price);
}

export default async function membership(request) {
  if (!['GET', 'POST'].includes(request.method)) return json({ error: 'Method not allowed.' }, 405);
  if (request.method === 'POST' && !sameOrigin(request)) return json({ error: 'Request origin is invalid.' }, 403);

  try {
    const user = await getMember(request);
    if (!user) return json({ error: 'Sign in to continue.' }, 401);

    const price = process.env.STRIPE_MEMBERSHIP_PRICE_ID;
    const libraryPrice = process.env.STRIPE_LIBRARY_PRICE_ID;
    const stripeKey = process.env.STRIPE_SECRET_KEY;
    if (!price || !stripeKey) {
      return request.method === 'GET'
        ? json({ email: user.email, active: false, hasBilling: false, billingReady: false, lessons: [], completed: [] })
        : json({ error: 'Membership billing is being set up.' }, 503);
    }

    const stripe = new Stripe(stripeKey);
    const accounts = getStore({ name: 'member-accounts', consistency: 'strong' });
    const progress = getStore({ name: 'member-progress', consistency: 'strong' });
    const origin = new URL(request.url).origin;
    const userKey = encodeURIComponent(user.id);
    const body = request.method === 'POST' ? await request.json().catch(() => null) : null;
    let customer = await accounts.get(userKey);
    let clearedCustomer = false;
    let customerName = '';
    // A saved customer can go missing (deleted in Stripe, or created with a key from
    // the other Stripe mode). Forget it so the member can start fresh.
    if (customer) {
      try {
        const record = await stripe.customers.retrieve(customer);
        customerName = record?.name || '';
        if (record?.deleted) throw Object.assign(new Error('deleted'), { code: 'resource_missing' });
      } catch (error) {
        if (error?.code !== 'resource_missing') throw error;
        console.warn('Saved Stripe customer not found; clearing it for this member');
        await accounts.delete(userKey);
        await accounts.delete(`${userKey}/library`);
        customer = null;
        clearedCustomer = true;
      }
    }
    const ensureCustomer = async () => {
      if (customer) return customer;
      const record = await stripe.customers.create({ email: user.email, metadata: { memberId: user.id } }, {
        idempotencyKey: `divine-light-member-${userKey}` + (clearedCustomer ? `-${Date.now()}` : ""),
      });
      await accounts.set(userKey, record.id);
      return record.id;
    };
    let active = false;
    let hasBilling = false;

    if (customer) {
      for await (const subscription of stripe.subscriptions.list({ customer, status: 'all', limit: 100 })) {
        active ||= matchesMembership(subscription, price);
        hasBilling ||= matchesMembership(subscription, price, billingStatuses);
        if (active) break;
      }
    }

    // One-time $100 library purchase: remembered once Stripe confirms payment.
    const ownedKey = `${userKey}/library`;
    let ownsLibrary = (await accounts.get(ownedKey)) === "owned";
    if (!ownsLibrary && customer && libraryPrice) {
      for await (const session of stripe.checkout.sessions.list({ customer, status: "complete", limit: 100 })) {
        if (isLibraryPurchase(session, libraryPrice)) { ownsLibrary = true; await accounts.set(ownedKey, "owned"); break; }
      }
    }

    if (request.method === 'GET') {
      // First name for the greeting: the Stripe customer's name, or else the
      // cardholder name from their saved card. Never required.
      let firstName = '';
      try {
        let full = customerName;
        if (!full && customer) {
          const cards = await stripe.paymentMethods.list({ customer, limit: 1 });
          full = cards.data[0]?.billing_details?.name || '';
        }
        firstName = full.trim().split(/\s+/)[0] || '';
        firstName = firstName.charAt(0).toUpperCase() + firstName.slice(1).toLowerCase();
      } catch { firstName = ''; }
      // Keep the /media/Paid/ lock in step with what this page shows.
      await rememberPaidAccess(user, active || ownsLibrary);
      const completed = active ? await Promise.all(lessons.map(async ({ id }) =>
        (await progress.get(`${userKey}/${id}`)) === 'complete' ? id : null)) : [];
      return json({ email: user.email, firstName, active, hasBilling, billingReady: true, lessons: active ? lessons : [], completed: completed.filter(Boolean),
        libraryForSale: Boolean(libraryPrice), ownsLibrary, downloads: ownsLibrary ? downloads : [],
        memberAudio: active || ownsLibrary ? memberAudio : [] });
    }

    if (body?.action === 'complete' && lessons.some(lesson => lesson.id === body.lesson) && typeof body.complete === 'boolean') {
      if (!active) return json({ error: 'An active membership is required.' }, 403);
      const key = `${userKey}/${body.lesson}`;
      if (body.complete) await progress.set(key, 'complete');
      else await progress.delete(key);
      return json({ complete: body.complete });
    }

    if (body?.action === 'manage' && customer) {
      const session = await stripe.billingPortal.sessions.create({ customer, return_url: `${origin}/members` });
      return json({ url: session.url });
    }

    if (body?.action === 'checkout') {
      if (hasBilling) return json({ error: 'Manage your existing membership from this page.' }, 409);
      const plan = await stripe.prices.retrieve(price);
      if (!plan.active || plan.currency !== 'usd' || plan.unit_amount !== 2500 ||
          plan.recurring?.interval !== 'month' || plan.recurring.interval_count !== 1) {
        return json({ error: 'Membership checkout is temporarily unavailable.' }, 503);
      }

      customer = await ensureCustomer();

      for await (const session of stripe.checkout.sessions.list({ customer, status: 'open', limit: 10 })) {
        if (session.mode === 'subscription' && session.metadata?.memberPrice === price && session.url) {
          return json({ url: session.url });
        }
      }

      const session = await stripe.checkout.sessions.create({
        customer,
        mode: 'subscription',
        line_items: [{ price, quantity: 1 }],
        metadata: { memberPrice: price },
        success_url: `${origin}/members?checkout=complete`,
        cancel_url: `${origin}/members`,
      }, { idempotencyKey: `divine-light-checkout-${customer}-${Math.floor(Date.now() / 60000)}` });
      return json({ url: session.url });
    }

    if (body?.action === "buy-library") {
      if (!libraryPrice) return json({ error: "The library download is not for sale yet." }, 503);
      if (ownsLibrary) return json({ error: "You already own the library. Your downloads are on this page." }, 409);
      const item = await stripe.prices.retrieve(libraryPrice);
      if (!item.active || item.currency !== "usd" || item.unit_amount !== 10000 || item.type !== "one_time") {
        return json({ error: "Library checkout is temporarily unavailable." }, 503);
      }
      customer = await ensureCustomer();
      for await (const session of stripe.checkout.sessions.list({ customer, status: "open", limit: 10 })) {
        if (session.mode === "payment" && session.metadata?.libraryPrice === libraryPrice && session.url) return json({ url: session.url });
      }
      const session = await stripe.checkout.sessions.create({
        customer,
        mode: "payment",
        line_items: [{ price: libraryPrice, quantity: 1 }],
        metadata: { libraryPrice },
        success_url: `${origin}/members?purchase=complete`,
        cancel_url: `${origin}/members`,
      }, { idempotencyKey: `divine-light-library-${customer}-${Math.floor(Date.now() / 60000)}` });
      return json({ url: session.url });
    }

    return json({ error: 'Unknown membership action.' }, 400);
  } catch (error) {
    // Stripe's code and message explain the cause (for example a missing price); they contain no secrets.
    console.error('Membership request failed', error?.type || error?.name, error?.code || '', error?.message || '');
    return json({ error: 'Membership is temporarily unavailable. Please try again shortly.' }, 503);
  }
}
