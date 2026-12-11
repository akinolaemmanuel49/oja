import { useState } from "react";
import { Plus, Sparkles, X, Layers } from "lucide-react";
import { Badge, Button, Input, Label } from "@oja/ui";
import type { FormData } from "../types";

type AttributePair = { key: string; value: string };

type OptionDimension = {
  id: string;
  name: string;
  values: string[];
  draftValue: string;
};

type VariantLike = {
  sku?: string;
  price?: number;
  stock_quantity?: number;
  re_order_level?: number;
  attributePairs: AttributePair[];
  main_image_url?: string;
  image_urls?: string[];
};

interface VariantMatrixBuilderProps {
  isEdit: boolean;
  productName: string;
  existingVariants: VariantLike[];
  newVariants: VariantLike[];
  onAppendVariants: (variants: NonNullable<FormData["variants"]>) => void;
  onBulkApply: (updates: {
    price?: number;
    stock_quantity?: number;
    re_order_level?: number;
  }) => void;
  disabled?: boolean;
}

function signatureOf(pairs: AttributePair[]): string {
  return [...pairs]
    .filter((p) => p.key.trim() && p.value.trim())
    .sort((a, b) => a.key.localeCompare(b.key))
    .map((p) => `${p.key.trim().toLowerCase()}=${p.value.trim().toLowerCase()}`)
    .join("|");
}

function slugPart(val: string): string {
  return val
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function cartesian<T>(arrays: T[][]): T[][] {
  return arrays.reduce<T[][]>(
    (acc, curr) => acc.flatMap((prev) => curr.map((item) => [...prev, item])),
    [[]],
  );
}

export function VariantMatrixBuilder({
  productName,
  existingVariants,
  newVariants,
  onAppendVariants,
  onBulkApply,
  disabled = false,
}: VariantMatrixBuilderProps) {
  const [dimensions, setDimensions] = useState<OptionDimension[]>([
    { id: "dim-color", name: "Color", values: [], draftValue: "" },
    { id: "dim-size", name: "Size", values: [], draftValue: "" },
  ]);
  const [skuPrefix, setSkuPrefix] = useState("");
  const [defaultPrice, setDefaultPrice] = useState<string>("0");
  const [defaultStock, setDefaultStock] = useState<string>("10");
  const [defaultReorder, setDefaultReorder] = useState<string>("2");

  const [bulkPrice, setBulkPrice] = useState("");
  const [bulkStock, setBulkStock] = useState("");
  const [bulkReorder, setBulkReorder] = useState("");

  const addDimension = () => {
    setDimensions((prev) => [
      ...prev,
      {
        id: `dim-${Date.now()}`,
        name: "",
        values: [],
        draftValue: "",
      },
    ]);
  };

  const removeDimension = (id: string) => {
    setDimensions((prev) => prev.filter((d) => d.id !== id));
  };

  const updateDimension = (
    id: string,
    patch: Partial<OptionDimension>,
  ) => {
    setDimensions((prev) =>
      prev.map((d) => (d.id === id ? { ...d, ...patch } : d)),
    );
  };

  const commitDraftValue = (id: string) => {
    setDimensions((prev) =>
      prev.map((d) => {
        if (d.id !== id) return d;
        const incoming = d.draftValue
          .split(",")
          .map((v) => v.trim())
          .filter(Boolean);
        if (incoming.length === 0) return d;
        const nextValues = [...d.values];
        for (const val of incoming) {
          if (!nextValues.some((e) => e.toLowerCase() === val.toLowerCase())) {
            nextValues.push(val);
          }
        }
        return { ...d, values: nextValues, draftValue: "" };
      }),
    );
  };

  const removeValue = (dimId: string, valueToRemove: string) => {
    setDimensions((prev) =>
      prev.map((d) =>
        d.id === dimId
          ? { ...d, values: d.values.filter((v) => v !== valueToRemove) }
          : d,
      ),
    );
  };

  const activeDims = dimensions.filter(
    (d) => d.name.trim() && d.values.length > 0,
  );
  const combinationCount =
    activeDims.length === 0
      ? 0
      : activeDims.reduce((acc, d) => acc * d.values.length, 1);

  const handleGenerate = () => {
    if (activeDims.length === 0) return;

    const existingSignatures = new Set<string>([
      ...existingVariants.map((v) => signatureOf(v.attributePairs)),
      ...newVariants.map((v) => signatureOf(v.attributePairs)),
    ]);

    const combos = cartesian(
      activeDims.map((d) => d.values.map((v) => ({ key: d.name.trim(), value: v }))),
    );

    const prefix =
      slugPart(skuPrefix) || slugPart(productName).slice(0, 8) || "VAR";
    const parsedPrice = Number(defaultPrice) || 0;
    const parsedStock = Math.max(0, Math.floor(Number(defaultStock) || 0));
    const parsedReorder = Math.max(0, Math.floor(Number(defaultReorder) || 0));

    const toAdd: NonNullable<FormData["variants"]> = [];
    for (const combo of combos) {
      const sig = signatureOf(combo);
      if (existingSignatures.has(sig)) continue;
      existingSignatures.add(sig);
      const suffix = combo.map((p) => slugPart(p.value)).join("-");
      toAdd.push({
        sku: `${prefix}-${suffix}`,
        price: parsedPrice,
        stock_quantity: parsedStock,
        re_order_level: parsedReorder,
        attributePairs: combo,
        main_image_url: undefined,
        image_urls: [],
      });
    }

    if (toAdd.length > 0) {
      onAppendVariants(toAdd);
    }
  };

  const totalVariants = existingVariants.length + newVariants.length;

  return (
    <div className="space-y-4 rounded-xl border border-border bg-muted/25 p-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h4 className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Layers className="h-4 w-4 text-primary" />
            Option Matrix Generator
          </h4>
          <p className="text-xs text-muted-foreground">
            Define attributes like Color or Size to auto-generate combinations while preserving existing variants.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="xs"
            disabled={disabled}
            onClick={() =>
              setDimensions([
                {
                  id: "dim-color",
                  name: "Color",
                  values: ["Black", "White"],
                  draftValue: "",
                },
                {
                  id: "dim-size",
                  name: "Size",
                  values: ["S", "M", "L"],
                  draftValue: "",
                },
              ])
            }
          >
            Apparel Preset
          </Button>
          <Button
            type="button"
            variant="outline"
            size="xs"
            disabled={disabled}
            onClick={addDimension}
          >
            <Plus className="h-3.5 w-3.5" />
            Add Option
          </Button>
        </div>
      </div>

      {/* Option rows */}
      <div className="space-y-3">
        {dimensions.map((dim) => (
          <div
            key={dim.id}
            className="grid gap-3 rounded-lg border border-border bg-background p-3 sm:grid-cols-12"
          >
            <div className="sm:col-span-4 space-y-1">
              <Label className="text-[11px] text-muted-foreground">
                Option Name
              </Label>
              <Input
                value={dim.name}
                disabled={disabled}
                placeholder="e.g. Color, Size, Storage"
                onChange={(e) =>
                  updateDimension(dim.id, { name: e.target.value })
                }
              />
            </div>

            <div className="sm:col-span-7 space-y-1.5">
              <Label className="text-[11px] text-muted-foreground">
                Values (press Enter or comma)
              </Label>
              <div className="flex gap-2">
                <Input
                  value={dim.draftValue}
                  disabled={disabled}
                  placeholder="e.g. Red, Blue, Green"
                  onChange={(e) =>
                    updateDimension(dim.id, { draftValue: e.target.value })
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === ",") {
                      e.preventDefault();
                      commitDraftValue(dim.id);
                    }
                  }}
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={disabled}
                  onClick={() => commitDraftValue(dim.id)}
                >
                  Add
                </Button>
              </div>
              {dim.values.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {dim.values.map((val) => (
                    <Badge
                      key={val}
                      variant="secondary"
                      className="gap-1 pr-1 text-xs font-medium"
                    >
                      {val}
                      <button
                        type="button"
                        aria-label={`Remove ${val}`}
                        onClick={() => removeValue(dim.id, val)}
                        className="rounded-full p-0.5 hover:bg-gray-300/60"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              )}
            </div>

            <div className="sm:col-span-1 flex items-start justify-end">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                disabled={disabled || dimensions.length <= 1}
                onClick={() => removeDimension(dim.id)}
                aria-label="Remove option"
              >
                <X className="h-4 w-4 text-muted-foreground" />
              </Button>
            </div>
          </div>
        ))}
      </div>

      {/* Defaults + Generate */}
      <div className="grid gap-3 sm:grid-cols-5 items-end">
        <div className="space-y-1">
          <Label className="text-[11px] text-muted-foreground">SKU Prefix</Label>
          <Input
            value={skuPrefix}
            disabled={disabled}
            placeholder="e.g. TEE"
            onChange={(e) => setSkuPrefix(e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label className="text-[11px] text-muted-foreground">
            Default Price (₦)
          </Label>
          <Input
            type="number"
            min="0"
            step="0.01"
            value={defaultPrice}
            disabled={disabled}
            onChange={(e) => setDefaultPrice(e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label className="text-[11px] text-muted-foreground">
            Default Stock
          </Label>
          <Input
            type="number"
            min="0"
            value={defaultStock}
            disabled={disabled}
            onChange={(e) => setDefaultStock(e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label className="text-[11px] text-muted-foreground">
            Re-order Level
          </Label>
          <Input
            type="number"
            min="0"
            value={defaultReorder}
            disabled={disabled}
            onChange={(e) => setDefaultReorder(e.target.value)}
          />
        </div>
        <Button
          type="button"
          variant="primary"
          size="sm"
          disabled={disabled || combinationCount === 0}
          onClick={handleGenerate}
          className="h-10"
        >
          <Sparkles className="h-4 w-4" />
          Generate ({combinationCount})
        </Button>
      </div>

      {/* Bulk edit toolbar */}
      {totalVariants > 0 && (
        <div className="border-t border-border pt-3 flex flex-col gap-2 lg:flex-row lg:items-end lg:justify-between">
          <div className="text-xs font-medium text-muted-foreground">
            Bulk apply across all {totalVariants} variant
            {totalVariants === 1 ? "" : "s"}:
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <div className="w-28 space-y-1">
              <Label className="text-[11px] text-muted-foreground">Price (₦)</Label>
              <Input
                type="number"
                min="0"
                step="0.01"
                placeholder="Set all"
                value={bulkPrice}
                onChange={(e) => setBulkPrice(e.target.value)}
              />
            </div>
            <div className="w-24 space-y-1">
              <Label className="text-[11px] text-muted-foreground">Stock</Label>
              <Input
                type="number"
                min="0"
                placeholder="Set all"
                value={bulkStock}
                onChange={(e) => setBulkStock(e.target.value)}
              />
            </div>
            <div className="w-24 space-y-1">
              <Label className="text-[11px] text-muted-foreground">Re-order</Label>
              <Input
                type="number"
                min="0"
                placeholder="Set all"
                value={bulkReorder}
                onChange={(e) => setBulkReorder(e.target.value)}
              />
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-10"
              disabled={
                disabled ||
                (bulkPrice === "" && bulkStock === "" && bulkReorder === "")
              }
              onClick={() => {
                onBulkApply({
                  price: bulkPrice !== "" ? Number(bulkPrice) : undefined,
                  stock_quantity:
                    bulkStock !== "" ? Number(bulkStock) : undefined,
                  re_order_level:
                    bulkReorder !== "" ? Number(bulkReorder) : undefined,
                });
                setBulkPrice("");
                setBulkStock("");
                setBulkReorder("");
              }}
            >
              Apply to All
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
