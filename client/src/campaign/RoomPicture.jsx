import { art } from '../utils/art';

/** A look down at the room's table; the felt is the one you will play on. */
export default function RoomPicture({ room, className, children }) {
  return (
    <div className={`relative overflow-hidden ${className}`} style={{ backgroundImage: `url(${art('floor')})`, backgroundSize: 'cover' }}>
      <img src={art(`table-wide-${room.felt}`)} alt="" draggable="false" className="absolute left-1/2 top-1/2 max-w-none -translate-x-1/2 -translate-y-1/2" style={{ width: '104%' }} />
      {children}
    </div>
  );
}
