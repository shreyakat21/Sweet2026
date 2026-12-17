import { onMoment } from './moments';
import { sound } from './sound';

/** Gives every button press and everything that happens to the cake its sound. */
export function startSoundtrack(): void {
  onMoment((m) => {
    if (m.kind === 'topping') (m.type === 'sprinkles' ? sound.sprinkle : sound.plop)();
    else if (m.kind === 'poof') sound.gone();
    else if (m.kind === 'nudge') sound.plop();
    else if (m.kind === 'flag') sound.sparkle();
    else if (m.kind === 'step') sound.whoosh();
    else if (m.kind === 'card') sound.whoosh();
    else sound[m.kind]();
  });
  // Runs after the button's own work, so turning the sound on is heard and turning it off isn't.
  document.addEventListener('click', (e) => {
    const button = e.target instanceof Element ? e.target.closest('button') : null;
    if (button) (button.dataset.squish === undefined ? sound.tap : sound.squish)();
  });
}
