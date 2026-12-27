import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@oja/ui";
import { Download, Mail, RefreshCw, Search, Users } from "lucide-react";
import { fetchMailingSubscribers } from "@/api/marketing/fetchMailingSubscribers";
import { fetchStorefronts } from "@/api/storefronts/fetchStorefronts";
import { AppLoader } from "@/components/loaders/AppLoader";
import { FeatureGate } from "@/components/billing/FeatureGate";
import { useEntitlements } from "@/hooks/useEntitlements";

function formatDate(value?: string | null) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default function MailingListPage() {
  const { hasFeature } = useEntitlements();
  const canUseMailing = hasFeature("mailing_list");
  const params = useParams<{ storeId: string }>();
  const lockedStoreId = params.storeId;
  const [storefrontFilter, setStorefrontFilter] = useState(
    lockedStoreId ?? "all",
  );
  const [searchInput, setSearchInput] = useState("");
  const [status, setStatus] = useState("all");

  const selectedStore = lockedStoreId ?? storefrontFilter;
  const search = searchInput.trim().toLowerCase();

  const { data: storefrontsData } = useQuery({
    queryKey: ["storefronts", 1, 100],
    queryFn: fetchStorefronts,
    enabled: !lockedStoreId,
  });

  const subscribersQuery = useQuery({
    queryKey: ["mailing-subscribers", selectedStore],
    queryFn: () =>
      fetchMailingSubscribers({
        storefrontId: selectedStore === "all" ? undefined : selectedStore,
      }),
  });

  const storefronts = storefrontsData?.data ?? [];
  const subscribers = useMemo(() => {
    const list = subscribersQuery.data?.items ?? [];
    return list.filter((item) => {
      const matchesStatus = status === "all" || item.status === status;
      const haystack = `${item.email} ${item.first_name ?? ""} ${item.last_name ?? ""}`.toLowerCase();
      return matchesStatus && (!search || haystack.includes(search));
    });
  }, [subscribersQuery.data, search, status]);

  const exportCsv = () => {
    const header = ["Email", "First name", "Last name", "Status", "Source", "Subscribed at"];
    const rows = subscribers.map((s) => [
      s.email,
      s.first_name ?? "",
      s.last_name ?? "",
      s.status,
      s.source,
      s.subscribed_at,
    ]);
    const csv = [header, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "mailing-list.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Mailing list</h1>
          <p className="mt-1 text-gray-600">
            Customers who joined your storefront newsletters.
          </p>
        </div>
        {canUseMailing && (
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => void subscribersQuery.refetch()}
              disabled={subscribersQuery.isFetching}
            >
              <RefreshCw
                className={`mr-2 h-4 w-4 ${subscribersQuery.isFetching ? "animate-spin" : ""}`}
              />
              Refresh
            </Button>
            <Button variant="outline" size="sm" onClick={exportCsv}>
              <Download className="mr-2 h-4 w-4" />
              Export CSV
            </Button>
          </div>
        )}
      </div>

      {!canUseMailing && (
        <FeatureGate feature="mailing_list" mode="inline">
          <></>
        </FeatureGate>
      )}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="flex items-center gap-3 py-5">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <Users className="h-5 w-5" />
            </span>
            <div>
              <p className="text-2xl font-semibold">{subscribersQuery.data?.total ?? 0}</p>
              <p className="text-xs text-muted-foreground">Total subscribers</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 py-5">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <Mail className="h-5 w-5" />
            </span>
            <div>
              <p className="text-2xl font-semibold">
                {subscribers.filter((s) => s.status === "subscribed").length}
              </p>
              <p className="text-xs text-muted-foreground">Active in this view</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 py-5">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
              <Download className="h-5 w-5" />
            </span>
            <div>
              <p className="text-2xl font-semibold">{subscribers.length}</p>
              <p className="text-xs text-muted-foreground">Matching filters</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Subscribers</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="mb-4 flex flex-wrap gap-2">
            {!lockedStoreId && (
              <Select value={storefrontFilter} onValueChange={setStorefrontFilter}>
                <SelectTrigger className="w-48">
                  <SelectValue />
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
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-white">
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="subscribed">Subscribed</SelectItem>
                <SelectItem value="unsubscribed">Unsubscribed</SelectItem>
              </SelectContent>
            </Select>
            <div className="relative flex-1 min-w-52">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search email or name"
                className="pl-9"
              />
            </div>
          </div>

          {subscribersQuery.isLoading ? (
            <div className="flex h-48 items-center justify-center">
              <AppLoader />
            </div>
          ) : subscribers.length === 0 ? (
            <p className="py-12 text-center text-sm text-muted-foreground">
              No subscribers yet. Add the newsletter widget to a storefront page to start collecting signups.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="py-2">Email</th>
                    <th className="py-2">Name</th>
                    <th className="py-2">Status</th>
                    <th className="py-2">Source</th>
                    <th className="py-2">Subscribed</th>
                  </tr>
                </thead>
                <tbody>
                  {subscribers.map((item) => (
                    <tr key={item.id} className="border-b last:border-0">
                      <td className="py-3 font-medium">{item.email}</td>
                      <td className="py-3">
                        {[item.first_name, item.last_name].filter(Boolean).join(" ") || "—"}
                      </td>
                      <td className="py-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs ${
                            item.status === "subscribed"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-gray-100 text-gray-600"
                          }`}
                        >
                          {item.status}
                        </span>
                      </td>
                      <td className="py-3 text-muted-foreground">{item.source}</td>
                      <td className="py-3 text-muted-foreground">{formatDate(item.subscribed_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
