const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { 'content-type': 'application/json; charset=utf-8' }
});

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateCode(length = 7) {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  let out = '';
  for (let i = 0; i < length; i++) out += ALPHABET[bytes[i] % ALPHABET.length];
  return out;
}

async function getBrand(env) {
  const asset = await env.ASSETS.fetch('https://assets.local/branding/brand.json');
  return asset.ok ? asset.json() : { siteName: env.APP_NAME || 'MyBusFare' };
}

async function listTrips(env) {
  const { results } = await env.DB.prepare(`SELECT id, origin, destination, departure_time, arrival_time, price_base, capacity, status FROM trips WHERE status = 'scheduled' ORDER BY departure_time ASC LIMIT 20`).all();
  return results || [];
}

async function createBooking(env, payload) {
  const ticketCode = generateCode();
  const baseAmount = Number(payload.baseAmount || 0);
  const passengerFee = +(baseAmount * 0.06).toFixed(2);
  const operatorFee = +(baseAmount * 0.07).toFixed(2);
  const totalAmount = +(baseAmount + passengerFee).toFixed(2);
  await env.DB.prepare(`INSERT INTO tickets (trip_id, operator_id, association_id, passenger_name, passenger_phone, passenger_email, ticket_code, base_amount, passenger_fee, operator_fee, association_fee, total_amount, payment_method, payment_status, usage_status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .bind(payload.tripId, payload.operatorId, payload.associationId || null, payload.passengerName, payload.passengerPhone, payload.passengerEmail || null, ticketCode, baseAmount, passengerFee, operatorFee, 0, totalAmount, payload.paymentMethod, payload.paymentMethod === 'cash' ? 'unpaid' : 'pending_card', 'unused')
    .run();
  return { ticketCode, totalAmount, passengerFee, operatorFee };
}

async function validateTicket(env, payload) {
  const lookup = await env.DB.prepare(`SELECT t.id, t.ticket_code, t.payment_method, t.payment_status, t.usage_status, t.operator_id, tr.driver_id
    FROM tickets t JOIN trips tr ON tr.id = t.trip_id WHERE t.ticket_code = ?`).bind(payload.ticketCode).first();
  if (!lookup) return { color: 'red', message: 'Ticket code not found' };
  if (String(lookup.operator_id) !== String(payload.operatorId)) return { color: 'red', message: 'Ticket does not belong to this operator' };
  if (lookup.usage_status === 'used') return { color: 'orange', message: 'Ticket already used' };
  if (lookup.payment_method === 'cash' && lookup.payment_status === 'unpaid') return { color: 'blue', message: 'Cash payment required', ticketId: lookup.id };

  await env.DB.batch([
    env.DB.prepare(`UPDATE tickets SET usage_status = 'used', used_at = CURRENT_TIMESTAMP, payment_status = CASE WHEN payment_status = 'pending_card' THEN 'paid_card' ELSE payment_status END WHERE id = ?`).bind(lookup.id),
    env.DB.prepare(`INSERT INTO validations (ticket_id, driver_id, result_color) VALUES (?, ?, 'green')`).bind(lookup.id, payload.driverId)
  ]);
  return { color: 'green', message: 'Valid paid ticket', ticketId: lookup.id };
}

async function confirmCash(env, payload) {
  await env.DB.batch([
    env.DB.prepare(`UPDATE tickets SET usage_status = 'used', payment_status = 'paid_cash', used_at = CURRENT_TIMESTAMP WHERE id = ? AND payment_method = 'cash'`).bind(payload.ticketId),
    env.DB.prepare(`INSERT INTO validations (ticket_id, driver_id, result_color) VALUES (?, ?, 'blue')`).bind(payload.ticketId, payload.driverId)
  ]);
  return { ok: true };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/api/brand' && request.method === 'GET') {
      return json(await getBrand(env));
    }

    if (url.pathname === '/api/trips' && request.method === 'GET') {
      return json({ trips: await listTrips(env) });
    }

    if (url.pathname === '/api/book' && request.method === 'POST') {
      const payload = await request.json();
      return json(await createBooking(env, payload), 201);
    }

    if (url.pathname === '/api/validate-ticket' && request.method === 'POST') {
      const payload = await request.json();
      return json(await validateTicket(env, payload));
    }

    if (url.pathname === '/api/confirm-cash' && request.method === 'POST') {
      const payload = await request.json();
      return json(await confirmCash(env, payload));
    }

    if (url.pathname === '/api/refund-policy' && request.method === 'GET') {
      return json({
        refundable_rule: 'base_minus_operator_fee',
        passenger_fee_refundable: false,
        operator_fee_refundable: false
      });
    }

    return env.ASSETS.fetch(request);
  }
};
