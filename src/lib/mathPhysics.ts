import { getCollection } from 'astro:content';
import volumes from '../data/math-physics-volumes.json';

export { volumes };

export async function mathPhysicsVolumes() {
  const preview = import.meta.env.DEV || import.meta.env.PUBLIC_MATH_PHYSICS_PREVIEW === '1';
  const entries = await getCollection('math-physics', entry =>
    entry.data.volume !== '00-guide' && (preview || (!entry.data.draft && entry.data.reviewStatus === 'reviewed')),
  );
  return volumes.flatMap(volume => {
    const entry = entries.find(entry => entry.data.volume === volume.id);
    return entry ? [{ ...volume, entry }] : [];
  });
}
