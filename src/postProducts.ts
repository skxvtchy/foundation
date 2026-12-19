import { useEffect, useState } from 'react';
import { beautyProduct, isBeautyId } from './beautyProducts';
import { Category, CustomProduct, findProduct } from './data/products';

export type PostProduct = { id: string; name: string; brand: string; category: Category; image?: string | null };

/**
 * The products tagged on a post, in order: our catalog and your own straight away, full-catalog
 * products (with their photos) once they've loaded. Ones we can't find are left out.
 */
export function usePostProducts(ids: string[], custom: CustomProduct[]): PostProduct[] {
  const [remote, setRemote] = useState<Record<string, PostProduct | null>>({});
  const key = ids.join(',');
  useEffect(() => {
    let live = true;
    for (const id of key ? key.split(',') : []) {
      if (!isBeautyId(id)) continue;
      beautyProduct(id).then((p) => {
        if (!live) return;
        setRemote((r) => ({
          ...r,
          [id]: p ? { id, name: p.name, brand: p.brand, category: p.category, image: p.imageUrl } : null,
        }));
      });
    }
    return () => {
      live = false;
    };
  }, [key]);
  return ids
    .map((id): PostProduct | undefined => {
      if (remote[id]) return remote[id]!;
      const p = findProduct(id, custom);
      return p ? { id, ...p } : undefined;
    })
    .filter((p): p is PostProduct => !!p);
}
