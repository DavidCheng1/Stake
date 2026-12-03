from game_executables import GameExecutables
from game_config import BONUS_KIND


class GameStateOverride(GameExecutables):
    """Per-round state: the gauge's turns, the board's quarter turns since the bonus began (Heat Marks live in the
    board's own cells), the Heat Marks and their floor."""

    def reset_book(self):
        super().reset_book()
        self.tilts = 0
        self.rot = 0
        self.heat = {}
        self.heat_floor = 0
        self.eyes = 0  # Forge Eyes collected this spin

    def reset_fs_spin(self):
        super().reset_fs_spin()
        # a bought Molten or White-Hot Forge: every cell at least x2 for the whole bonus; White-Hot: the gauge from x5
        floor, gauge0 = BONUS_KIND.get(getattr(self, "betmode", None), (0, 0))
        self.rot = 0
        self.heat_floor = floor
        self.heat = {(r, c): floor for r in range(7) for c in range(7)} if floor else {}
        self.tilts = gauge0

    def assign_special_sym_function(self):
        pass

    # ---- Forge Eyes are collected: an Eye stays where it lands until the board turns, then flies into the Eye counter
    # (game_executables.turn), so no Eye ever turns with the board and the reels (Eyes 7 stops apart) keep them one per
    # column. A spin's Eyes are the ones collected plus the ones still on the board; 3+ start (or add) free spins
    def eye_count(self):
        return self.eyes + self.count_special_symbols("scatter")

    def check_fs_condition(self, scatter_key="scatter"):
        return self.eye_count() >= min(self.config.freespin_triggers[self.gametype]) and not self.repeat

    def check_freespin_entry(self, scatter_key="scatter"):
        if self.get_current_distribution_conditions()["force_freegame"] and self.eye_count() >= min(self.config.freespin_triggers[self.gametype]):
            return True
        self.repeat = True
        return False

    def run_freespin_from_base(self, scatter_key="scatter"):
        self.record({"kind": self.eye_count(), "symbol": scatter_key, "gametype": self.gametype})
        self.update_freespin_amount()
        self.run_freespin()

    def check_repeat(self) -> None:
        """Checks if the spin failed a criteria constraint at any point."""
        if self.repeat is False:
            win_criteria = self.get_current_betmode_distributions().get_win_criteria()
            if win_criteria is not None and self.final_win != win_criteria:
                self.repeat = True
            if self.get_current_distribution_conditions()["force_freegame"] and not (self.triggered_freegame):
                self.repeat = True
            if self.win_manager.running_bet_win == 0 and self.criteria != "0":
                self.repeat = True
