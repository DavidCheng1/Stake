// The numbers of Flower Dynasty that the player sees: reels, lines, paytable, modes, zodiac animals. They must match the maths (math-sdk).
const FD = {
  REELS: 5, ROWS: 4, CAP: 10000, FREE: { 3: 8, 4: 10, 5: 12 } /* free spins by number of lanterns; every lantern that lands during them adds one more */, // the zodiac wheel of the bonus: what every animal multiplies
  ZODIAC: [["Rat", 1], ["Ox", 2], ["Tiger", 5], ["Rabbit", 1], ["Dragon", 10], ["Snake", 3], ["Horse", 3], ["Goat", 1], ["Monkey", 3], ["Rooster", 2], ["Dog", 2], ["Pig", 2]],
  LIAN: 5, STAGE: [0, 1, 2, 3],
  LINES: [[0,0,0,0,0],[1,1,1,1,1],[2,2,2,2,2],[3,3,3,3,3],[0,1,0,1,0],[1,0,1,0,1],[1,2,1,2,1],[2,1,2,1,2],[2,3,2,3,2],[3,2,3,2,3]],
  PAY: { crown: [1, 2.5, 5], fan: [.5, 1.2, 3], crystal: [.4, .8, 2], moon: [.3, .6, 1.5],  // four special symbols, five letters; a line of wilds pays like the first
    A: [.2, .4, 1], K: [.15, .3, .75], Q: [.15, .3, .75], J: [.1, .2, .5], "10": [.1, .2, .5] },
  // cost = price as a multiple of the bet; rtp = payout rate in %, from the final maths (null: the rules say that it is not set yet); max = largest win if it differs from CAP
  MODES: { BASE: { cost: 1, rtp: null }, BOOST: { cost: 3, rtp: null }, MOON: { cost: 10, rtp: null }, BONUS: { cost: 100, rtp: null }, SUPER: { cost: 500, rtp: null }, DANCE: { cost: 200, rtp: null, max: 6250 } },
};
if (typeof module !== "undefined") module.exports = FD;
