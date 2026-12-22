r"""The free spins by how many presents started them (3 Wound Up, 4 Super, 5 Midnight): average, median, p90, max.
Forces the trigger count through the woundup buy's conditions.   math-sdk\env\Scripts\python.exe games\spring_loaded\tiers.py [n]"""
import sys, statistics
from gamestate import GameState
from game_config import GameConfig
n = int(sys.argv[1]) if len(sys.argv) > 1 else 300
config = GameConfig(); gs = GameState(config)
mode = next(m for m in config.bet_modes if m.get_name() == "woundup")
for tier in (3, 4, 5):
    for d in mode.get_distributions():
        if d._conditions.get("scatter_triggers"):
            d._conditions["scatter_triggers"], d._conditions["presents"] = {tier: 1}, tier
    gs.betmode, gs.criteria = "woundup", "freegame"
    wins = []
    for sim in range(n):
        gs.run_spin(sim + tier * 100000); wins.append(gs.final_win)
    wins.sort()
    print(f"{tier} presents: avg {statistics.mean(wins):.1f}x, median {statistics.median(wins):.1f}x, p90 {wins[int(.9 * n)]:.0f}x, max {wins[-1]:.0f}x, at cap {sum(w >= config.wincap for w in wins)}")
