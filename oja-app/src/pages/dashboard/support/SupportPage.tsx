import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
  toast,
} from "@oja/ui";
import { LifeBuoy, Plus, RefreshCw, Send } from "lucide-react";
import { fetchStorefronts } from "@/api/storefronts/fetchStorefronts";
import {
  createPlatformTicket,
  fetchManageTicketDetail,
  fetchManageTickets,
  fetchPlatformTicketDetail,
  fetchPlatformTickets,
  replyPlatformTicket,
  replyToTicket,
  updateTicketStatus,
  type TicketCategory,
  type TicketStatus,
} from "@/api/support/support";
import { AppLoader } from "@/components/loaders/AppLoader";
import { PaginationBar } from "@/components/ui/PaginationBar";

const STATUS_BADGES: Record<
  TicketStatus,
  { label: string; variant: "default" | "outline" | "warning" }
> = {
  open: { label: "Open", variant: "warning" },
  in_progress: { label: "In Progress", variant: "default" },
  resolved: { label: "Resolved", variant: "outline" },
  closed: { label: "Closed", variant: "outline" },
};

function formatTime(value?: string | null) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default function SupportPage() {
  const queryClient = useQueryClient();
  const [scope, setScope] = useState<"storefront" | "platform">("storefront");
  const [storefrontFilter, setStorefrontFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [replyBody, setReplyBody] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [showNewPlatformForm, setShowNewPlatformForm] = useState(false);
  const [newCategory, setNewCategory] = useState<TicketCategory>("general");
  const [newSubject, setNewSubject] = useState("");
  const [newMessage, setNewMessage] = useState("");

  const { data: storefrontsData } = useQuery({
    queryKey: ["storefronts", 1, 100],
    queryFn: fetchStorefronts,
  });
  const storefronts = storefrontsData?.data ?? [];

  const ticketsQuery = useQuery({
    queryKey: ["manage-support-tickets", scope, storefrontFilter, statusFilter],
    queryFn: () =>
      scope === "platform"
        ? fetchPlatformTickets({ status: statusFilter })
        : fetchManageTickets({
            storefrontId: storefrontFilter,
            status: statusFilter,
          }),
  });

  const tickets = useMemo(
    () => ticketsQuery.data?.items ?? [],
    [ticketsQuery.data],
  );
  const safePage = Math.min(page, Math.max(1, Math.ceil(tickets.length / pageSize)));
  const pagedTickets = useMemo(
    () => tickets.slice((safePage - 1) * pageSize, safePage * pageSize),
    [tickets, safePage, pageSize],
  );
  const activeTicketId = selectedId ?? pagedTickets[0]?.id ?? null;

  const detailQuery = useQuery({
    queryKey: ["manage-support-ticket", scope, activeTicketId],
    queryFn: () =>
      scope === "platform"
        ? fetchPlatformTicketDetail(activeTicketId!)
        : fetchManageTicketDetail(activeTicketId!),
    enabled: Boolean(activeTicketId),
  });

  const replyMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: string }) =>
      scope === "platform"
        ? replyPlatformTicket(id, body)
        : replyToTicket(id, body),
    onSuccess: () => {
      setReplyBody("");
      queryClient.invalidateQueries({ queryKey: ["manage-support-ticket", scope, activeTicketId] });
      queryClient.invalidateQueries({ queryKey: ["manage-support-tickets"] });
      toast.success(
        scope === "platform" ? "Reply sent to ọjà support" : "Reply sent to customer",
      );
    },
    onError: (err) =>
      toast.error("Could not send reply", {
        description: err instanceof Error ? err.message : "Please try again.",
      }),
  });

  const createPlatformMutation = useMutation({
    mutationFn: createPlatformTicket,
    onSuccess: (created) => {
      setShowNewPlatformForm(false);
      setNewSubject("");
      setNewMessage("");
      setSelectedId(created.id);
      queryClient.invalidateQueries({ queryKey: ["manage-support-tickets"] });
      toast.success("Support ticket opened with ọjà team");
    },
    onError: (err) =>
      toast.error("Could not create ticket", {
        description: err instanceof Error ? err.message : "Please try again.",
      }),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: TicketStatus }) =>
      updateTicketStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["manage-support-ticket", activeTicketId] });
      queryClient.invalidateQueries({ queryKey: ["manage-support-tickets"] });
      toast.success("Ticket status updated");
    },
    onError: (err) =>
      toast.error("Could not update status", {
        description: err instanceof Error ? err.message : "Please try again.",
      }),
  });

  const counts = ticketsQuery.data?.counts ?? {};
  const detail = detailQuery.data;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Support Inbox</h1>
          <p className="mt-1 text-gray-600">
            {scope === "platform"
              ? "Contact the ọjà platform team for billing, settlement, or account help."
              : "Respond to customer questions and order inquiries from your storefronts."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border bg-muted/40 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => {
                setScope("storefront");
                setSelectedId(null);
                setPage(1);
                setShowNewPlatformForm(false);
              }}
              className={`rounded-md px-3 py-1.5 font-medium ${
                scope === "storefront"
                  ? "bg-white shadow-sm text-zinc-900"
                  : "text-zinc-600"
              }`}
            >
              Shopper Tickets
            </button>
            <button
              type="button"
              onClick={() => {
                setScope("platform");
                setSelectedId(null);
                setPage(1);
              }}
              className={`rounded-md px-3 py-1.5 font-medium ${
                scope === "platform"
                  ? "bg-white shadow-sm text-zinc-900"
                  : "text-zinc-600"
              }`}
            >
              Platform Support
            </button>
          </div>

          {scope === "platform" && (
            <Button
              size="sm"
              onClick={() => setShowNewPlatformForm((v) => !v)}
            >
              <Plus className="mr-1.5 h-4 w-4" />
              New Ticket
            </Button>
          )}

          {scope === "storefront" && (
            <Select value={storefrontFilter} onValueChange={setStorefrontFilter}>
              <SelectTrigger className="w-44 bg-white">
                <SelectValue placeholder="All storefronts" />
              </SelectTrigger>
              <SelectContent className="bg-white">
                <SelectItem value="all">All storefronts</SelectItem>
                {storefronts.map((sf) => (
                  <SelectItem key={sf.id} value={sf.id}>
                    {sf.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-40 bg-white">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-white">
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="open">Open ({counts.open ?? 0})</SelectItem>
              <SelectItem value="in_progress">
                In Progress ({counts.in_progress ?? 0})
              </SelectItem>
              <SelectItem value="resolved">
                Resolved ({counts.resolved ?? 0})
              </SelectItem>
              <SelectItem value="closed">Closed ({counts.closed ?? 0})</SelectItem>
            </SelectContent>
          </Select>

          <Button
            variant="outline"
            size="sm"
            onClick={() => void ticketsQuery.refetch()}
            disabled={ticketsQuery.isFetching}
          >
            <RefreshCw
              className={`h-4 w-4 ${ticketsQuery.isFetching ? "animate-spin" : ""}`}
            />
          </Button>
        </div>
      </div>

      {scope === "platform" && showNewPlatformForm && (
        <Card className="border-blue-200 bg-blue-50/30">
          <CardHeader>
            <CardTitle className="text-base">Open a Platform Support Ticket</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label className="text-xs">Category</Label>
                <Select
                  value={newCategory}
                  onValueChange={(v) => setNewCategory(v as TicketCategory)}
                >
                  <SelectTrigger className="bg-white h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-white">
                    <SelectItem value="general">General</SelectItem>
                    <SelectItem value="payment">Billing / Settlement</SelectItem>
                    <SelectItem value="order">Order Issue</SelectItem>
                    <SelectItem value="product">Catalog / Storefront</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label className="text-xs">Subject</Label>
                <Input
                  value={newSubject}
                  onChange={(e) => setNewSubject(e.target.value)}
                  placeholder="Briefly describe your request..."
                  className="bg-white h-9"
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Message</Label>
              <Textarea
                rows={3}
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder="Share details so our team can assist quickly..."
                className="bg-white"
              />
            </div>
            <div className="flex gap-2">
              <Button
                size="sm"
                disabled={
                  !newSubject.trim() ||
                  !newMessage.trim() ||
                  createPlatformMutation.isPending
                }
                onClick={() =>
                  createPlatformMutation.mutate({
                    category: newCategory,
                    subject: newSubject.trim(),
                    message: newMessage.trim(),
                  })
                }
              >
                {createPlatformMutation.isPending ? "Submitting..." : "Submit Ticket"}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setShowNewPlatformForm(false)}
              >
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {ticketsQuery.isLoading ? (
        <div className="flex h-64 items-center justify-center">
          <AppLoader />
        </div>
      ) : tickets.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <LifeBuoy className="mx-auto mb-3 h-10 w-10 text-zinc-300" />
            <p className="font-medium text-zinc-800">No support tickets yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Messages submitted from the storefront Help widget will appear here.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-12">
          {/* Ticket list */}
          <Card className="lg:col-span-5">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold">
                Conversations ({tickets.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="divide-y p-0">
              {pagedTickets.map((t) => {
                const active = t.id === activeTicketId;
                const badge = STATUS_BADGES[t.status] ?? {
                  label: t.status,
                  variant: "outline" as const,
                };
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedId(t.id)}
                    className={`w-full px-4 py-3 text-left transition-colors ${
                      active ? "bg-blue-50/70" : "hover:bg-zinc-50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs text-muted-foreground">
                        {t.ticket_number}
                      </span>
                      <Badge variant={badge.variant} className="text-[10px]">
                        {badge.label}
                      </Badge>
                    </div>
                    <div className="mt-1 truncate text-sm font-semibold text-zinc-900">
                      {t.subject}
                    </div>
                    <div className="mt-0.5 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span className="truncate">
                        {t.customer_name || t.customer_email}
                        {t.storefront_name ? ` · ${t.storefront_name}` : ""}
                      </span>
                      <span>{t.message_count} msgs</span>
                    </div>
                  </button>
                );
              })}
              <div className="px-4 pb-3">
                <PaginationBar
                  page={safePage}
                  pageSize={pageSize}
                  total={tickets.length}
                  onPageChange={setPage}
                  onPageSizeChange={setPageSize}
                />
              </div>
            </CardContent>
          </Card>

          {/* Thread detail */}
          <Card className="lg:col-span-7">
            {detailQuery.isLoading || !detail ? (
              <CardContent className="flex h-64 items-center justify-center">
                <AppLoader />
              </CardContent>
            ) : (
              <>
                <CardHeader className="border-b pb-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span className="font-mono">{detail.ticket_number}</span>
                        <span>·</span>
                        <span className="capitalize">{detail.category}</span>
                        {detail.order_number && (
                          <>
                            <span>·</span>
                            <span>Order {detail.order_number}</span>
                          </>
                        )}
                      </div>
                      <CardTitle className="mt-1 text-lg">{detail.subject}</CardTitle>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        From {detail.customer_name || detail.customer_email} ({detail.customer_email})
                      </p>
                    </div>

                    <Select
                      value={detail.status}
                      onValueChange={(val) =>
                        statusMutation.mutate({
                          id: detail.id,
                          status: val as TicketStatus,
                        })
                      }
                    >
                      <SelectTrigger className="h-8 w-36 bg-white text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-white">
                        <SelectItem value="open">Open</SelectItem>
                        <SelectItem value="in_progress">In Progress</SelectItem>
                        <SelectItem value="resolved">Resolved</SelectItem>
                        <SelectItem value="closed">Closed</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4 pt-4">
                  <div className="max-h-96 space-y-3 overflow-y-auto pr-1">
                    {detail.messages.map((m) => {
                      const isMerchant = m.sender_type === "merchant";
                      return (
                        <div
                          key={m.id}
                          className={`rounded-lg border p-3 text-sm ${
                            isMerchant
                              ? "ml-6 border-blue-200 bg-blue-50/50"
                              : "mr-6 border-zinc-200 bg-zinc-50/70"
                          }`}
                        >
                          <div className="mb-1 flex items-center justify-between text-xs text-muted-foreground">
                            <span className="font-medium text-zinc-800">
                              {m.sender_name || (isMerchant ? "Store Support" : "Customer")}
                            </span>
                            <span>{formatTime(m.created_at)}</span>
                          </div>
                          <p className="whitespace-pre-wrap text-zinc-800">{m.body}</p>
                        </div>
                      );
                    })}
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!replyBody.trim() || replyMutation.isPending) return;
                      replyMutation.mutate({ id: detail.id, body: replyBody });
                    }}
                    className="space-y-2 border-t pt-3"
                  >
                    <Textarea
                      rows={3}
                      value={replyBody}
                      onChange={(e) => setReplyBody(e.target.value)}
                      placeholder="Write a reply (also emailed to the customer)..."
                    />
                    <div className="flex justify-end">
                      <Button
                        type="submit"
                        disabled={!replyBody.trim() || replyMutation.isPending}
                      >
                        <Send className="mr-1.5 h-4 w-4" />
                        {replyMutation.isPending ? "Sending..." : "Send Reply"}
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
