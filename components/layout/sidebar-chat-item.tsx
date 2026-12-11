"use client";

import { MessageSquare, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { Chat } from "@/lib/api/chats";
import { formatRelativeTime } from "@/lib/format";

export function SidebarChatItem({
  chat,
  active,
  onRename,
  onDelete,
}: {
  chat: Chat;
  active: boolean;
  onRename: (chat: Chat, title: string) => Promise<void>;
  onDelete: (chat: Chat) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(chat.title);

  async function commit() {
    const title = value.trim();
    setEditing(false);
    if (title && title !== chat.title) await onRename(chat, title);
    else setValue(chat.title);
  }

  if (editing) {
    return (
      <div className="flex items-center gap-2.5 rounded-lg bg-white dark:bg-zinc-900 px-2.5 py-1.5 ring-2 ring-indigo-200 dark:ring-indigo-500/30">
        <MessageSquare className="size-4 shrink-0 text-indigo-500" />
        <input
          autoFocus
          value={value}
          maxLength={120}
          onChange={(e) => setValue(e.target.value)}
          onBlur={() => void commit()}
          onKeyDown={(e) => {
            if (e.key === "Enter") void commit();
            if (e.key === "Escape") {
              setValue(chat.title);
              setEditing(false);
            }
          }}
          className="min-w-0 flex-1 bg-transparent py-1 text-sm text-zinc-900 dark:text-zinc-100 outline-none"
          aria-label="Chat title"
        />
      </div>
    );
  }

  return (
    <div
      className={`group relative flex items-center rounded-lg transition-colors ${
        active ? "bg-indigo-50 dark:bg-indigo-500/10" : "hover:bg-zinc-100 dark:hover:bg-zinc-800"
      }`}
    >
      <Link
        href={`/chats/${chat.id}`}
        className="flex min-w-0 flex-1 items-center gap-2.5 px-2.5 py-2"
        aria-current={active ? "page" : undefined}
        onDoubleClick={(e) => {
          e.preventDefault();
          setValue(chat.title);
          setEditing(true);
        }}
      >
        <MessageSquare
          className={`size-4 shrink-0 ${active ? "text-indigo-600 dark:text-indigo-400" : "text-zinc-400 dark:text-zinc-500"}`}
        />
        <div className="min-w-0 flex-1">
          <div
            className={`truncate text-sm ${
              active ? "font-medium text-indigo-900 dark:text-indigo-300" : "text-zinc-700 dark:text-zinc-300"
            }`}
          >
            {chat.title}
          </div>
          <div className="text-[11px] text-zinc-400 dark:text-zinc-500">
            {formatRelativeTime(chat.updatedAt)}
          </div>
        </div>
      </Link>
      <div className="mr-1 flex opacity-0 transition group-hover:opacity-100 focus-within:opacity-100">
        <button
          type="button"
          onClick={() => {
            setValue(chat.title);
            setEditing(true);
          }}
          className="rounded-md p-1.5 text-zinc-400 dark:text-zinc-500 hover:bg-white dark:hover:bg-zinc-700 hover:text-zinc-700 dark:hover:text-zinc-200"
          aria-label={`Rename chat "${chat.title}"`}
        >
          <Pencil className="size-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onDelete(chat)}
          className="rounded-md p-1.5 text-zinc-400 dark:text-zinc-500 hover:bg-white dark:hover:bg-zinc-700 hover:text-red-600 dark:hover:text-red-400"
          aria-label={`Delete chat "${chat.title}"`}
        >
          <Trash2 className="size-3.5" />
        </button>
      </div>
    </div>
  );
}
