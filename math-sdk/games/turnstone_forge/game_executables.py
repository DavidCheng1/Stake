"""Turnstone Forge rules: cluster wins with the gauge and Heat Marks, the Turn (burn, quarter turn clockwise, gravity,
refill from the reels), Molten Wilds, Forge Strike and Eruption."""
import random

from game_calculations import GameCalculations
from src.calculations.cluster import Cluster
from src.events.events import update_freespin_event, win_info_event, update_tumble_win_event, fs_trigger_event
from game_config import BASE_LADDER, FS_LADDER, HEAT, LOWS, STRIKE_EVERY, STRIKE_SPINS, STRIKE_MAX, ERUPTION_CHANCE
from game_events import turn_event, heat_event, forge_strike_event, eruption_event

N = 7


class GameExecutables(GameCalculations):
    config_strike_spins = STRIKE_SPINS

    # ---- the gauge: x1 x2 x3 x5 x10 by turns in a base spin; it keeps climbing in the free spins
    def gauge(self):
        ladder = FS_LADDER if self.gametype == self.config.freegame_type else BASE_LADDER
        return ladder[min(self.tilts, len(ladder) - 1)]

    # ---- Heat Marks live in the board's own cells, so they turn with it: rot = quarter turns since the bonus began
    def board_cell(self, r, c):
        for _ in range(self.rot % 4):
            r, c = N - 1 - c, r
        return r, c

    def screen_cell(self, br, bc):
        for _ in range(self.rot % 4):
            br, bc = bc, N - 1 - br
        return br, bc

    def heat_at(self, r, c):
        return HEAT[self.heat.get(self.board_cell(r, c), 0)]

    def heat_screen(self):
        return sorted((self.screen_cell(*k), lv) for k, lv in self.heat.items())

    def cool_heat(self):
        """Each free spin the marks cool a step (x5 -> x4 ... x2 -> gone), never below the bonus's floor."""
        for k in list(self.heat):
            lv = self.heat[k]
            if lv <= self.heat_floor:
                continue
            if lv - 1 >= max(1, self.heat_floor):
                self.heat[k] = lv - 1
            else:
                del self.heat[k]

    # ---- wins: 5+ touching (wilds join), times the gauge, times the hottest Heat Mark under the cluster
    def find_wins(self):
        clusters = Cluster.get_clusters(self.board, "wild")
        fs = self.gametype == self.config.freegame_type
        mult = self.gauge()
        wins, total = [], 0
        for sym, groups in clusters.items():
            for cl in groups:
                n = len(cl)
                if (n, sym) not in self.config.paytable:
                    continue
                hot = max(self.heat_at(row, reel) for reel, row in cl) if fs else 1
                base = self.config.paytable[(n, sym)]
                # Stake pays in steps of 0.1x the bet: each win is rounded to the nearest 0.1x, at least 0.1x
                win = round(max(.1, round(base * mult * hot, 1)), 1)
                total += win
                pos = [{"reel": reel, "row": row} for reel, row in cl]
                centre = Cluster.get_central_cluster_position(pos)
                wins.append({"symbol": sym, "clusterSize": n, "win": win, "positions": pos,
                             "meta": {"globalMult": mult, "clusterMult": hot, "winWithoutMult": base, "overlay": {"reel": centre[0], "row": centre[1]}}})
                for reel, row in cl:
                    self.board[reel][row].explode = True
        total = round(total, 1)
        self.win_data = {"totalWin": total, "wins": wins}
        Cluster.record_cluster_wins(self)
        self.win_manager.update_spinwin(total)
        self.win_manager.tumble_win = total

    # ---- THE TURN: winners burn (a wild in a free-spin win stays molten for one more win), every burst cell heats up,
    # the board turns a quarter turn clockwise, everything falls to the new floor, new symbols drop in from the reels
    def turn(self):
        fs = self.gametype == self.config.freegame_type
        exploding, molten, eyes = [], [], []
        for c in range(N):
            for r in range(N):
                s = self.board[c][r]
                if s.name == "S":  # a Forge Eye flies into the Eye counter before the board turns (no heat: not a win)
                    s.explode = True
                    eyes.append({"reel": c, "row": r})
                    continue
                if not s.explode:
                    continue
                if fs:
                    k = self.board_cell(r, c)
                    self.heat[k] = min(4, self.heat.get(k, 0) + 1)
                if fs and s.name == "W" and not s.locked:  # locked = molten: it already stayed once
                    s.explode = False
                    s.locked = True
                    molten.append({"reel": c, "row": r})
                    continue
                exploding.append({"reel": c, "row": r})
        self.eyes += len(eyes)
        # rotate: (column c, row r) -> (column N-1-r, row c)
        rotated = [[None] * N for _ in range(N)]
        for c in range(N):
            for r in range(N):
                rotated[N - 1 - r][c] = self.board[c][r]
        self.rot += 1
        # gravity and refill, column by column, from that column's reel strip (continuing above its window). No Eye is
        # left on the board when it turns and a reel never has two within 7 stops: a column never gets a second Eye
        board = []
        for c in range(N):
            keep = [s for s in rotated[c] if not s.explode]
            new = []
            for _ in range(N - len(keep)):
                self.reel_positions[c] = (self.reel_positions[c] - 1) % len(self.reelstrip[c])
                new.insert(0, self.create_symbol(self.reelstrip[c][self.reel_positions[c]]))
            board.append(new + keep)
        self.board = board
        self.get_special_symbols_on_board()
        self.tilts += 1
        turn_event(self, exploding, molten, eyes)
        if fs:
            heat_event(self)

    # ---- FORGE STRIKE (free spins, every full turn): +2 spins, up to 5 of one low symbol forged into wilds
    def forge_strike(self):
        present = [s for s in LOWS if any(sym.name == s for reel in self.board for sym in reel)]
        self.tot_fs += STRIKE_SPINS
        if not present:
            forge_strike_event(self, None, [])
            return
        sym = random.choice(present)
        cells = sorted(((c, r) for c in range(N) for r in range(N) if self.board[c][r].name == sym), key=lambda p: (-p[0], p[1]))[:STRIKE_MAX]
        for c, r in cells:
            self.board[c][r] = self.create_symbol("W")
        self.get_special_symbols_on_board()
        forge_strike_event(self, sym, [{"reel": c, "row": r} for c, r in cells])

    # ---- ERUPTION (now and then at the start of a free spin): 2 to 4 Lava Orbs land as wilds
    def eruption(self):
        if random.random() >= ERUPTION_CHANCE:
            return
        cells = [(c, r) for c in range(N) for r in range(N) if self.board[c][r].name not in ("W", "S")]
        hits = random.sample(cells, min(len(cells), random.randint(2, 4)))
        for c, r in hits:
            self.board[c][r] = self.create_symbol("W")
        self.get_special_symbols_on_board()
        eruption_event(self, [{"reel": c, "row": r} for c, r in hits])

    # no padding rows: the SDK's events would add 1 to every row by default
    def emit_tumble_win_events(self) -> None:
        if self.win_data["totalWin"] > 0:
            win_info_event(self, include_padding_index=False)
            update_tumble_win_event(self)
            self.evaluate_wincap()

    def update_freespin_amount(self, scatter_key: str = "scatter") -> None:
        self.tot_fs = self.config.freespin_triggers[self.gametype][self.eye_count()]
        fs_trigger_event(self, include_padding_index=False, basegame_trigger=True, freegame_trigger=False)
        self.book.events[-1]["eyes"] = self.eye_count()

    def update_fs_retrigger_amt(self, scatter_key: str = "scatter") -> None:
        self.tot_fs += self.config.freespin_triggers[self.gametype][self.eye_count()]
        fs_trigger_event(self, include_padding_index=False, freegame_trigger=True, basegame_trigger=False)
        self.book.events[-1]["eyes"] = self.eye_count()

    def update_freespin(self) -> None:
        """Called before a new reveal during freegame."""
        self.fs += 1
        self.eyes = 0  # every free spin collects its own Forge Eyes
        update_freespin_event(self)
        self.win_manager.reset_spin_win()
        self.win_data = {}
