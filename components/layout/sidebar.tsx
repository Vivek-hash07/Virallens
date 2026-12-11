"use client";

import { FileText, Plus } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { useSWRConfig } from "swr";
import { chatKey, deleteChat, updateChat, type Chat } from "@/lib/api/chats";
import type { User } from "@/lib/api/auth";
import { useChats } from "@/lib/hooks/use-chats";
import { useStartChat } from "@/lib/hooks/use-start-chat";
import { Button } from "../ui/button";
import { Dialog } from "../ui/dialog";
import { Skeleton } from "../ui/skeleton";
import { Brand } from "./brand";
import { SidebarChatItem } from "./sidebar-chat-item";
import { UserMenu } from "./user-menu";

export function Sidebar({
  user,
  onNavigate,
}: {
  user: User;
  /** Called after a navigation (closes the mobile drawer). */
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { chats, isLoading, refresh } = useChats();
  const { startChat, starting } = useStartChat();
  const [pendingDelete, setPendingDelete] = useState<Chat | null>(null);
  const [deleting, setDeleting] = useState(false);
  const { mutate } = useSWRConfig();

  async function rename(chat: Chat, title: string) {
    await refresh(
      (list) => list?.map((c) => (c.id === chat.id ? { ...c, title } : c)),
      { revalidate: false },
    );
    try {
      await updateChat(chat.id, { title });
    } finally {
      void refresh();
      void mutate(chatKey(chat.id));
    }
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteChat(pendingDelete.id);
      await refresh();
      if (pathname === `/chats/${pendingDelete.id}`) router.push("/");
    } finally {
      setDeleting(false);
      setPendingDelete(null);
    }
  }

  return (
    <div className="flex h-full flex-col gap-5 p-4" onClick={(e) => {
      if ((e.target as HTMLElement).closest("a")) onNavigate?.();
    }}>
      <div className="px-1 pt-1">
        <Brand />
      </div>

      <Button
        variant="accent"
        className="w-full"
        loading={starting}
        onClick={() => void startChat()}
      >
        {!starting && <Plus className="size-4" />}
        New chat
      </Button>

      <nav>
        <Link
          href="/"
          className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors ${
            pathname === "/"
              ? "bg-zinc-900 dark:bg-zinc-100 dark:text-zinc-900 font-medium text-white"
              : "text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          }`}
        >
          <FileText className="size-4" />
          Documents
        </Link>
      </nav>

      <div className="flex min-h-0 flex-1 flex-col">
        <div className="mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
          Chats
        </div>
        <div className="-mx-1 flex-1 space-y-0.5 overflow-y-auto px-1">
          {isLoading ? (
            Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="mx-2.5 my-2 h-8" />
            ))
          ) : chats.length === 0 ? (
            <p className="px-2.5 py-2 text-xs leading-relaxed text-zinc-400 dark:text-zinc-500">
              No chats yet. Start one to ask questions about your documents.
            </p>
          ) : (
            chats.map((chat) => (
              <SidebarChatItem
                key={chat.id}
                chat={chat}
                active={pathname === `/chats/${chat.id}`}
                onRename={rename}
                onDelete={setPendingDelete}
              />
            ))
          )}
        </div>
      </div>

      <UserMenu user={user} />

      <Dialog
        open={pendingDelete !== null}
        onClose={() => setPendingDelete(null)}
        title="Delete this chat?"
        description={
          <>
            <span className="font-medium text-zinc-900 dark:text-zinc-100">
              {pendingDelete?.title}
            </span>{" "}
            and all its messages will be permanently deleted.
          </>
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setPendingDelete(null)}>
              Cancel
            </Button>
            <Button variant="danger" loading={deleting} onClick={confirmDelete}>
              Delete chat
            </Button>
          </>
        }
      />
    </div>
  );
}
