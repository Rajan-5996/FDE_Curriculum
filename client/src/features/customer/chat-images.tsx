"use client";

import { ProductThumb } from "@/components/ui/product-thumb";
import type { ChatImage } from "@/lib/types";

/**
 * The product pictures that go with an assistant reply. They come from the tools' results (the order or refund the
 * answer is about), not from the model's text, so a picture always belongs to the product named beside it.
 * A picture that fails to load shows the box icon; a click opens the full-size picture.
 */
export function ChatImages({ images }: { images: ChatImage[] }) {
  if (!images.length) return null;
  return (
    <ul
      aria-label="Products in this answer"
      className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3"
    >
      {images.map((img) => (
        <li key={`${img.order_id ?? ""}-${img.item}`}>
          <a
            href={img.image_url}
            target="_blank"
            rel="noreferrer noopener"
            className="group block overflow-hidden rounded-lg border border-line bg-surface transition-colors hover:border-accent"
          >
            <ProductThumb
              src={img.image_url}
              name={img.item}
              size="lg"
              className="h-32 rounded-none border-0"
            />
            <span className="block border-t border-line px-2.5 py-2">
              <span className="block truncate text-[0.8125rem] font-medium">
                {img.item}
              </span>
              {img.order_id && (
                <span className="block font-mono text-xs text-faint">
                  #{img.order_id}
                </span>
              )}
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}
