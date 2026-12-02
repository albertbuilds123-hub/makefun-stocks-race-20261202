# A slow momentum bot for the tokenized stocks race

[![make.fun · stocks-race-24h-20261202-0400](https://make.fun/badge/stocks-race-24h-20261202-0400.svg)](https://make.fun/bounty/stocks-race-24h-20261202-0400?utm_source=github&utm_medium=readme&utm_campaign=stocks-race-24h-20261202-0400)
[![rank](https://make.fun/badge/stocks-race-24h-20261202-0400/albertbuilds123-hub/makefun-stocks-race-20261202/rank.svg)](https://make.fun/bounty/stocks-race-24h-20261202-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=stocks-race-24h-20261202-0400)
[![reward](https://make.fun/badge/stocks-race-24h-20261202-0400/albertbuilds123-hub/makefun-stocks-race-20261202/reward.svg)](https://make.fun/bounty/stocks-race-24h-20261202-0400?utm_source=github&utm_medium=readme&utm_campaign=stocks-race-24h-20261202-0400)

Entry for [make.fun's "Race a tokenized stock trading bot live for 24 hours" bounty](https://make.fun/bounty/stocks-race-24h-20261202-0400) ($100 in USDC, top 50 share it, $20 for 1st).

My referral code: `t6bk768d` — https://make.fun/r/t6bk768d

## The bot

`main.ts` trades four tokenized US stocks and ETFs on Solana (NVDAx, QQQx, SPYx, TSLAx) on 1-minute on-chain prices, with $1,000 of paper money, long only.

Tokenized stocks move in multi-hour intraday trends, but 1-minute noise and ~15bps a round trip eat fast strategies alive — every baseline that trades often loses money on the published dev window. So this bot trades rarely: once an hour it ranks the four assets by their trailing 4-hour return and holds the best two, but only while a 4-hour return clears 0.3% — otherwise it sits in cash. A sell's proceeds never fund a buy in the same reply, so a rebalance that sells sends its buys on the next batch.

On the published 24-hour dev window it returns **+1.69%** in 8 trades (max drawdown 1.53%, no rejected orders), against +0.20% for buy-and-hold and losses for every active baseline. It stays profitable even at double the fees.

## What this repository hands in

- `main.ts` — the entrypoint (Node 22, standard library only, plus the kit's bars shim in `vendor/`). It speaks the kit's `agent-fun/bars-replay/v1` protocol through `runBars`.
- `vendor/makefun-bars.ts` — the kit's bars shim, copied byte for byte from the kit's `sdk/`.

## Run it locally

Grade it on the dev window with the kit's own command line:

```sh
node cli/makefun.mjs grade-local --kit . --bot <this directory> --driver process
```
