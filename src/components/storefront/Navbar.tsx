"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Menu, Search, ShoppingBag, User, X } from "lucide-react";
import { useAuth, useCart, useStoreSettings } from "@/components/providers/AppProviders";
import { STORE_NAME } from "@/lib/constants";

export function Navbar() {
  const { itemCount, openDrawer } = useCart();
  const { user } = useAuth();
  const { general } = useStoreSettings();
  const router = useRouter();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchTerm.trim();
    setSearchOpen(false);
    setMobileMenuOpen(false);
    router.push(q ? `/shop?q=${encodeURIComponent(q)}` : "/shop");
  };

  return (
    <header className="no-print sticky top-0 z-40 border-b border-zinc-200/80 bg-white/95 backdrop-blur-md">
      {general.announcementActive && general.announcementText && (
        <div className="bg-zinc-900 px-4 py-2 text-center text-xs font-medium tracking-wide text-zinc-100">
          {general.announcementText}
        </div>
      )}

      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="rounded-lg p-2 text-zinc-700 hover:bg-zinc-100 lg:hidden"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>

          <Link
            href="/"
            className="font-serif-display text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl"
          >
            {general.storeName || STORE_NAME}
          </Link>
        </div>

        {/* Desktop Nav */}
        <nav aria-label="Main navigation" className="hidden lg:flex items-center gap-7 text-sm font-medium text-zinc-700">
          <Link href="/shop" className="hover:text-zinc-950 transition-colors">
            Shop All
          </Link>
          <Link href="/shop?filter=new" className="hover:text-zinc-950 transition-colors">
            New Arrivals
          </Link>
          <Link href="/shop?filter=bestseller" className="hover:text-zinc-950 transition-colors">
            Best Sellers
          </Link>
          <Link href="/shop?filter=featured" className="hover:text-zinc-950 transition-colors">
            Featured
          </Link>
          <Link href="/track-order" className="hover:text-zinc-950 transition-colors">
            Track Order
          </Link>
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            className="rounded-lg p-2 text-zinc-700 hover:bg-zinc-100"
            aria-label="Search products"
          >
            <Search className="h-5 w-5" />
          </button>

          <Link
            href={user ? "/account" : "/auth/login"}
            className="rounded-lg p-2 text-zinc-700 hover:bg-zinc-100 flex items-center gap-1.5"
            aria-label={user ? "Customer Account" : "Sign In"}
          >
            <User className="h-5 w-5" />
            <span className="hidden md:inline text-xs font-medium">
              {user ? "Account" : "Sign In"}
            </span>
          </Link>

          <button
            type="button"
            onClick={openDrawer}
            className="relative flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-2 text-xs font-medium text-white hover:bg-zinc-800 transition-colors"
            aria-label="Open shopping bag"
          >
            <ShoppingBag className="h-4 w-4" />
            <span className="hidden sm:inline">Bag</span>
            <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-white px-1 text-[10px] font-bold text-zinc-900">
              {itemCount}
            </span>
          </button>
        </div>
      </div>

      {/* Expandable Search Bar */}
      {searchOpen && (
        <div className="border-t border-zinc-200 bg-white px-4 py-3">
          <form onSubmit={handleSearchSubmit} className="mx-auto flex max-w-2xl gap-2">
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search kurtas, linen shirts, leather totes, fragrances..."
              autoFocus
              className="flex-1 rounded-lg border border-zinc-300 px-3.5 py-2 text-sm outline-none focus:border-zinc-900"
            />
            <button
              type="submit"
              className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800"
            >
              Search
            </button>
          </form>
        </div>
      )}

      {/* Mobile Nav Drawer */}
      {mobileMenuOpen && (
        <div className="border-t border-zinc-200 bg-white px-4 py-4 lg:hidden">
          <nav className="flex flex-col space-y-3 text-sm font-medium text-zinc-800">
            <Link href="/shop" onClick={() => setMobileMenuOpen(false)}>
              Shop All
            </Link>
            <Link href="/shop?filter=new" onClick={() => setMobileMenuOpen(false)}>
              New Arrivals
            </Link>
            <Link href="/shop?filter=bestseller" onClick={() => setMobileMenuOpen(false)}>
              Best Sellers
            </Link>
            <Link href="/track-order" onClick={() => setMobileMenuOpen(false)}>
              Track Order
            </Link>
            <Link href={user ? "/account" : "/auth/login"} onClick={() => setMobileMenuOpen(false)}>
              {user ? "My Account" : "Sign In / Register"}
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}
