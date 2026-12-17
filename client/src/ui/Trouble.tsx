import { Component, type ReactNode } from 'react';
import { MacaronButton } from './MacaronButton';

/** Shown in place of the bakery when the 3D can't keep going. Cakes in progress survive the reload. */
export function OvenOut() {
  return (
    <div role="alert" className="absolute inset-0 z-50 grid place-content-center justify-items-center gap-5 bg-blush p-8 text-center">
      <p className="max-w-sm font-display text-2xl font-semibold">The oven went out for a moment.</p>
      <MacaronButton size="md" onClick={() => location.reload()}>Relight it</MacaronButton>
    </div>
  );
}

const canDraw = (() => {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return gl !== null;
  } catch { return false; }
})();

/** Catches anything that breaks, so nobody is left looking at a blank page. */
export class Trouble extends Component<{ children: ReactNode }, { broken: boolean }> {
  override state = { broken: false };
  static getDerivedStateFromError() { return { broken: true }; }
  override componentDidCatch(error: unknown) { console.error('The bakery stopped:', error); }
  override render() {
    if (!canDraw) {
      return (
        <p role="alert" className="absolute inset-0 grid place-content-center p-8 text-center font-display text-xl font-semibold">
          This browser can't draw the 3D bakery. Try a recent Chrome, Edge, Firefox, or Safari, with graphics acceleration turned on.
        </p>
      );
    }
    return this.state.broken ? <OvenOut /> : this.props.children;
  }
}
