from game_executables import GameExecutables
from game_config import WOUND_UP, MIDNIGHT
from game_events import jack_event


class GameStateOverride(GameExecutables):
    """Per-round state: the crank's notches, the Jack's multiplier (0: he has not popped), the reels a key has
    sprung over, and how many presents started Wound Up."""

    def reset_book(self):
        super().reset_book()
        self.notch = 0
        self.jack_mult = 0
        self.key_cols = set()
        self.presents = 0
        self.per_spin = 1

    def reset_fs_spin(self):
        super().reset_fs_spin()
        # the start of the free spins by the presents that started them: 4 (Super Wound Up) have the Jack out at x10, 5+
        # (Midnight Wound Up) too, with the crank turning two notches a spin
        spins, start, per_spin = WOUND_UP[min(max(self.presents, 3), MIDNIGHT)]
        self.notch = 0
        self.jack_mult = start
        self.per_spin = per_spin
        self.key_cols = set()
        jack_event(self, self.presents >= MIDNIGHT)

    def assign_special_sym_function(self):
        pass

    def run_freespin_from_base(self, scatter_key="scatter"):
        self.presents = self.count_special_symbols(scatter_key)
        # tier: which bonus (3 Wound Up, 4 Super, 5 Midnight for 5+); Mystery Present's fences find their books by it
        self.record({"kind": self.presents, "symbol": scatter_key, "gametype": self.gametype, "tier": min(self.presents, MIDNIGHT)})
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
            cond = self.get_current_distribution_conditions()
            if cond.get("presents") and min(self.presents, MIDNIGHT) != cond["presents"]:  # exactly the bonus asked for
                self.repeat = True
            if cond.get("no_freegame") and self.triggered_freegame:  # Mystery Present's rounds without a bonus
                self.repeat = True
