"""Turnstone Forge reel strips: 7 reels per set, written to reels/<set>.csv (one row per stop, one column per reel).

    math-sdk\\env\\Scripts\\python.exe games\\turnstone_forge\\make_reels.py

Every reel is a shuffle of the set's symbol counts (fixed seed, so the strips are reproducible). Sets:
  BR0   base game                          FR0   free spins (a few more wilds and highs)
  BB0   Chance x3 (Forge Eyes 3x as often) WCAP  rounds aimed at the max win (many wilds and highs)
Symbols: H1 lava salamander, H2 molten crown, H3 gauntlet, H4 sword and anvil; L1 jade, L2 gold, L3 violet, L4 frost,
L5 fire turnstone; W the Lava Orb (wild); S the Forge Eye (scatter)."""
import csv
import os
import random

HERE = os.path.dirname(os.path.abspath(__file__))
LEN = 160  # stops per reel
SETS = {
    "BR0": {"L5": 30, "L4": 28, "L3": 26, "L2": 24, "L1": 22, "H4": 10, "H3": 8, "H2": 6, "H1": 5, "W": 3.2, "S": 1.5},
    "BB0": {"L5": 30, "L4": 28, "L3": 26, "L2": 24, "L1": 22, "H4": 10, "H3": 8, "H2": 6, "H1": 5, "W": 3.2, "S": 2.2},
    "FR0": {"L5": 30, "L4": 28, "L3": 26, "L2": 24, "L1": 22, "H4": 11, "H3": 9, "H2": 7, "H1": 6, "W": 4.0, "S": 1.2},
    "WCAP": {"L5": 14, "L4": 13, "L3": 12, "L2": 11, "L1": 10, "H4": 15, "H3": 14, "H2": 13, "H1": 12, "W": 14.0, "S": 2.0},
}


def strip(weights, rng):
    total = sum(weights.values())
    counts = {s: max(1, round(w / total * LEN)) for s, w in weights.items()}
    while sum(counts.values()) > LEN:  # rounding: trim the commonest
        counts[max(counts, key=counts.get)] -= 1
    while sum(counts.values()) < LEN:
        counts[max(counts, key=counts.get)] += 1
    reel = [s for s, n in counts.items() for _ in range(n)]
    for _ in range(200):  # no two Forge Eyes within 7 stops: one reel shows at most one at a time
        rng.shuffle(reel)
        eyes = [i for i, s in enumerate(reel) if s == "S"]
        if all((b - a) % LEN >= 7 for a, b in zip(eyes, eyes[1:] + eyes[:1])) or len(eyes) < 2:
            break
    return reel


def main():
    rng = random.Random(20261203)
    os.makedirs(os.path.join(HERE, "reels"), exist_ok=True)
    for name, w in SETS.items():
        reels = [strip(w, rng) for _ in range(7)]
        with open(os.path.join(HERE, "reels", name + ".csv"), "w", newline="", encoding="utf-8") as f:
            csv.writer(f).writerows(zip(*reels))
        print(name, {s: reels[0].count(s) for s in w})


if __name__ == "__main__":
    main()
