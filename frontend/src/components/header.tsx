"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, Menu } from "lucide-react";
import { Logo } from "./logo";
import { ThemeToggle } from "./theme-toggle";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/store/auth";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/history", label: "History" },
  { href: "/settings", label: "Settings" },
];

export function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const logout = useAuth((s) => s.logout);

  function handleLogout() {
    logout();
    router.replace("/login");
  }

  return (
    <header className="sticky top-0 z-40 flex items-center justify-between border-b-2 border-border bg-background px-4 py-3 sm:px-6">
      <Link href="/dashboard">
        <Logo />
      </Link>

      {/* Desktop nav */}
      <nav className="hidden items-center gap-1 sm:flex">
        {NAV.map((item) => {
          const active = pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "press border-2 px-3 py-1.5 text-sm font-semibold uppercase tracking-wide",
                active
                  ? "border-border bg-primary text-primary-foreground shadow-brutal-sm"
                  : "border-transparent hover:border-border"
              )}
            >
              {item.label}
            </Link>
          );
        })}
        <ThemeToggle />
        <Button variant="ghost" size="icon" aria-label="Log out" onClick={handleLogout}>
          <LogOut className="h-5 w-5" />
        </Button>
      </nav>

      {/* Mobile nav */}
      <div className="flex items-center gap-1 sm:hidden">
        <ThemeToggle />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="default" size="icon" aria-label="Menu">
              <Menu className="h-5 w-5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {NAV.map((item) => (
              <DropdownMenuItem key={item.href} asChild>
                <Link href={item.href}>{item.label}</Link>
              </DropdownMenuItem>
            ))}
            <DropdownMenuItem onClick={handleLogout}>
              <LogOut className="h-4 w-4" /> Log out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
