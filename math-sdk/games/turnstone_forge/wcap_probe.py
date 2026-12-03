"""How close bonuses get to the cap with a given free-spin reel set (no repeats): their wins, sorted.

    math-sdk/env/Scripts/python.exe games/turnstone_forge/wcap_probe.py <mode> <reel set> [rounds]"""
import sys, time
from gamestate import GameState
from game_config import GameConfig

mode, reels, n = sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 40
config = GameConfig()
gs = GameState(config)
gs.betmode, gs.criteria = mode, "freegame"
orig = gs.get_current_distribution_conditions
def cond():
    c = dict(orig()); c["reel_weights"] = {**c["reel_weights"], config.freegame_type: {reels: 1}}; c["force_wincap"] = False
    return c
gs.get_current_distribution_conditions = cond
t0 = time.time(); wins = []
for sim in range(n):
    gs.run_spin(sim); wins.append(gs.final_win)
wins.sort()
print(f"{mode} on {reels}: {n} bonuses in {time.time() - t0:.0f} s; avg {sum(wins) / n:.0f}x, p50 {wins[n // 2]:.0f}, p90 {wins[int(n * .9)]:.0f}, top {[round(w) for w in wins[-5:]]}, at cap {sum(w >= config.wincap for w in wins)}")
