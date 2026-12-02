"""Play single rounds directly (no threads) to debug the rules: prints each book's events in short.

    math-sdk\\env\\Scripts\\python.exe games\\turnstone_forge\\debug_round.py <mode> <criteria> [sims] [--events]"""
import json, sys, time
from collections import Counter
from gamestate import GameState
from game_config import GameConfig

mode = sys.argv[1] if len(sys.argv) > 1 else "base"
crit = sys.argv[2] if len(sys.argv) > 2 else "basegame"
sims = int(sys.argv[3]) if len(sys.argv) > 3 else 5
config = GameConfig()
gs = GameState(config)
gs.betmode, gs.criteria = mode, crit
t0 = time.time()
wins = []
for sim in range(sims):
    gs.run_spin(sim)
    ev = gs.book.events if hasattr(gs.book, "events") else gs.book.to_json()["events"]
    types = Counter(e["type"] for e in ev)
    wins.append(gs.final_win)
    if "--events" in sys.argv or sims <= 5:
        print(f"sim {sim}: final {gs.final_win:.2f}x  events {dict(types)}")
print(f"{sims} rounds in {time.time() - t0:.1f} s, avg {sum(wins) / len(wins):.2f}x, max {max(wins):.1f}x")
if "--dump" in sys.argv:
    print(json.dumps(ev[:30], indent=None)[:4000])
