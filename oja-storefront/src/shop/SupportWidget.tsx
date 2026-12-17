import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Badge,
  Button,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
  toast,
} from "@oja/ui";
import { ExternalLink, LifeBuoy, MessageCircle, Send } from "lucide-react";
import apiClient from "@/api/client";
import { useShop } from "@/hooks/useShop";

interface PublicChannel {
  channel_type: string;
  label: string;
  handle_or_url: string;
  contact_url: string;
}

interface SupportMessage {
  id: string;
  ticket_id: string;
  sender_type: string;
  sender_name?: string | null;
  body: string;
  created_at: string;
}

interface SupportTicket {
  id: string;
  ticket_number: string;
  customer_email: string;
  customer_name?: string | null;
  order_number?: string | null;
  category: string;
  subject: string;
  status: string;
  message_count: number;
  last_message?: string | null;
  created_at: string;
  updated_at: string;
}

interface SupportTicketDetail extends SupportTicket {
  messages: SupportMessage[];
}

interface GuestTicketRef {
  id: string;
  email: string;
}

function getGuestTicketStorageKey(storefrontId: string) {
  return `oja_support_tickets_${storefrontId}`;
}

function readGuestTickets(storefrontId: string): GuestTicketRef[] {
  try {
    const raw = localStorage.getItem(getGuestTicketStorageKey(storefrontId));
    return raw ? (JSON.parse(raw) as GuestTicketRef[]) : [];
  } catch {
    return [];
  }
}

function saveGuestTicket(storefrontId: string, ref: GuestTicketRef) {
  try {
    const existing = readGuestTickets(storefrontId).filter(
      (t) => t.id !== ref.id,
    );
    localStorage.setItem(
      getGuestTicketStorageKey(storefrontId),
      JSON.stringify([ref, ...existing].slice(0, 15)),
    );
  } catch {
    // ignore storage errors
  }
}

export function SupportWidget() {
  const { storefrontId, customer } = useShop();
  const queryClient = useQueryClient();

  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState("new");
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [orderNumber, setOrderNumber] = useState("");
  const [category, setCategory] = useState<"general" | "order" | "product" | "payment">("general");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [replyBody, setReplyBody] = useState("");

  const customerFullName = [
    customer?.customer?.first_name,
    customer?.customer?.last_name,
  ]
    .filter(Boolean)
    .join(" ");
  const effectiveName = name || customerFullName;
  const effectiveEmail = email || customer?.customer?.email || "";

  const guestRefs = storefrontId ? readGuestTickets(storefrontId) : [];
  const lookupEmail = effectiveEmail || guestRefs[0]?.email || "";

  const channelsQuery = useQuery({
    queryKey: ["public-storefront-channels", storefrontId],
    queryFn: async () => {
      const { data } = await apiClient.get<PublicChannel[]>(
        `/channels/public/${storefrontId}`,
      );
      return data;
    },
    enabled: open && Boolean(storefrontId),
    staleTime: 60_000,
  });

  const ticketsQuery = useQuery({
    queryKey: ["storefront-support-tickets", storefrontId, lookupEmail],
    queryFn: async () => {
      const { data } = await apiClient.get<SupportTicket[]>(
        `/support/storefront/${storefrontId}/tickets`,
        { params: lookupEmail ? { email: lookupEmail } : undefined },
      );
      return data;
    },
    enabled: open && Boolean(storefrontId) && Boolean(customer || lookupEmail),
  });

  const detailQuery = useQuery({
    queryKey: ["storefront-support-ticket", storefrontId, selectedTicketId, lookupEmail],
    queryFn: async () => {
      const { data } = await apiClient.get<SupportTicketDetail>(
        `/support/storefront/${storefrontId}/tickets/${selectedTicketId}`,
        { params: lookupEmail ? { email: lookupEmail } : undefined },
      );
      return data;
    },
    enabled: open && Boolean(storefrontId) && Boolean(selectedTicketId),
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const { data } = await apiClient.post<SupportTicketDetail>(
        `/support/storefront/${storefrontId}/tickets`,
        {
          customer_email: effectiveEmail.trim(),
          customer_name: effectiveName.trim() || undefined,
          order_number: orderNumber.trim() || undefined,
          category,
          subject: subject.trim(),
          message: message.trim(),
        },
      );
      return data;
    },
    onSuccess: (created) => {
      if (storefrontId) {
        saveGuestTicket(storefrontId, {
          id: created.id,
          email: created.customer_email,
        });
      }
      toast.success(`Ticket ${created.ticket_number} sent`);
      setSubject("");
      setMessage("");
      setOrderNumber("");
      setSelectedTicketId(created.id);
      setTab("tickets");
      queryClient.invalidateQueries({ queryKey: ["storefront-support-tickets"] });
    },
    onError: (err) =>
      toast.error("Could not send support message", {
        description: err instanceof Error ? err.message : "Please check your inputs.",
      }),
  });

  const replyMutation = useMutation({
    mutationFn: async () => {
      const { data } = await apiClient.post<SupportMessage>(
        `/support/storefront/${storefrontId}/tickets/${selectedTicketId}/messages`,
        {
          body: replyBody.trim(),
          customer_email: lookupEmail || undefined,
        },
      );
      return data;
    },
    onSuccess: () => {
      setReplyBody("");
      queryClient.invalidateQueries({
        queryKey: ["storefront-support-ticket", storefrontId, selectedTicketId],
      });
      queryClient.invalidateQueries({ queryKey: ["storefront-support-tickets"] });
    },
    onError: () => toast.error("Could not send reply"),
  });

  if (!storefrontId) return null;

  const publicChannels = channelsQuery.data ?? [];
  const tickets = ticketsQuery.data ?? [];
  const detail = detailQuery.data;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-5 left-5 z-[1000] inline-flex h-11 items-center gap-2 rounded-full border border-zinc-200 bg-white px-4 text-sm font-medium text-zinc-900 shadow-lg transition-colors hover:bg-zinc-50"
        aria-label="Open store support"
      >
        <LifeBuoy className="h-4 w-4 text-blue-600" />
        <span>Help</span>
      </button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="w-full max-w-md flex flex-col">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <LifeBuoy className="h-5 w-5 text-blue-600" /> Store Support
            </SheetTitle>
          </SheetHeader>

          {publicChannels.length > 0 && (
            <div className="border-b px-4 py-3 space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                Direct Channels
              </div>
              <div className="flex flex-wrap gap-1.5">
                {publicChannels.map((ch) => (
                  <a
                    key={ch.channel_type}
                    href={ch.contact_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 text-xs font-medium text-zinc-800 hover:bg-zinc-100"
                  >
                    <MessageCircle className="h-3 w-3 text-blue-600" />
                    <span>{ch.label}</span>
                    <ExternalLink className="h-2.5 w-2.5 text-zinc-400" />
                  </a>
                ))}
              </div>
            </div>
          )}

          <div className="flex-1 overflow-y-auto p-4">
            <Tabs value={tab} onValueChange={setTab} className="space-y-4">
              <TabsList className="w-full">
                <TabsTrigger value="new" className="flex-1">
                  New Message
                </TabsTrigger>
                <TabsTrigger value="tickets" className="flex-1">
                  My Tickets ({tickets.length})
                </TabsTrigger>
              </TabsList>

              <TabsContent value="new" className="space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <Label htmlFor="sup-name">Name</Label>
                    <Input
                      id="sup-name"
                      value={effectiveName}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Your name"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="sup-email">Email</Label>
                    <Input
                      id="sup-email"
                      type="email"
                      value={effectiveEmail}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <Label>Category</Label>
                    <Select
                      value={category}
                      onValueChange={(v) =>
                        setCategory(v as "general" | "order" | "product" | "payment")
                      }
                    >
                      <SelectTrigger className="bg-white">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-white">
                        <SelectItem value="general">General</SelectItem>
                        <SelectItem value="order">Order</SelectItem>
                        <SelectItem value="product">Product</SelectItem>
                        <SelectItem value="payment">Payment</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="sup-order">Order # (optional)</Label>
                    <Input
                      id="sup-order"
                      value={orderNumber}
                      onChange={(e) => setOrderNumber(e.target.value)}
                      placeholder="OJ-..."
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="sup-subject">Subject</Label>
                  <Input
                    id="sup-subject"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="How can we help?"
                  />
                </div>

                <div className="space-y-1">
                  <Label htmlFor="sup-msg">Message</Label>
                  <Textarea
                    id="sup-msg"
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Describe your question or issue..."
                  />
                </div>

                <Button
                  type="button"
                  className="w-full"
                  disabled={
                    !effectiveEmail.includes("@") ||
                    subject.trim().length < 2 ||
                    message.trim().length < 2 ||
                    createMutation.isPending
                  }
                  onClick={() => createMutation.mutate()}
                >
                  <Send className="mr-1.5 h-4 w-4" />
                  {createMutation.isPending ? "Sending..." : "Send to Store"}
                </Button>
              </TabsContent>

              <TabsContent value="tickets" className="space-y-3">
                {selectedTicketId && detail ? (
                  <div className="space-y-3">
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      onClick={() => setSelectedTicketId(null)}
                    >
                      ← All tickets
                    </Button>
                    <div className="rounded-lg border p-3 space-y-1">
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span className="font-mono">{detail.ticket_number}</span>
                        <Badge variant="outline" className="capitalize">
                          {detail.status.replace("_", " ")}
                        </Badge>
                      </div>
                      <div className="text-sm font-semibold">{detail.subject}</div>
                    </div>

                    <div className="max-h-64 space-y-2 overflow-y-auto">
                      {detail.messages.map((m) => (
                        <div
                          key={m.id}
                          className={`rounded-lg border p-2.5 text-xs ${
                            m.sender_type === "merchant"
                              ? "border-blue-200 bg-blue-50/50"
                              : "border-zinc-200 bg-zinc-50"
                          }`}
                        >
                          <div className="mb-1 font-medium text-zinc-700">
                            {m.sender_name || (m.sender_type === "merchant" ? "Store Support" : "You")}
                          </div>
                          <p className="whitespace-pre-wrap text-zinc-800">{m.body}</p>
                        </div>
                      ))}
                    </div>

                    <div className="space-y-2 border-t pt-2">
                      <Textarea
                        rows={2}
                        value={replyBody}
                        onChange={(e) => setReplyBody(e.target.value)}
                        placeholder="Write a follow-up..."
                      />
                      <Button
                        type="button"
                        size="sm"
                        className="w-full"
                        disabled={!replyBody.trim() || replyMutation.isPending}
                        onClick={() => replyMutation.mutate()}
                      >
                        Send Reply
                      </Button>
                    </div>
                  </div>
                ) : tickets.length === 0 ? (
                  <p className="py-10 text-center text-sm text-muted-foreground">
                    No support messages yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {tickets.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setSelectedTicketId(t.id)}
                        className="w-full rounded-lg border p-3 text-left hover:bg-zinc-50"
                      >
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                          <span className="font-mono">{t.ticket_number}</span>
                          <Badge variant="outline" className="capitalize">
                            {t.status.replace("_", " ")}
                          </Badge>
                        </div>
                        <div className="mt-1 truncate text-sm font-medium">
                          {t.subject}
                        </div>
                        <div className="mt-0.5 truncate text-xs text-muted-foreground">
                          {t.last_message}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </TabsContent>
            </Tabs>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
