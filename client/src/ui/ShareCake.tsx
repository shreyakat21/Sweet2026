import { useEffect, useState } from 'react';
import { credit, type SavedCake } from '@sweet/shared';
import { cakeLink } from '../lib/cakeLinks';
import { canSend, copyText, send } from '../lib/share';
import { MacaronButton } from './MacaronButton';

interface Props {
  cake: () => Omit<SavedCake, 'thumbnail'>;
  size: 'md' | 'sm';
  /** What to tell the player under the buttons, or null for nothing. */
  onNews: (news: string | null) => void;
}

/** Shares a link that opens this cake in 3D. The whole cake is inside the link. */
export function ShareCake({ cake, size, onNews }: Props) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2500);
    return () => clearTimeout(timer);
  }, [copied]);
  const share = async () => {
    const finished = cake();
    const url = cakeLink(finished);
    onNews(null);
    if (canSend) return send({ title: 'Sweet 2026', text: `Come see the cake baked by ${credit(finished.bakers)}!`, url });
    const worked = await copyText(url);
    setCopied(worked);
    onNews(worked ? 'Anyone with the link can see this cake and read its flags.' : "Your browser won't let us copy the link. You can still get a picture.");
  };
  return <MacaronButton size={size} tone="lavender" onClick={() => void share()}>{copied ? 'Copied ♥' : canSend ? 'Share cake' : 'Copy link'}</MacaronButton>;
}
