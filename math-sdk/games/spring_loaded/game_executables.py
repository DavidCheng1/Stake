"""Spring Loaded rules: pay-anywhere wins with expanding keys, the tumble (poof, gravity, refill from the reels), the
crank and the Jack's multiplier."""
import random
from collections import defaultdict

from game_calculations import GameCalculations
from src.calculations.scatter import Scatter
from src.events.events import (update_freespin_event, win_info_event, update_tumble_win_event, fs_trigger_event,
                               set_win_event, set_total_event)
from game_config import TIERS, NOTCHES, KEY_NOTCHES, POPS, POPS_WCAP, RETRIGGER
from game_events import expand_event, tumble_event, crank_event, jack_win_event

COLS, ROWS = 6, 5


def weighted(table):
    x = random.random() * sum(table.values())
    for v, w in table.items():
        x -= w
        if x < 0:
            return v
    return next(iter(table))


class GameExecutables(GameCalculations):

    # ---- the wind-up key springs up over its whole reel (presents on that reel stay where they are)
    def expand_keys(self):
        reels = []
        for c in range(COLS):
            if c in self.key_cols or not any(s.name == "W" for s in self.board[c]):
                continue
            for r in range(ROWS):
                if self.board[c][r].name != "S":
                    self.board[c][r] = self.create_symbol("W")
            self.key_cols.add(c)
            reels.append(c)
        if reels:
            self.get_special_symbols_on_board()
            expand_event(self, reels)

    # ---- wins: 8+ of a toy anywhere; every key counts as one of each toy (a toy needs at least one of its own)
    def find_wins(self):
        where = defaultdict(list)
        keys = []
        for c in range(COLS):
            for r in range(ROWS):
                n = self.board[c][r].name
                if n == "W":
                    keys.append({"reel": c, "row": r})
                elif n != "S":
                    where[n].append({"reel": c, "row": r})
        wins, total = [], 0.0
        for sym, pos in where.items():
            n = len(pos) + len(keys)
            if n < TIERS[0][0] or (n, sym) not in self.config.paytable:
                continue
            base = self.config.paytable[(n, sym)]
            # Stake pays in steps of 0.1x the bet: each win is rounded to the nearest 0.1x, at least 0.1x
            win = round(max(.1, round(base, 1)), 1)
            total += win
            allpos = pos + keys
            for p in allpos:
                self.board[p["reel"]][p["row"]].explode = True
            centre = min(allpos, key=lambda p: (p["reel"] - 2.5) ** 2 + (p["row"] - 2) ** 2)
            wins.append({"symbol": sym, "win": win, "positions": allpos,
                         "meta": {"globalMult": 1, "clusterMult": 0, "winWithoutMult": base, "overlay": centre}})
        total = round(total, 1)
        self.win_data = {"totalWin": total, "wins": wins}
        Scatter.record_scatter_wins(self)
        self.win_manager.update_spinwin(total)
        self.win_manager.tumble_win = total

    # ---- the crank: a notch per tumble, two per key reel in a win, one per free spin; the 4th notch pops the Jack
    def turn_crank(self, why):
        self.notch += 1
        pop = 0
        if self.notch >= NOTCHES:
            pop = weighted(POPS_WCAP if self.criteria == "wincap" else POPS)
            self.jack_mult += pop
            self.notch = 0
        crank_event(self, why, pop)

    # ---- THE TUMBLE: winners go poof, everything falls, new toys drop in from the reels (continuing above the window)
    def tumble(self):
        exploding = []
        key_reels = set()
        for c in range(COLS):
            for r in range(ROWS):
                s = self.board[c][r]
                if s.explode:
                    exploding.append({"reel": c, "row": r})
                    if s.name == "W":
                        key_reels.add(c)
        board = []
        for c in range(COLS):
            keep = [s for s in self.board[c] if not s.explode]
            new = []
            for _ in range(ROWS - len(keep)):
                self.reel_positions[c] = (self.reel_positions[c] - 1) % len(self.reelstrip[c])
                new.insert(0, self.create_symbol(self.reelstrip[c][self.reel_positions[c]]))
            board.append(new + keep)
        self.board = board
        self.key_cols -= key_reels
        self.get_special_symbols_on_board()
        tumble_event(self, exploding)
        self.turn_crank("tumble")
        for _ in range(KEY_NOTCHES * len(key_reels)):
            self.turn_crank("key")
        self.expand_keys()

    # ---- end of a spin: the Jack's multiplier on the spin's whole win (never past the max win)
    def set_end_tumble_event(self):
        before = self.win_manager.spin_win
        if before > 0 and self.jack_mult > 1:
            already = self.win_manager.running_bet_win - before
            after = round(min(before * self.jack_mult, self.config.wincap - already), 1)
            self.win_manager.set_spin_win(after)
            jack_win_event(self, before, self.jack_mult, after)
            update_tumble_win_event(self)
            self.evaluate_wincap()
        if self.win_manager.spin_win > 0:
            set_win_event(self)
        set_total_event(self)

    # no padding rows: the SDK's events would add 1 to every row by default
    def emit_tumble_win_events(self) -> None:
        if self.win_data["totalWin"] > 0:
            win_info_event(self, include_padding_index=False)
            update_tumble_win_event(self)
            self.evaluate_wincap()

    def update_freespin_amount(self, scatter_key: str = "scatter") -> None:
        self.tot_fs = self.config.freespin_triggers[self.gametype][self.count_special_symbols(scatter_key)]
        fs_trigger_event(self, include_padding_index=False, basegame_trigger=True, freegame_trigger=False)

    def update_fs_retrigger_amt(self, scatter_key: str = "scatter") -> None:
        self.tot_fs += RETRIGGER
        fs_trigger_event(self, include_padding_index=False, freegame_trigger=True, basegame_trigger=False)

    def update_freespin(self) -> None:
        """Called before a new reveal during the free spins."""
        self.fs += 1
        update_freespin_event(self)
        self.win_manager.reset_spin_win()
        self.win_data = {}
        self.key_cols = set()
