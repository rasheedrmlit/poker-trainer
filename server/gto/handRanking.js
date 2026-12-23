// All 169 starting hands, strongest first. Same ordering as the hand strength
// chart in the client (client/src/utils/preflopStrength.js).
const ORDER = `
  AA KK QQ JJ AKs AQs AJs TT ATs AKo KQs AQo 99
  AJo KJs A9s ATo 88 A8s KTs A5s A7s 77 KQo A6s QJs
  A4s A9o 66 A3s JTs K9s QTs A8o A2s 55 KJo A7o A5o
  K8s 44 A6o K7s A4o Q9s K6s 33 QJo A3o J9s K5s T9s
  KTo A2o 22 K4s JTo Q8s QTo 98s K3s J8s K9o K2s T8s
  Q7s 87s Q6s J7s Q5s 97s Q9o 76s K8o T7s Q4s T9o J6s
  J9o 65s K7o Q3s 86s 54s J5s T6s 96s K6o Q2s 75s Q8o
  K5o 98o J4s J8o T5s 85s 64s K4o 95s J3s T8o Q7o 53s
  K3o T4s 87o J2s 74s 43s Q6o 76o K2o T3s 84s J7o 94s
  97o Q5o 63s 65o T2s T7o 73s 52s 54o Q4o 93s 86o J6o
  83s 42s Q3o 96o 75o J5o T6o 92s 32s Q2o 62s 82s J4o
  85o 72s 64o T5o 95o J3o 53o T4o 74o 43o J2o T3o 94o
  84o 63o T2o 73o 93o 83o 52o 42o 92o 82o 62o 32o 72o
`.trim().split(/\s+/);

// The same hands in the order they are worth playing with money behind. Raw
// strength overrates weak offsuit aces and kings, which make second-best pairs,
// and underrates suited and connected hands. Follows published full-table
// opening ranges: the top 11% is an early-position raise, the top 44% a button one.
const PLAY_ORDER = `
  AA KK QQ AKs JJ AKo AQs TT AJs KQs ATs 99 AQo
  KJs 88 QJs KTs JTs QTs 77 AJo A9s A5s KQo
  T9s 66 A4s A8s A7s A3s K9s 98s J9s 55
  ATo A6s A2s Q9s KJo T8s 87s 44 K8s QJo 76s
  33 K7s 65s J8s KTo 22 K6s 97s Q8s 54s
  QTo JTo K5s A9o T7s K4s 86s Q7s J7s
  K3s Q6s 75s A8o K2s K9o T9o Q5s 96s A5o 64s
  Q9o J9o A7o Q4s 53s J6s T6s A4o 98o Q3s 85s A6o A3o
  K8o Q2s J5s 74s A2o 43s 95s T8o 87o J4s 63s 52s T5s
  J3s 84s J8o K7o 97o 76o J2s 42s T4s 73s 32s 94s Q8o
  K6o T3s 65o 62s K5o T2s 93s 86o 54o T7o 83s 92s 72s
  K4o J7o Q7o 96o 75o 82s K3o Q6o K2o 64o 53o Q5o 85o
  Q4o J6o T6o Q3o 43o 74o 95o Q2o J5o J4o 63o 84o J3o
  52o T5o J2o 42o T4o 73o 94o T3o 32o T2o 93o 62o 83o 92o 72o 82o
`.trim().split(/\s+/);

function combosOf(notation) {
  if (notation.length === 2) return 6;
  return notation[2] === 's' ? 4 : 12;
}

// notation -> fraction of all 1326 combos that rank at least as high, taken at
// the middle of the hand's own block. AA is ~0.002, the last hand ~0.996.
function fractions(order) {
  const result = {};
  let seen = 0;
  for (const notation of order) {
    const combos = combosOf(notation);
    result[notation] = (seen + combos / 2) / 1326;
    seen += combos;
  }
  return result;
}

const TOP_FRACTION = fractions(ORDER);
const PLAY_FRACTION = fractions(PLAY_ORDER);

/** Place by raw strength, for when the money goes in before the flop. */
const topFraction = notation => TOP_FRACTION[notation] ?? 1;
/** Place by how well a hand plays when there are bets still to come. */
const playFraction = notation => PLAY_FRACTION[notation] ?? 1;

module.exports = { ORDER, PLAY_ORDER, topFraction, playFraction };
