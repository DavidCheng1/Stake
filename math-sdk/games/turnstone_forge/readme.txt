Turnstone Forge math (Stake math SDK, built on the stake-3star template; the frontend is turnstone-web/).

  game_config.py      symbols, pays (0.1x steps), the gauge ladders, Heat Marks, bonus kinds, reels, modes (from release.py)
  game_executables.py the rules: cluster wins, the Turn (burn, quarter turn, gravity, refill), Molten Wilds, Heat Marks,
                      Forge Strike, Eruption
  gamestate.py        a round: base spin, the free spins
  game_events.py      the events the frontend plays (turn, heat, forgeStrike, eruption, gauge, besides the SDK's)
  release.py          the mode ladder (base, boost = Chance x3, awakens 150x, molten 350x, whitehot 850x), 96 %, 10,000x
  make_reels.py       writes reels/*.csv
  natural.py          natural averages (no optimizer): base RTP, bonus frequency, each bonus's average
  debug_round.py      plays single rounds of a mode and criteria and prints their events
  run.py              simulate, optimize to 96.00 %, stats, format checks (run.py 20000 5000 for a quick run)
