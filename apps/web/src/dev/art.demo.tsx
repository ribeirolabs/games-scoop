import { FACES } from '@scoop/protocol';
import { useState, type ReactNode } from 'react';
import * as icons from '../art/icons.tsx';
import { faceUrl, spriteUrl } from '../kit/index.ts';

const APP_ICONS = ['favicon.svg', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png'];
const LIGHT = new Set(['Copy', 'Share', 'Spade', 'Heart', 'Club', 'Diamond', 'SpadeSmall', 'HeartSmall', 'ClubSmall', 'DiamondSmall']);

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section style={{ padding: '0 16px 32px' }}>
      <h2 style={{ fontSize: 28, margin: '0 0 12px' }}>{title}</h2>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20, alignItems: 'flex-end' }}>{children}</div>
    </section>
  );
}

export default function ArtDemo() {
  const [big, setBig] = useState(false);
  return (
    <main style={{ paddingTop: 16 }}>
      <Part title="Faces">
        {FACES.map((face) => (
          <figure key={face} style={{ margin: 0 }}>
            <img src={faceUrl(face)} alt="" width={96} height={112} />
            <img src={spriteUrl(`player-${face}-shocked`)} alt="" width={96} height={112} style={{ marginLeft: 4 }} />
            <figcaption>{face}</figcaption>
          </figure>
        ))}
      </Part>
      <Part title="Cards, four colours and two">
        {['cards', 'cards-two'].map((name) => <img key={name} src={spriteUrl(name)} alt={name} width={1092} height={496} style={{ background: 'var(--felt)' }} />)}
      </Part>
      <Part title="Icons">
        <button onClick={() => setBig(!big)} style={{ padding: 12, background: 'var(--panel-edge)' }}>{big ? 'Real size' : 'Make them big'}</button>
        {Object.entries(icons).map(([name, Icon]) => (
          <div key={name} style={{ display: 'grid', gap: 8, justifyItems: 'center', fontSize: 16 }}>
            <div style={{ padding: 8, background: LIGHT.has(name) ? 'var(--cream)' : undefined }}>{big ? <Icon pixel={8} /> : <Icon />}</div>
            {name}
          </div>
        ))}
      </Part>
      <Part title="App icons">
        {[16, 32, 48, 180].flatMap((size) => APP_ICONS.map((file) => (
          <img key={file + size} src={`${import.meta.env.BASE_URL}icons/${file}`} alt={`${file} at ${size}`} width={size} height={size} style={{ imageRendering: 'auto', borderRadius: file.includes('maskable') ? '50%' : 0 }} />
        )))}
      </Part>
    </main>
  );
}
