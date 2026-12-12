"use client";

import Link from "next/link";

const links = [
  ["/dashboard", "Command Center"],
  ["/pyq-vault", "PYQ Vault"],
  ["/notes/overview", "Notes"],
  ["/exam-simulator", "Exam Simulator"],
  ["/feynman", "Feynman"],
  ["/sandbox", "Sandbox"],
];

export default function AppNav() {
  return (
    <nav className="glass sticky top-0 z-[60] w-full border-x-0 border-t-0 px-4 py-2">
      <div className="mx-auto flex max-w-[1440px] items-center gap-1 overflow-x-auto">
        <span className="mr-2 shrink-0 text-xs font-bold uppercase tracking-[0.18em] text-violet-400">ExamOS 5.0</span>
        {links.map(([href, label]) => (
          <Link key={href} href={href} className="shrink-0 rounded-lg px-2.5 py-2 text-xs text-zinc-300 hover:bg-white/5 hover:text-white">
            {label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
