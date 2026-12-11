"use client";

import { MessageSquare, Trash2 } from "lucide-react";
import Link from "next/link";
import type { Chat } from "@/lib/api/chats";
import { formatRelativeTime } from "@/lib/format";

export function SidebarChatItem({
  chat,
  active,
  onDelete,
}: {
  chat: Chat;
  active: boolean;
  onDelete: (chat: Chat) => void;
}) {
  return (
    <div
      className={`group relative flex items-center rounded-lg transition-colors ${
        active ? "bg-indigo-50" : "hover:bg-zinc-100"
      }`}
    >
      <Link
        href={`/chats/${chat.id}`}
        className="flex min-w-0 flex-1 items-center gap-2.5 px-2.5 py-2"
        aria-current={active ? "page" : undefined}
      >
        <MessageSquare
          className={`size-4 shrink-0 ${active ? "text-indigo-600" : "text-zinc-400"}`}
        />
        <div className="min-w-0 flex-1">
          <div
            className={`truncate text-sm ${
              active ? "font-medium text-indigo-900" : "text-zinc-700"
            }`}
          >
            {chat.title}
          </div>
          <div className="text-[11px] text-zinc-400">
            {formatRelativeTime(chat.updatedAt)}
          </div>
        </div>
      </Link>
      <button
        type="button"
        onClick={() => onDelete(chat)}
        className="mr-1.5 rounded-md p-1.5 text-zinc-400 opacity-0 transition hover:bg-white hover:text-red-600 focus:opacity-100 group-hover:opacity-100"
        aria-label={`Delete chat "${chat.title}"`}
      >
        <Trash2 className="size-3.5" />
      </button>
    </div>
  );
}
