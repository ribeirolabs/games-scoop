import { useLayoutEffect, useRef } from 'react';
import type { RoomId } from '../settings.ts';
import { PICTURE, pictureOf } from './draw.ts';
import { ROOMS } from './rooms.ts';

/** A corner of a place. Painted by the same code as the place itself, so there is nothing to download. */
export function RoomImg({ room, className = '' }: { room: RoomId; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    // One at a time, after the page is up: eight at once would hold up a phone.
    const id = setTimeout(() => canvas.current?.getContext('2d')!.drawImage(pictureOf(ROOMS[room]), 0, 0));
    return () => clearTimeout(id);
  }, [room]);
  return <canvas ref={canvas} className={`room-img ${className}`} width={PICTURE.w} height={PICTURE.h} aria-hidden="true" />;
}
