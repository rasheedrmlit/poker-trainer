import { useEffect, useState } from 'react';

// A phone held sideways: short, and wider than it is tall.
const QUERY = '(max-height: 499px) and (orientation: landscape)';

export function useIsMobile() {
  const [mobile, setMobile] = useState(() => window.matchMedia(QUERY).matches);
  useEffect(() => {
    const media = window.matchMedia(QUERY);
    const update = () => setMobile(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  return mobile;
}
