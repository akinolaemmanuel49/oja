import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  AlertDescription,
  Badge,
  Button,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  toast,
} from "@oja/ui";
import { CreditCard, Loader2 } from "lucide-react";
import { fetchStorefrontPayments } from "@/api/storefronts/fetchStorefrontPayments";
import { updateStorefrontPayments } from "@/api/storefronts/updateStorefrontPayments";
import { fetchPaystackBanks } from "@/api/storefronts/fetchPaystackBanks";
import type { Storefront } from "@/types/storefront";
import type {
  PaystackBank,
  StorefrontPaymentConfig,
} from "@/types/payments";
import type { StorefrontPaymentsRequest } from "@/requests/payments";
import { usePermissions } from "@/hooks/usePermissions";
import { AppLoader } from "@/components/loaders/AppLoader";

export function StorefrontPaymentsForm({ storefront }: { storefront: Storefront }) {
  const queryClient = useQueryClient();
  const { can } = usePermissions();
  const canUpdate = can("storefronts:update");

  const {
    data: config,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["storefront-payments", storefront.id],
    queryFn: fetchStorefrontPayments,
  });

  const { data: banks } = useQuery({
    queryKey: ["paystack-banks", storefront.id],
    queryFn: fetchPaystackBanks,
    staleTime: 5 * 60 * 1000,
  });

  if (isLoading) {
    return (
      <div className="py-8">
        <AppLoader text="Loading payment settings" />
      </div>
    );
  }

  if (isError || !config) {
    return (
      <Alert variant="destructive">
        <AlertDescription>
          Could not load payment settings. Try again.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <PaymentsForm
      key={config.subaccount_code ?? "unconfigured"}
      storefront={storefront}
      config={config}
      banks={banks ?? []}
      disabled={!canUpdate}
      onSaved={() => {
        queryClient.invalidateQueries({
          queryKey: ["storefront-payments", storefront.id],
        });
        queryClient.invalidateQueries({ queryKey: ["storefronts", storefront.id] });
      }}
    />
  );
}

function PaymentsForm({
  storefront,
  config,
  banks,
  disabled,
  onSaved,
}: {
  storefront: Storefront;
  config: StorefrontPaymentConfig;
  banks: PaystackBank[];
  disabled: boolean;
  onSaved: () => void;
}) {
  const [businessName, setBusinessName] = useState(config.business_name);
  const [bankCode, setBankCode] = useState(config.bank_code ?? "");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountName, setAccountName] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const updateMutation = useMutation({
    mutationFn: ({
      storefrontId,
      payload,
    }: {
      storefrontId: string;
      payload: StorefrontPaymentsRequest;
    }) => updateStorefrontPayments(storefrontId, payload),
    onSuccess: () => {
      toast.success("Payment settings saved");
      onSaved();
    },
    onError: (err) =>
      toast.error("Could not save payment settings", {
        description: err.message,
      }),
  });

  const validate = () => {
    const next: Record<string, string> = {};
    if (!businessName.trim()) next.businessName = "Business name is required";
    if (!bankCode) next.bankCode = "Select a settlement bank";
    if (!/^\d{10}$/.test(accountNumber))
      next.accountNumber = "Enter the 10-digit NGN account number";
    if (!accountName.trim()) next.accountName = "Account name is required";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    updateMutation.mutate({
      storefrontId: storefront.id,
      payload: {
        business_name: businessName.trim(),
        bank_code: bankCode,
        account_number: accountNumber,
        account_name: accountName.trim(),
      },
    });
  };

  const formDisabled = disabled || updateMutation.isPending;

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex items-center gap-2 rounded-lg bg-blue-50 p-3 text-sm text-blue-700">
        <CreditCard className="h-4 w-4 shrink-0" />
        <p>
          Connect a Paystack subaccount so this store settles its own payments
          directly to its bank account.
        </p>
      </div>

      <div className="flex items-center justify-between rounded-lg border p-4">
        <div>
          <p className="text-sm font-semibold">
            Connection status
            {config.configured && config.domain && (
              <Badge variant="success" className="ml-2">
                {config.domain === "live" ? "Live" : "Test"}
              </Badge>
            )}
          </p>
          {config.configured ? (
            <p className="mt-1 text-xs text-gray-500">
              {config.subaccount_code ?? "Subaccount connected"} &middot;{" "}
              {config.account_name ?? "Connected account"}{" "}
              {config.account_number_masked
                ? `(${config.account_number_masked})`
                : ""}
            </p>
          ) : (
            <p className="mt-1 text-xs text-gray-500">
              No subaccount connected yet.
            </p>
          )}
        </div>
        {config.configured ? (
          <Badge variant="success">Connected</Badge>
        ) : (
          <Badge variant="outline">Not connected</Badge>
        )}
      </div>

      {!config.paystack_available && (
        <Alert variant="destructive">
          <AlertDescription>
            Paystack is not configured for this environment. Payment setup is
            unavailable.
          </AlertDescription>
        </Alert>
      )}

      {disabled && (
        <p className="text-xs text-gray-500">
          You need the <b>storefronts:update</b> permission to change payment
          settings.
        </p>
      )}

      <div className="space-y-2">
        <Label htmlFor="business_name">Business name</Label>
        <Input
          id="business_name"
          value={businessName}
          onChange={(e) => setBusinessName(e.target.value)}
          disabled={formDisabled || !config.paystack_available}
        />
        {errors.businessName && (
          <p className="text-sm text-red-500">{errors.businessName}</p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="bank_code">Settlement bank</Label>
        <Select
          value={bankCode}
          onValueChange={setBankCode}
          disabled={formDisabled || !config.paystack_available}
        >
          <SelectTrigger>
            <SelectValue placeholder="Select a bank" />
          </SelectTrigger>
          <SelectContent className="bg-white">
            {banks.map((bank) => (
              <SelectItem key={bank.code} value={bank.code}>
                {bank.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {errors.bankCode && (
          <p className="text-sm text-red-500">{errors.bankCode}</p>
        )}
        {!config.configured && banks.length === 0 && (
          <p className="text-xs text-gray-500">
            Fetching available banks&hellip;
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="account_number">
          Account number {config.configured ? "(new details are required to update)" : ""}
        </Label>
        <Input
          id="account_number"
          value={accountNumber}
          placeholder="10-digit NGN account number"
          maxLength={10}
          inputMode="numeric"
          onChange={(e) =>
            setAccountNumber(e.target.value.replace(/\D/g, "").slice(0, 10))
          }
          disabled={formDisabled || !config.paystack_available}
        />
        {errors.accountNumber && (
          <p className="text-sm text-red-500">{errors.accountNumber}</p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="account_name">Account name</Label>
        <Input
          id="account_name"
          value={accountName}
          placeholder="Name on the bank account"
          onChange={(e) => setAccountName(e.target.value)}
          disabled={formDisabled || !config.paystack_available}
        />
        {errors.accountName && (
          <p className="text-sm text-red-500">{errors.accountName}</p>
        )}
      </div>

      <div className="flex justify-end">
        <Button
          type="submit"
          className="hover:cursor-pointer"
          disabled={formDisabled || !config.paystack_available}
        >
          {updateMutation.isPending && (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          )}
          {config.configured ? "Save payment settings" : "Connect subaccount"}
        </Button>
      </div>
    </form>
  );
}