"""Turnstone Forge rounds. A spin: the board is drawn; while it has a win, the win is paid (times the gauge, and in the
free spins the hottest Heat Mark under it), the winners burn away and the board turns (game_executables.turn). Free
spins: each spin the Heat Marks cool a step and now and then an Eruption drops wilds; the gauge never cools; every full
turn (4 turns) the Forge Strike adds 1 spin and forges up to 3 of a low symbol into wilds; 3 / 4 / 5+ Forge Eyes: +3 / +4 / +5 spins."""
from game_override import GameStateOverride
from game_config import STRIKE_EVERY
from game_events import heat_event, gauge_event


class GameState(GameStateOverride):

    def cascade(self):
        """Wins, turns and (free spins) Forge Strikes until the board has no win or the max win is reached."""
        fs = self.gametype == self.config.freegame_type
        struck_at = self.tilts if fs else -1
        while True:
            self.find_wins()
            if self.win_data["totalWin"] <= 0:
                break
            self.emit_tumble_win_events()
            if self.wincap_triggered:
                break
            self.turn()
            if fs and self.tilts % STRIKE_EVERY == 0 and self.tilts != struck_at:
                struck_at = self.tilts
                self.forge_strike()
        self.set_end_tumble_event()
        self.win_manager.update_gametype_wins(self.gametype)

    def run_spin(self, sim, simulation_seed=None):
        self.reset_seed(sim)
        self.repeat = True
        while self.repeat:
            self.reset_book()
            self.draw_board()
            self.cascade()
            if self.check_fs_condition() and self.check_freespin_entry() and not self.wincap_triggered:
                self.run_freespin_from_base()
            self.evaluate_finalwin()
            self.check_repeat()
        self.imprint_wins()

    def run_freespin(self):
        self.reset_fs_spin()
        heat_event(self)
        gauge_event(self)
        while self.fs < self.tot_fs and not self.wincap_triggered:
            self.update_freespin()
            self.cool_heat()
            heat_event(self)
            self.draw_board()
            self.eruption()
            self.cascade()
            if self.check_fs_condition() and not self.wincap_triggered:
                self.update_fs_retrigger_amt()
        self.end_freespin()
