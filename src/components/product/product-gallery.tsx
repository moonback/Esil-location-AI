"use client";

import Image from "next/image";
import { useState } from "react";
import { ImageOff } from "lucide-react";
import { cn } from "@/lib/utils";

export function ProductGallery({ images, name }: { images: { id: string; url: string; alt: string | null }[]; name: string }) {
  const [index, setIndex] = useState(0);
  const current = images[index];

  return (
    <div className="space-y-3">
      <div className="bg-linen relative aspect-[4/3] overflow-hidden rounded-md">
        {current ? (
          <Image src={current.url} alt={current.alt || name} fill priority sizes="(min-width: 1024px) 55vw, 100vw" className="object-cover" />
        ) : (
          <ImageOff className="text-sand absolute inset-0 m-auto size-10" aria-label="Pas de photo" />
        )}
      </div>
      {images.length > 1 && (
        <ul className="grid grid-cols-5 gap-2" aria-label="Photos du produit">
          {images.map((img, i) => (
            <li key={img.id}>
              <button
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Photo ${i + 1} sur ${images.length}`}
                aria-current={i === index}
                className={cn("relative block aspect-square w-full overflow-hidden rounded-md border-2", i === index ? "border-brass" : "border-transparent")}
              >
                <Image src={img.url} alt="" fill sizes="120px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
