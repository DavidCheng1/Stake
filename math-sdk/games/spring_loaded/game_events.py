"""Spring Loaded events (besides the SDK's reveal, winInfo, updateTumbleWin, freeSpinTrigger, updateFreeSpin, setWin,
setTotalWin, freeSpinEnd, finalWin). Positions are {"reel": column, "row": row from the top} on the board as it stands
at that moment (no padding rows)."""

EXPAND = "expand"
TUMBLE = "tumble"
CRANK = "crank"
JACK = "jack"
JACK_WIN = "jackWin"


def board_client(gamestate):
    return [[sym.name for sym in reel] for reel in gamestate.board]


def expand_event(gamestate, reels):
    """Wind-up keys sprang up over their whole reels (presents on those reels stay): the reels and the board after it."""
    gamestate.book.add_event({"index": len(gamestate.book.events), "type": EXPAND, "reels": reels, "board": board_client(gamestate)})


def tumble_event(gamestate, exploding):
    """The winners went poof (exploding), everything fell and new toys dropped in: the board after it."""
    gamestate.book.add_event({"index": len(gamestate.book.events), "type": TUMBLE, "exploding": exploding, "board": board_client(gamestate)})


def crank_event(gamestate, why, pop):
    """The crank turned one notch. why: "tumble", "key" (two per key reel in the win) or "spin" (a free spin). notch: the
    notches now (0..3; 0 after a pop); pop: the multiplier the Jack popped with (0: no pop); jack: his multiplier now."""
    gamestate.book.add_event({"index": len(gamestate.book.events), "type": CRANK, "why": why, "notch": gamestate.notch,
                              "pop": pop, "jack": gamestate.jack_mult})


def jack_event(gamestate, midnight=False):
    """The start of the free spins: the crank's notches, the Jack's multiplier (4 presents, Super: x10; 5+: x10), the notches
    the crank turns every spin (2 in Midnight Wound Up) and whether it is Midnight Wound Up, the hidden bonus (5+ presents)."""
    gamestate.book.add_event({"index": len(gamestate.book.events), "type": JACK, "notch": gamestate.notch, "jack": gamestate.jack_mult,
                              "perSpin": gamestate.per_spin, "midnight": midnight})


def jack_win_event(gamestate, before, mult, after):
    """The Jack's multiplier on the spin: the spin's win before, the multiplier, the win after (capped at the max win).
    Amounts in hundredths of the bet, like the SDK's own events."""
    gamestate.book.add_event({"index": len(gamestate.book.events), "type": JACK_WIN, "winBefore": int(round(before * 100)),
                              "mult": mult, "winAfter": int(round(after * 100))})
