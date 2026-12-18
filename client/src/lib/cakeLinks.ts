import { fromLink, packCake, unpackCake, type SavedCake } from '@sweet/shared';
import { useLink } from '../net/room';
import { useGame } from '../store/game';

/** The cake sits after the #, which browsers never send to a web server. */
const MARK = '#cake=';

export const cakeLink = (cake: Omit<SavedCake, 'thumbnail'>): string => `${location.origin}${location.pathname}${MARK}${packCake(cake)}`;

const clearLink = () => history.replaceState(null, '', location.pathname + location.search);

/** Puts the cake from the address bar on the table. False when there isn't one. */
export function openCakeLink(): boolean {
  if (!location.hash.startsWith(MARK)) return false;
  const cake = unpackCake(location.hash.slice(MARK.length));
  if (cake) useGame.setState({ screen: 'gallery', viewing: cake });
  else {
    clearLink();
    useLink.setState({ notice: "Part of that cake's link is missing. Ask your friend to send it again." });
  }
  return true;
}

// Once the visitor moves on, a reload shouldn't bring the cake back.
useGame.subscribe(({ viewing }) => {
  if (!(viewing && fromLink(viewing)) && location.hash.startsWith(MARK)) clearLink();
});
// A link pasted into a tab that's already open only changes the hash.
window.addEventListener('hashchange', openCakeLink);
