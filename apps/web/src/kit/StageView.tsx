import { useEffect, useRef } from 'react';
import { Stage, type Scene } from './stage.ts';

/** Puts a scene on a canvas that fills its parent. Make a new scene object to change what is shown. */
export function StageView({ scene, label }: { scene: Scene | null; label: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<Stage | null>(null);
  const wanted = useRef(scene);
  wanted.current = scene;

  useEffect(() => {
    const s = new Stage(canvas.current!);
    let gone = false;
    void s.start().then(() => {
      if (gone) return s.stop();
      stage.current = s;
      s.show(wanted.current);
    });
    return () => {
      gone = true;
      stage.current?.stop();
      stage.current = null;
    };
  }, []);
  useEffect(() => stage.current?.show(scene), [scene]);

  return <canvas ref={canvas} aria-label={label} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block', touchAction: 'none' }} />;
}
