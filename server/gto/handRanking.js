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

function combosOf(notation) {
  if (notation.length === 2) return 6;
  return notation[2] === 's' ? 4 : 12;
}

// notation -> fraction of all 1326 combos that are at least as strong,
// taken at the middle of the hand's own block. AA is ~0.002, 32o is ~0.996.
const TOP_FRACTION = {};
let seen = 0;
for (const notation of ORDER) {
  const combos = combosOf(notation);
  TOP_FRACTION[notation] = (seen + combos / 2) / 1326;
  seen += combos;
}

function topFraction(notation) {
  return TOP_FRACTION[notation] ?? 1;
}

module.exports = { ORDER, topFraction };
