import { useSound } from '../lib/sound';
import { RoundButton } from './RoundButton';

export function MuteButton() {
  const { muted, toggle } = useSound();
  return <RoundButton big label={muted ? 'Turn sound on' : 'Turn sound off'} icon={muted ? 'muted' : 'sound'} onClick={toggle} />;
}
