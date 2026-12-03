"""Turnstone Forge events (besides the SDK's reveal, winInfo, freeSpinTrigger, updateFreeSpin, setWin ...). Positions are
{"reel": column, "row": row from the top} on the board as it stands at that moment (no padding rows)."""

TURN = "turn"
HEAT = "heat"
FORGE_STRIKE = "forgeStrike"
ERUPTION = "eruption"
GAUGE = "gauge"


def board_client(gamestate):
    return [[sym.name for sym in reel] for reel in gamestate.board]


def turn_event(gamestate, exploding, molten, eyes):
    """A win burned away (exploding; molten wilds stay), the Forge Eyes on the board flew into the Eye counter (eyes:
    where they were; eyeCount: the spin's Eyes collected so far), the board turned a quarter turn clockwise, everything
    fell and new symbols dropped in: the board after it, and the gauge's new step and multiplier."""
    gamestate.book.add_event({
        "index": len(gamestate.book.events), "type": TURN,
        "exploding": exploding, "molten": molten, "eyes": eyes, "eyeCount": gamestate.eyes, "board": board_client(gamestate),
        "turns": gamestate.tilts, "gauge": gamestate.gauge(),
    })


def heat_event(gamestate):
    """The Heat Marks on the board (free spins): where each is now and its level (1..4 = x2..x5). floor: the level every
    other cell has (a bought Molten or White-Hot Forge: 1, every cell at least x2; else 0, no mark); only the marks
    above it are listed, which keeps those bonuses' books about half as big."""
    floor = gamestate.heat_floor
    gamestate.book.add_event({
        "index": len(gamestate.book.events), "type": HEAT, "floor": floor,
        "marks": [{"reel": c, "row": r, "level": lv} for (r, c), lv in gamestate.heat_screen() if lv > floor],
    })


def forge_strike_event(gamestate, symbol, positions):
    gamestate.book.add_event({
        "index": len(gamestate.book.events), "type": FORGE_STRIKE,
        "symbol": symbol, "positions": positions, "spinsAdded": gamestate.config_strike_spins, "totalSpins": gamestate.tot_fs,
    })


def eruption_event(gamestate, positions):
    gamestate.book.add_event({"index": len(gamestate.book.events), "type": ERUPTION, "positions": positions})


def gauge_event(gamestate):
    gamestate.book.add_event({"index": len(gamestate.book.events), "type": GAUGE, "turns": gamestate.tilts, "gauge": gamestate.gauge()})
