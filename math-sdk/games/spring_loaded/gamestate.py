"""Spring Loaded rounds. A spin: the board is drawn and keys spring up over their reels; while it has a win, the win is
paid, the winners go poof, new toys tumble in and the crank turns (game_executables.tumble); at the end the Jack's
multiplier (if he popped) multiplies the spin's whole win. Wound Up: every free spin turns the crank once before the
toys land (two in Midnight Wound Up); the crank and the Jack's multiplier carry over; 3+ presents: +5 spins."""
from game_override import GameStateOverride


class GameState(GameStateOverride):

    def cascade(self):
        """Wins and tumbles until the board has no win or the max win is reached, then the Jack's multiplier."""
        while True:
            self.find_wins()
            if self.win_data["totalWin"] <= 0:
                break
            self.emit_tumble_win_events()
            if self.wincap_triggered:
                break
            self.tumble()
        self.set_end_tumble_event()
        self.win_manager.update_gametype_wins(self.gametype)

    def run_spin(self, sim, simulation_seed=None):
        self.reset_seed(sim)
        self.repeat = True
        while self.repeat:
            self.reset_book()
            self.draw_board()
            self.expand_keys()
            self.cascade()
            if self.check_fs_condition() and self.check_freespin_entry() and not self.wincap_triggered:
                self.run_freespin_from_base()
            self.evaluate_finalwin()
            self.check_repeat()
        self.imprint_wins()

    def run_freespin(self):
        self.reset_fs_spin()
        while self.fs < self.tot_fs and not self.wincap_triggered:
            self.update_freespin()
            for _ in range(self.per_spin):  # Midnight Wound Up: two notches a spin
                self.turn_crank("spin")
            self.draw_board()
            self.expand_keys()
            self.cascade()
            if self.check_fs_condition() and not self.wincap_triggered:
                self.update_fs_retrigger_amt()
        self.end_freespin()
