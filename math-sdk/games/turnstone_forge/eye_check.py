"""How often two Forge Eyes share a column (or a row) on any board a round shows: after the draw and after every turn.

    math-sdk/env/Scripts/python.exe games/turnstone_forge/eye_check.py [base spins] [bonuses]"""
import sys, time
from gamestate import GameState
from game_config import GameConfig

spins = int(sys.argv[1]) if len(sys.argv) > 1 else 20000
bon = int(sys.argv[2]) if len(sys.argv) > 2 else 300
config = GameConfig()
gs = GameState(config)
stats = {"boards": 0, "col": 0, "row": 0, "rounds_col": 0}
bad_round = [False]


def check(where):
    eyes = [(c, r) for c in range(7) for r in range(7) if gs.board[c][r].name == "S"]
    stats["boards"] += 1
    if len({c for c, _ in eyes}) < len(eyes):
        stats["col"] += 1; bad_round[0] = True
    if len({r for _, r in eyes}) < len(eyes):
        stats["row"] += 1


orig_turn, orig_draw = gs.turn, gs.draw_board
gs.turn = lambda: (orig_turn(), check("turn"))[0]
gs.draw_board = lambda *a, **k: (orig_draw(*a, **k), check("draw"))[0]
for mode, crit, n in (("base", "basegame", spins), ("awakens", "freegame", bon), ("whitehot", "freegame", bon)):
    gs.betmode, gs.criteria = mode, crit
    t0 = time.time(); before = dict(stats); rounds_bad = 0
    for sim in range(n):
        bad_round[0] = False
        gs.run_spin(sim)
        rounds_bad += bad_round[0]
    d = {k: stats[k] - before[k] for k in ("boards", "col", "row")}
    print(f"{mode}: {n} rounds, {d['boards']} boards; two Eyes in a column on {d['col']} boards ({rounds_bad} rounds, 1 in {n / max(1, rounds_bad):.0f}); in a row on {d['row']}  ({time.time() - t0:.0f} s)")
