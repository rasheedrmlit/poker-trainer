// Which side of the table the coach column sits on.
const KEY = 'poker_coach_side';

export const getCoachSide = () => (localStorage.getItem(KEY) === 'left' ? 'left' : 'right');

export function setCoachSide(side) {
  localStorage.setItem(KEY, side);
  return side;
}
