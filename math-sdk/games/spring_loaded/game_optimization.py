"""Optimizer setup: every mode of the ladder at exactly RTP (release.py). Tune the ladder there; SCALING shapes a
mode's win tail when a 3-star metric is over its limit (see game_stats.py)."""

from release import LADDER, optimizer_params

SCALING = {
    # Chance x3: its etl40b in the SDK reading (wins >= 40x the price, in base bets) was 0.92 over the 0.9 limit; the rare
    # base-game wins of 80x..1000x (0.145 of it) are made less likely, the optimizer pays the RTP back in medium wins
    "boost": [{"criteria": "basegame", "scale_factor": 0.4, "win_range": (80, 1000), "probability": 1.0}],
}


class OptimizationSetup:
    """Builds game_config.opt_params for every bet mode."""

    def __init__(self, game_config):
        optimizer_params(game_config, LADDER, SCALING)
