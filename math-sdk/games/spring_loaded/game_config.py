"""Spring Loaded: game configuration. A 6x5 pay-anywhere tumbling game in a toy shop on Christmas Eve: 8 or more of
a toy anywhere pay, the winners go poof and new toys tumble in. Every tumble turns the crank of the Jack's box one notch;
on the 4th notch the Jack pops out with a multiplier for the whole spin (pops in one spin add up). The wind-up key (W)
springs up over its whole reel as an expanding wild; every key reel in a win winds the crank two extra notches. 3+
presents (S) start the free spins: 3 Wound Up (10 spins), 4 Super Wound Up (10 spins with the Jack already out at x10, the
same as the bought one), and 5 or more the hidden bonus, Midnight Wound Up: 15 spins, the Jack out at x10 and the crank
turning two notches every spin. In the free spins every spin turns the crank by itself and the crank and the Jack's
multiplier carry over. Mystery Present (a buy): one spin that mostly starts nothing, now and then 3, 4 or 5 presents.

Symbols (frontend ids): H1 teddy, H2 rocking horse, H3 wind-up mouse, H4 toy train, L1..L4 toy blocks A K Q J,
W wind-up key (expanding wild), S present (scatter). The SDK sample 0_0_cluster (sample_config.py) supplies the
defaults; the bet modes come from the Stake 3-star release layer (release.py)."""

import os

from sample_config import GameConfig as SampleConfig
from release import LADDER, RTP, WINCAP, build_bet_modes

# pay anywhere: 8-9, 10-11, 12-14, 15+ of a toy (keys count as every toy) pay this many times the bet
TIERS = [(8, 9), (10, 11), (12, 14), (15, 30)]
PAYS = {"H1": [1.6, 4.0, 8.0, 32.0], "H2": [1.2, 2.4, 4.8, 20.0], "H3": [0.8, 2.0, 4.0, 12.0], "H4": [0.6, 1.6, 3.2, 10.0],
        "L1": [0.4, 0.8, 2.0, 6.4], "L2": [0.3, 0.6, 1.6, 4.8], "L3": [0.2, 0.5, 1.2, 4.0], "L4": [0.2, 0.4, 1.0, 3.2]}
NOTCHES = 4                                                     # notches to a pop
KEY_NOTCHES = 2                                                 # a key reel in a win winds the crank this many notches
POPS = {2: 40, 3: 28, 5: 18, 10: 10, 25: 4}                     # the Jack's multiplier per pop (weights)
POPS_WCAP = {5: 20, 10: 40, 25: 40}                             # rounds aimed at the max win
# presents -> (free spins, the Jack's multiplier at the start, crank notches every free spin): 3 Wound Up, 4 Super Wound
# Up (the same as the bought one), 5+ Midnight Wound Up (the hidden bonus)
WOUND_UP = {3: (10, 0, 1), 4: (10, 10, 1), 5: (15, 10, 2)}
MIDNIGHT = 5
RETRIGGER = 5                                                   # 3+ presents in a free spin: +5 spins
BOUGHT = {"woundup": 3, "superwound": 4}                        # a bought bonus lands with exactly these presents


class GameConfig(SampleConfig):

    def __init__(self):
        super().__init__()
        self.game_id = "spring_loaded"
        self.working_name = "Spring Loaded"
        self.win_type = "scatter"
        self.rtp, self.wincap = RTP, WINCAP
        self.construct_paths()
        self.num_reels = 6
        self.num_rows = [5] * 6
        self.include_padding = False
        self.paytable = self.convert_range_table({(t, s): p for s, ps in PAYS.items() for t, p in zip(TIERS, ps)})
        self.special_symbols = {"wild": ["W"], "scatter": ["S"]}
        self.freespin_triggers = {
            self.basegame_type: {n: WOUND_UP[min(n, MIDNIGHT)][0] for n in range(3, 31)},
            self.freegame_type: {n: RETRIGGER for n in range(3, 31)},
        }
        self.anticipation_triggers = {self.basegame_type: 2, self.freegame_type: 2}
        self.reels = {r: self.read_reels_csv(os.path.join(self.reels_path, f"{r}.csv")) for r in ("BR0", "BB0", "FR0", "WCAP")}
        self.bet_modes = build_bet_modes(self, LADDER, self.conditions)

    def conditions(self, name, mode, criteria):
        """Conditions of one criteria of a mode (see release.py); force_wincap / force_freegame are added there."""
        base, free = self.basegame_type, self.freegame_type
        reels = {base: {"BB0" if name == "boost" else "BR0": 1}, free: {"FR0": 1}}
        if criteria == "wincap":
            reels[free] = {"FR0": 1, "WCAP": 3}
        cond = {"reel_weights": reels}
        if mode["kind"] == "buy":
            # a bought bonus lands with exactly its presents (a tumble bringing in one more would start a bigger bonus)
            n = BOUGHT[name]
            cond["scatter_triggers"], cond["presents"] = {n: 1}, n
        elif mode["kind"] == "mystery":
            # Mystery Present: 3, 4 or 5 presents by its criteria (fs3, fs4, fs5), or none (0, nobonus); the max win
            # comes through Super or Midnight Wound Up
            if criteria.startswith("fs"):
                n = int(criteria[2:])
                cond["scatter_triggers"], cond["presents"] = {n: 1}, n
            elif criteria == "wincap":
                cond["scatter_triggers"] = {4: 1, 5: 1}
            else:
                cond["no_freegame"] = True
        elif criteria in ("wincap", "freegame"):
            # a natural bonus mostly with 3 presents, now and then 4 (Super Wound Up), rarely 5 (Midnight Wound Up)
            cond["scatter_triggers"] = {3: 90, 4: 9, 5: 1}
        return cond
