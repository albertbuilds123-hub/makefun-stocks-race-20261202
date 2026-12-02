// Slow cross-sectional momentum for the make.fun stocks race.
// Node 22, standard library only (plus the kit's bars shim in vendor/).
//
// The idea: tokenized US stocks move in multi-hour intraday trends, but
// 1-minute noise and ~15bps a round trip eat fast strategies alive (every
// baseline that trades often loses money on the dev window). So this bot
// trades rarely: once an hour it ranks the four assets by their trailing
// 4-hour return and holds the best two, but only while a 4-hour return
// clears 0.3% — otherwise it sits in cash. A 0.3% bar (rather than 0.5%)
// enters a real intraday trend an hour earlier on the dev window and earns
// more there (+1.69% vs +1.27%) without trading any more often, so the bar
// is 0.3%. Long only, at most 50% of
// equity in one symbol (the competition's weight cap). A sell's proceeds
// never fund a buy in the same reply, so a rebalance that sells sends its
// buys on the next batch.

import { BPS, runBars, type BarsState, type BuyInput, type OrderInput } from './vendor/makefun-bars.ts';

const LOOKBACK_BARS = 240; // 4 hours of 1-minute bars
const REBALANCE_BARS = 60; // rebalance hourly
const TOP_N = 2;
const EDGE_BPS = 30n; // only hold a symbol whose trailing 4h return is >= 0.3%
const MAX_SLIPPAGE_BPS = 1000; // 10%: far above modelled slippage + impact at our size

/** Each universe symbol's latest close as of every batch so far (null before its first bar), by seq. */
const history = new Map<string, (bigint | null)[]>();
/** The next rebalance bar; set from hello: max(LOOKBACK_BARS, the warm-up's batches). */
let nextRebalance = LOOKBACK_BARS;
/** The symbols to buy on this batch, chosen on the rebalance bar before it (whose sells have now filled). */
let entering: string[] | null = null;

/** The symbols ranked by trailing return as of batch `seq`, best first, with each return in bps. */
function ranked(state: BarsState, seq: number): { symbol: string; ret: bigint }[] {
  const rows: { symbol: string; now: bigint; then: bigint }[] = [];
  for (const { symbol } of state.hello.symbols) {
    const closes = history.get(symbol)!;
    const now = closes[seq];
    const then = closes[seq - LOOKBACK_BARS];
    if (now !== null && now !== undefined && then !== null && then !== undefined) {
      rows.push({ symbol, now, then });
    }
  }
  // now_a / then_a > now_b / then_b, exactly; Array.prototype.sort is stable, so ties keep universe order.
  rows.sort((a, b) => {
    const l = a.now * b.then;
    const r = b.now * a.then;
    return l > r ? -1 : l < r ? 1 : 0;
  });
  return rows.map(({ symbol, now, then }) => ({ symbol, ret: (now * BPS) / then - BPS }));
}

function buys(state: BarsState, symbols: readonly string[]): BuyInput[] {
  const { fees } = state.hello;
  const coming = symbols.filter((s) => !state.positions.has(s) && state.close(s) !== null);
  if (coming.length === 0) return [];
  const even = state.cash / BigInt(coming.length);
  const orders: BuyInput[] = [];
  for (const symbol of coming) {
    const room = state.weightRoom(symbol);
    const slice = even < room ? even : room;
    if (slice === 0n || slice < BigInt(fees.min_notional_quote_units)) continue;
    orders.push({ side: 'buy', symbol, notional_quote_units: slice, max_slippage_bps: MAX_SLIPPAGE_BPS });
  }
  return orders;
}

await runBars({
  onHello(state) {
    nextRebalance = Math.max(LOOKBACK_BARS, state.warmupBars);
  },
  onBatch(state, batch) {
    for (const { symbol } of state.hello.symbols) {
      const closes = history.get(symbol) ?? [];
      closes.push(state.close(symbol));
      history.set(symbol, closes);
    }
    if (entering !== null) {
      const orders = buys(state, entering);
      entering = null;
      return orders;
    }
    if (state.warmingUp || batch.seq < nextRebalance) return [];
    nextRebalance = batch.seq + REBALANCE_BARS;
    const want = ranked(state, batch.seq)
      .filter((r) => r.ret >= EDGE_BPS)
      .slice(0, TOP_N)
      .map((r) => r.symbol);
    const sells: OrderInput[] = [...state.positions]
      .filter(([symbol]) => !want.includes(symbol))
      .map(([symbol, p]) => ({ side: 'sell', symbol, qty: p.qty, max_slippage_bps: MAX_SLIPPAGE_BPS }));
    if (sells.length === 0) return buys(state, want);
    entering = want;
    return sells;
  },
});
