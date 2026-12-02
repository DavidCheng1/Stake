"""Natural numbers of the rules (no criteria, no repeats): base spins drawn straight from the reels, their win and how
often 3+ Forge Eyes land; bonuses forced per buy mode, their average and spread.

    math-sdk\env\Scripts\python.exe games\turnstone_forge\natural.py [base spins] [bonuses per kind]"""
import sys, time, statistics
from gamestate import GameState
from game_config import GameConfig

spins = int(sys.argv[1]) if len(sys.argv) > 1 else 20000
bon = int(sys.argv[2]) if len(sys.argv) > 2 else 300
config = GameConfig()
gs = GameState(config)
for mode in ("base", "boost"):
    gs.betmode, gs.criteria = mode, "basegame"
    t0 = time.time(); tot = hits = trig = 0; big = 0
    for sim in range(spins):
        gs.reset_seed(sim); gs.reset_book()
        gs.create_board_reelstrips()
        if gs.count_special_symbols("scatter") >= 3:
            trig += 1
        gs.cascade()
        w = gs.win_manager.running_bet_win
        tot += w; hits += w > 0; big = max(big, w)
    print(f"{mode}: base RTP (no bonus) {tot / spins:.4f}, hit 1 in {spins / max(1, hits):.2f}, bonus 1 in {spins / max(1, trig):.0f}, max {big:.1f}x  ({time.time() - t0:.0f} s)")
for mode in ("awakens", "molten", "whitehot"):
    gs.betmode, gs.criteria = mode, "freegame"
    t0 = time.time(); wins = []
    for sim in range(bon):
        gs.run_spin(sim)
        wins.append(gs.final_win)
    wins.sort()
    print(f"{mode}: avg {statistics.mean(wins):.1f}x, median {statistics.median(wins):.1f}x, p90 {wins[int(.9 * len(wins))]:.0f}x, max {wins[-1]:.0f}x, "
          f"at cap {sum(1 for w in wins if w >= config.wincap)}  ({time.time() - t0:.0f} s)")
