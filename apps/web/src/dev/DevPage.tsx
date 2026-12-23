import { lazy, Suspense, type ComponentType } from 'react';

/** `#/dev/name` shows `src/dev/name.demo.tsx` (its default export). For working on one part alone. Not in the build. */
const demos = import.meta.env.DEV ? import.meta.glob<{ default: ComponentType }>('./*.demo.tsx') : {};
const name = location.hash.split(/[/?]/)[2] ?? '';
const load = demos[`./${name}.demo.tsx`];
const Demo = load ? lazy(load) : null;

export function DevPage() {
  if (Demo) return <Suspense><Demo /></Suspense>;
  return (
    <ul>
      {Object.keys(demos).map((path) => {
        const id = path.slice(2, -'.demo.tsx'.length);
        return <li key={id}><a href={`?${id}#/dev/${id}`} style={{ color: 'inherit' }}>{id}</a></li>;
      })}
    </ul>
  );
}
