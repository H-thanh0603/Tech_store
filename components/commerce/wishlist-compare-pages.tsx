'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useSyncExternalStore } from 'react'

import { formatPrice } from '@/lib/format'
import {
  getServerListSnapshot,
  getWishlistSnapshot,
  subscribeLists,
  toggleWishlist,
} from '@/lib/customer/local-lists'

export function WishlistClient() {
  const items = useSyncExternalStore(subscribeLists, getWishlistSnapshot, getServerListSnapshot)

  return (
    <section>
      <p className="eyebrow">Đã lưu</p>
      <h1 className="mt-1 text-(length:--text-3xl) font-semibold tracking-tight">Wishlist</h1>
      <p className="mt-1 text-(length:--text-sm) text-fg-muted">
        Lưu trên trình duyệt của bạn — không đồng bộ tài khoản.
      </p>

      {items.length === 0 ? (
        <div className="mt-10 rounded-(--radius-xl) border border-dashed border-border-strong px-6 py-12 text-center">
          <p className="font-semibold">Chưa có sản phẩm</p>
          <p className="mt-1 text-(length:--text-sm) text-fg-muted">
            Bấm ♥ trên card sản phẩm để lưu.
          </p>
          <Link
            href="/products"
            className="mt-4 inline-flex min-h-11 items-center text-(length:--text-sm) font-semibold text-brand"
          >
            Xem catalog →
          </Link>
        </div>
      ) : (
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex flex-col overflow-hidden rounded-(--radius-lg) border border-border bg-bg-elevated shadow-(--shadow-sm)"
            >
              <Link href={`/products/${item.slug}`} className="relative aspect-[4/3] bg-surface-muted">
                {item.imageUrl ? (
                  <Image src={item.imageUrl} alt="" fill sizes="25vw" className="object-cover" />
                ) : null}
              </Link>
              <div className="flex flex-1 flex-col gap-2 p-4">
                <Link
                  href={`/products/${item.slug}`}
                  className="line-clamp-2 font-semibold text-fg hover:text-brand"
                >
                  {item.name}
                </Link>
                <p className="tabular-nums font-semibold">{formatPrice(item.minPrice)}</p>
                <button
                  type="button"
                  className="mt-auto min-h-11 rounded-(--radius-md) border border-border text-(length:--text-sm) font-medium text-fg-muted hover:bg-surface-muted"
                  onClick={() => toggleWishlist(item)}
                >
                  Bỏ khỏi wishlist
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
