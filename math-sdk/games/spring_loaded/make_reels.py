"""Spring Loaded reel strips: 6 reels per set, written to reels/<set>.csv (one row per stop, one column per reel).

    math-sdk\\env\\Scripts\\python.exe games\\spring_loaded\\make_reels.py

Every reel is a shuffle of the set's symbol counts (fixed seed, so the strips are reproducible). Sets:
  BR0   base game                       FR0   free spins (a few more keys)
  BB0   Chance x3 (presents ~3x as often) WCAP  rounds aimed at the max win (many keys and highs)
Presents and keys are kept at least 6 stops apart, so a reel never shows two of them in its 5-row window."""
import csv
import os
import random

HERE = os.path.dirname(os.path.abspath(__file__))
LEN = 240  # stops per reel
# keys only on the reels in W_REELS (the middle two in the base game); toys spread fairly evenly so 8 of a kind stays an event
SETS = {
    "BR0": {"L4": 21, "L3": 20, "L2": 19, "L1": 18, "H4": 15, "H3": 14, "H2": 13, "H1": 12, "W": 0.75, "S": 1.3},
    "BB0": {"L4": 21, "L3": 20, "L2": 19, "L1": 18, "H4": 15, "H3": 14, "H2": 13, "H1": 12, "W": 0.75, "S": 1.9},
    "FR0": {"L4": 21, "L3": 20, "L2": 19, "L1": 18, "H4": 15, "H3": 14, "H2": 13, "H1": 12, "W": 1.4, "S": 2.2},
    "WCAP": {"L4": 10, "L3": 10, "L2": 9, "L1": 9, "H4": 16, "H3": 16, "H2": 16, "H1": 16, "W": 5, "S": 1.5},
}
W_REELS = {"BR0": (2, 3), "BB0": (2, 3), "FR0": (2, 3), "WCAP": (0, 1, 2, 3, 4, 5)}  # reels that carry keys
SPECIAL = ("W", "S")


def strip(weights, rng):
    total = sum(weights.values())
    weights = dict(weights)
    counts = {s: max(1, round(w / total * LEN)) for s, w in weights.items()}
    while sum(counts.values()) > LEN:  # rounding: trim the commonest
        counts[max(counts, key=counts.get)] -= 1
    while sum(counts.values()) < LEN:
        counts[max(counts, key=counts.get)] += 1
    reel = [s for s, n in counts.items() for _ in range(n)]
    for _ in range(500):  # specials at least 6 stops apart (round the strip)
        rng.shuffle(reel)
        sp = [i for i, s in enumerate(reel) if s in SPECIAL]
        if len(sp) < 2 or all((b - a) % LEN >= 6 for a, b in zip(sp, sp[1:] + sp[:1])):
            break
    else:
        raise RuntimeError("could not space the specials")
    return reel


def main():
    rng = random.Random(20261216)
    os.makedirs(os.path.join(HERE, "reels"), exist_ok=True)
    for name, w in SETS.items():
        reels = [strip(w if c in W_REELS[name] else {k: v for k, v in w.items() if k != "W"}, rng) for c in range(6)]
        with open(os.path.join(HERE, "reels", name + ".csv"), "w", newline="", encoding="utf-8") as f:
            csv.writer(f).writerows(zip(*reels))
        print(name, {s: reels[2].count(s) for s in w})


if __name__ == "__main__":
    main()
