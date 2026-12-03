"""Turnstone Forge: game configuration. A 7x7 cluster game (5+ touching pay) where every win burns away and the whole
board turns a quarter turn clockwise, everything falls toward the new floor and new symbols drop in; each turn raises
the gauge multiplier. The SDK sample 0_0_cluster (sample_config.py) supplies the defaults; the bet modes come from the
Stake 3-star release layer (release.py). Symbols (frontend ids): H1 salamander, H2 crown, H3 gauntlet, H4 anvil,
L1 jade, L2 gold, L3 violet, L4 frost, L5 fire, W wild (Lava Orb), S scatter (Forge Eye)."""

import os

from sample_config import GameConfig as SampleConfig
from release import LADDER, RTP, WINCAP, build_bet_modes

# a cluster of 5, 6, ... 15+ pays this many times its 5-pay (the frontend's STEPS)
STEPS = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 15]
PAY5 = {"L5": .5, "L4": .6, "L3": .8, "L2": 1.0, "L1": 1.4, "H4": 2.0, "H3": 2.8, "H2": 4.0, "H1": 5.5}  # x the bet for 5
BASE_LADDER = [1, 2, 3, 5, 10]                                  # the gauge in a base spin, by turns
FS_LADDER = [1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 10]      # the gauge in the free spins: it never cools (a step every 2 turns)
HEAT = [1, 2, 3, 4, 5]                                          # Heat Mark levels 0..4 -> cluster multiplier
LOWS = ["L1", "L2", "L3", "L4", "L5"]
# the bonuses: Heat Mark floor (every cell at least this level for the whole bonus) and the gauge's first step
BONUS_KIND = {"awakens": (0, 0), "molten": (1, 0), "whitehot": (1, 8)}  # White-Hot: the gauge from x5 (FS_LADDER[8])
ERUPTION_CHANCE = .2           # per free spin: 2 to 4 Lava Orbs rain onto the board as wilds
STRIKE_EVERY, STRIKE_SPINS, STRIKE_MAX = 4, 1, 3   # Forge Strike: every full turn, +1 spin, up to 3 symbols forged


class GameConfig(SampleConfig):

    def __init__(self):
        super().__init__()
        self.game_id = "turnstone_forge"
        self.working_name = "Turnstone Forge"
        self.rtp, self.wincap = RTP, WINCAP
        self.construct_paths()
        self.num_reels = 7
        self.num_rows = [7] * 7
        self.include_padding = False
        sizes = [(n, n) for n in range(5, 15)] + [(15, 49)]
        self.paytable = self.convert_range_table({(sz, s): round(p * STEPS[i], 4) for s, p in PAY5.items() for i, sz in enumerate(sizes)})
        self.special_symbols = {"wild": ["W"], "scatter": ["S"]}
        # 3 / 4 / 5+ Forge Eyes: 8 / 10 / 12 free spins; in the free spins 3 / 4 / 5+: +3 / +4 / +5
        self.freespin_triggers = {
            self.basegame_type: {n: {3: 8, 4: 10}.get(n, 12) for n in range(3, 50)},
            self.freegame_type: {n: min(n, 5) for n in range(3, 50)},
        }
        self.anticipation_triggers = {self.basegame_type: 2, self.freegame_type: 2}
        self.reels = {r: self.read_reels_csv(os.path.join(self.reels_path, f"{r}.csv")) for r in ("BR0", "BB0", "FR0", "WCAP")}
        self.bet_modes = build_bet_modes(self, LADDER, self.conditions)

    def conditions(self, name, mode, criteria):
        """Conditions of one criteria of a mode (see release.py); force_wincap / force_freegame are added there."""
        base, free = self.basegame_type, self.freegame_type
        reels = {base: {"BB0" if name == "boost" else "BR0": 1}, free: {"FR0": 1}}
        if criteria == "wincap":
            reels[free] = {"FR0": 1, "WCAP": 4}
        cond = {"reel_weights": reels}
        if criteria in ("wincap", "freegame") or mode["kind"] == "buy":
            # a bought bonus lands with its Forge Eyes: 3 (8 spins), 4 (10) or 5 (12); a natural one mostly with 3
            cond["scatter_triggers"] = {"awakens": {3: 1}, "molten": {4: 1}, "whitehot": {5: 1}}.get(name, {3: 20, 4: 4, 5: 1})
        return cond
