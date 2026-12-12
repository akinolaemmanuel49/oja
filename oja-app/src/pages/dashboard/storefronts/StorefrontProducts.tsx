import { useState, useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router-dom";
import {
  Badge,
  Button,
  Checkbox,
  Input,
  Label,
  Switch,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Alert,
  AlertDescription,
  toast,
} from "@oja/ui";
import {
  ArrowLeft,
  Plus,
  Trash2,
  Search,
  Eye,
  EyeOff,
  Loader2,
  Package,
} from "lucide-react";
import { fetchStorefront } from "@/api/storefronts/fetchStorefront";
import { fetchProducts } from "@/api/products/fetchProducts";
import { bulkAddProductsToStorefront } from "@/api/storefronts/bulkAddProductsToStorefront";
import { fetchStorefrontProducts } from "@/api/storefronts/fetchStorefrontProducts";
import { removeProductFromStorefront } from "@/api/storefronts/removeProductFromStorefront";
import { updateStorefrontProduct } from "@/api/storefronts/updateStorefrontProduct";
import { getVariantPriceRange } from "@/pages/dashboard/storefronts/helpers/getVariantPriceRange";
import { AppLoader } from "@/components/loaders/AppLoader";
import { getVariantSkuDisplay } from "./helpers/getVariantSkuDisplay";
import { StorefrontProductImageDisplay } from "./components/StorefrontProductImageDisplay";

/**
 * Main component for managing products within a storefront
 * Allows adding/removing products and adjusting their visibility/order
 */
export default function StorefrontProducts() {
  const { storeId } = useParams<{ storeId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [searchQuery, setSearchQuery] = useState("");
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [dialogSearch, setDialogSearch] = useState("");
  const [dialogTypeFilter, setDialogTypeFilter] = useState<
    "all" | "simple" | "variable"
  >("all");
  const [selectedProductIds, setSelectedProductIds] = useState<Set<string>>(
    new Set(),
  );
  const [initialVisible, setInitialVisible] = useState(true);
  const [productToRemove, setProductToRemove] = useState<string | null>(null);

  // Fetch storefront details
  const { data: storefront } = useQuery({
    queryKey: ["storefronts", storeId!],
    queryFn: fetchStorefront,
    enabled: !!storeId,
  });

  // Fetch products already in this storefront
  const {
    data: storefrontProductsResponse,
    isLoading: isLoadingStorefrontProducts,
  } = useQuery({
    queryKey: ["storefront-products", storeId!, 1, 100],
    queryFn: fetchStorefrontProducts,
    enabled: !!storeId,
  });

  const storefrontProducts = useMemo(
    () => storefrontProductsResponse?.data ?? [],
    [storefrontProductsResponse],
  );

  // Fetch all available products (for the add dialog)
  const { data: allProductsResponse, isLoading: isLoadingAllProducts } =
    useQuery({
      queryKey: ["products", 1, 100],
      queryFn: fetchProducts,
      enabled: isAddDialogOpen,
    });

  const allProducts = useMemo(
    () => allProductsResponse?.data ?? [],
    [allProductsResponse],
  );

  // Get products that aren't already in the storefront
  const availableProducts = useMemo(() => {
    const existingProductIds = new Set(
      storefrontProducts.map((sp) => sp.product_id),
    );
    return allProducts.filter((p) => !existingProductIds.has(p.id));
  }, [allProducts, storefrontProducts]);

  const filteredAvailableProducts = useMemo(() => {
    const q = dialogSearch.trim().toLowerCase();
    return availableProducts.filter((p) => {
      if (dialogTypeFilter !== "all" && p.type !== dialogTypeFilter) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.sku ?? "").toLowerCase().includes(q) ||
        Boolean(p.variants?.some((v) => (v.sku ?? "").toLowerCase().includes(q)))
      );
    });
  }, [availableProducts, dialogSearch, dialogTypeFilter]);

  const allFilteredSelected =
    filteredAvailableProducts.length > 0 &&
    filteredAvailableProducts.every((p) => selectedProductIds.has(p.id));

  // Filter displayed storefront products by search
  const filteredStorefrontProducts = useMemo(() => {
    if (!searchQuery.trim()) return storefrontProducts;

    const query = searchQuery.toLowerCase();
    return storefrontProducts.filter(
      (sp) =>
        sp.product_name.toLowerCase().includes(query) ||
        sp.sku?.toLowerCase().includes(query),
    );
  }, [storefrontProducts, searchQuery]);

  // Mutation: Bulk add products to storefront
  const bulkAddMutation = useMutation({
    mutationFn: (productIds: string[]) =>
      bulkAddProductsToStorefront(storeId!, {
        product_ids: productIds,
        is_visible: initialVisible,
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({
        queryKey: ["storefront-products", storeId!],
      });
      toast.success(
        `Added ${res.added} product${res.added === 1 ? "" : "s"} to ${storefront?.name || "storefront"}` +
          (res.skipped > 0 ? ` (${res.skipped} skipped)` : ""),
      );
      setSelectedProductIds(new Set());
      setDialogSearch("");
      setDialogTypeFilter("all");
      setIsAddDialogOpen(false);
    },
  });

  // Mutation: Remove product from storefront
  const removeProductMutation = useMutation({
    mutationFn: (productId: string) =>
      removeProductFromStorefront(storeId!, productId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["storefront-products", storeId!],
      });
      setProductToRemove(null);
    },
  });

  // Mutation: Toggle product visibility
  const toggleVisibilityMutation = useMutation({
    mutationFn: ({
      productId,
      isVisible,
    }: {
      productId: string;
      isVisible: boolean;
    }) =>
      updateStorefrontProduct(storeId!, productId, {
        is_visible: !isVisible,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["storefront-products", storeId!],
      });
    },
  });

  const handleDialogOpenChange = (open: boolean) => {
    setIsAddDialogOpen(open);
    if (!open) {
      setSelectedProductIds(new Set());
      setDialogSearch("");
      setDialogTypeFilter("all");
      setInitialVisible(true);
    }
  };

  const toggleProductSelection = (productId: string) => {
    setSelectedProductIds((prev) => {
      const next = new Set(prev);
      if (next.has(productId)) {
        next.delete(productId);
      } else {
        next.add(productId);
      }
      return next;
    });
  };

  const toggleSelectAllFiltered = (checked: boolean) => {
    setSelectedProductIds((prev) => {
      const next = new Set(prev);
      if (checked) {
        for (const p of filteredAvailableProducts) next.add(p.id);
      } else {
        for (const p of filteredAvailableProducts) next.delete(p.id);
      }
      return next;
    });
  };

  const handleBulkAdd = () => {
    if (selectedProductIds.size === 0) return;
    bulkAddMutation.mutate(Array.from(selectedProductIds));
  };

  const handleRemoveProduct = () => {
    if (productToRemove) {
      removeProductMutation.mutate(productToRemove);
    }
  };

  const handleToggleVisibility = (
    productId: string,
    currentVisibility: boolean,
  ) => {
    toggleVisibilityMutation.mutate({
      productId,
      isVisible: currentVisibility,
    });
  };

  if (isLoadingStorefrontProducts) {
    return (
      <div className="flex items-center justify-center h-64">
        <AppLoader text={"Loading storefront products"} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <Button
            variant="ghost"
            onClick={() => navigate("/storefronts")}
            className="mb-2"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Storefronts
          </Button>
          <h1 className="text-3xl font-bold">
            {storefront?.name || "Storefront"} Products
          </h1>
          <p className="text-gray-600 mt-1">
            Manage which products appear in this storefront
          </p>
        </div>

        <Button onClick={() => setIsAddDialogOpen(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Add Products
        </Button>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
        <Input
          placeholder="Search products..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-10"
        />
      </div>

      {/* Products Table */}
      <Card>
        <CardHeader>
          <CardTitle>Products ({filteredStorefrontProducts.length})</CardTitle>
        </CardHeader>

        <CardContent>
          {filteredStorefrontProducts.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-3 px-4 font-medium text-gray-600">
                      Product
                    </th>
                    <th className="text-left py-3 px-4 font-medium text-gray-600">
                      Type
                    </th>
                    <th className="text-left py-3 px-4 font-medium text-gray-600">
                      SKU
                    </th>
                    <th className="text-left py-3 px-4 font-medium text-gray-600">
                      Price
                    </th>
                    <th className="text-left py-3 px-4 font-medium text-gray-600">
                      Status
                    </th>
                    <th className="text-right py-3 px-4 font-medium text-gray-600">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStorefrontProducts.map((sp) => (
                    <tr
                      key={sp.product_id}
                      className="border-b hover:bg-gray-50"
                    >
                      {/* Product Image(s) */}
                      <td className="py-3 px-4">
                        <StorefrontProductImageDisplay product={sp} />
                      </td>
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-gray-100 text-gray-800">
                          {sp.product_type === "variable" ? "Variable" : "Simple"}
                        </span>
                      </td>
                      {/* SKU / Variants Column - Different display for simple vs variable */}
                      <td className="py-3 px-4">{getVariantSkuDisplay(sp)}</td>
                      {/* Price Column - Shows range for variable products */}
                      <td className="py-3 px-4">
                        <span className="font-medium">
                          {getVariantPriceRange(sp)}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center px-2 py-1 rounded text-xs font-medium ${
                            sp.is_visible
                              ? "bg-green-100 text-green-700"
                              : "bg-gray-100 text-gray-700"
                          }`}
                        >
                          {sp.is_visible ? "Visible" : "Hidden"}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              handleToggleVisibility(
                                sp.product_id,
                                sp.is_visible,
                              )
                            }
                            title={
                              sp.is_visible ? "Hide product" : "Show product"
                            }
                          >
                            {sp.is_visible ? (
                              <EyeOff className="h-4 w-4" />
                            ) : (
                              <Eye className="h-4 w-4" />
                            )}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-red-600 hover:text-red-700"
                            onClick={() => setProductToRemove(sp.product_id)}
                            title="Remove from storefront"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-12">
              <Package className="h-12 w-12 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500 mb-4">
                {searchQuery
                  ? "No products match your search"
                  : "No products in this storefront"}
              </p>
              {!searchQuery && (
                <Button onClick={() => setIsAddDialogOpen(true)}>
                  <Plus className="h-4 w-4 mr-2" />
                  Add Your First Product
                </Button>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add Products Dialog */}
      <Dialog open={isAddDialogOpen} onOpenChange={handleDialogOpenChange}>
        <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col gap-4 p-6 bg-white">
          <DialogHeader>
            <DialogTitle>Add Products to Storefront</DialogTitle>
            <DialogDescription>
              Select one or more catalog products to add to{" "}
              {storefront?.name || "this storefront"}.
            </DialogDescription>
          </DialogHeader>

          {bulkAddMutation.isError && (
            <Alert variant="destructive">
              <AlertDescription>
                {bulkAddMutation.error instanceof Error
                  ? bulkAddMutation.error.message
                  : "Failed to add selected products"}
              </AlertDescription>
            </Alert>
          )}

          {/* Search & Type Filter */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Search by product name or SKU..."
                value={dialogSearch}
                onChange={(e) => setDialogSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <div className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5 shrink-0">
              {(["all", "simple", "variable"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setDialogTypeFilter(t)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize transition-colors ${
                    dialogTypeFilter === t
                      ? "bg-white text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* Selection Toolbar (borderless inline controls) */}
          {availableProducts.length > 0 && (
            <div className="flex items-center justify-between px-1 py-1 text-xs">
              <label className="flex items-center gap-2.5 font-medium text-foreground cursor-pointer select-none">
                <Checkbox
                  checked={allFilteredSelected}
                  onCheckedChange={toggleSelectAllFiltered}
                  disabled={filteredAvailableProducts.length === 0}
                />
                <span>
                  {allFilteredSelected ? "Deselect all" : "Select all"} (
                  {filteredAvailableProducts.length})
                </span>
              </label>

              <div className="flex items-center gap-2.5">
                {selectedProductIds.size > 0 && (
                  <>
                    <Badge variant="secondary">
                      {selectedProductIds.size} selected
                    </Badge>
                    <button
                      type="button"
                      onClick={() => setSelectedProductIds(new Set())}
                      className="text-xs text-muted-foreground hover:text-foreground underline"
                    >
                      Clear
                    </button>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Product List */}
          <div className="flex-1 min-h-0 overflow-y-auto space-y-2.5 pr-1">
            {isLoadingAllProducts ? (
              <div className="flex items-center justify-center py-10">
                <Loader2 className="h-6 w-6 animate-spin text-gray-500" />
              </div>
            ) : availableProducts.length === 0 ? (
              <div className="text-center py-10 text-sm text-gray-500">
                All catalog products are already in this storefront.
              </div>
            ) : filteredAvailableProducts.length === 0 ? (
              <div className="text-center py-10 text-sm text-gray-500">
                No available products match your search.
              </div>
            ) : (
              filteredAvailableProducts.map((product) => {
                const isSelected = selectedProductIds.has(product.id);
                const thumbUrl =
                  product.main_image_url ||
                  product.variants?.[0]?.main_image_url ||
                  product.variants?.[0]?.image_urls?.[0];

                return (
                  <div
                    key={product.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => toggleProductSelection(product.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        toggleProductSelection(product.id);
                      }
                    }}
                    className={`flex items-center gap-3 p-3 rounded-lg border transition-colors cursor-pointer ${
                      isSelected
                        ? "border-primary bg-blue-50/60"
                        : "border-border hover:bg-gray-50"
                    }`}
                  >
                    <span onClick={(e) => e.stopPropagation()}>
                      <Checkbox
                        checked={isSelected}
                        onCheckedChange={() => toggleProductSelection(product.id)}
                        aria-label={`Select ${product.name}`}
                      />
                    </span>

                    <div className="h-10 w-10 rounded-md border border-border bg-gray-100 overflow-hidden shrink-0 flex items-center justify-center">
                      {thumbUrl ? (
                        <img
                          src={thumbUrl}
                          alt={product.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <Package className="h-4 w-4 text-gray-400" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm truncate">
                          {product.name}
                        </span>
                        <Badge variant="outline" className="text-[10px] capitalize">
                          {product.type}
                        </Badge>
                      </div>
                      <div className="text-xs text-gray-500 mt-0.5 truncate">
                        {product.type === "simple"
                          ? `SKU: ${product.sku || "N/A"} • ₦${(product.base_price ?? 0).toLocaleString()}`
                          : `${product.variants?.length || 0} variants`}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <DialogFooter className="flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-t pt-4">
            <div className="flex items-center gap-2">
              <Switch
                id="bulk-add-visible"
                checked={initialVisible}
                onCheckedChange={setInitialVisible}
              />
              <Label
                htmlFor="bulk-add-visible"
                className="text-xs text-muted-foreground cursor-pointer"
              >
                Make visible on storefront immediately
              </Label>
            </div>

            <div className="flex items-center gap-2 justify-end">
              <Button
                variant="outline"
                onClick={() => handleDialogOpenChange(false)}
                disabled={bulkAddMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={handleBulkAdd}
                loading={bulkAddMutation.isPending}
                disabled={
                  selectedProductIds.size === 0 || bulkAddMutation.isPending
                }
              >
                <Plus className="h-4 w-4" />
                Add{" "}
                {selectedProductIds.size > 0
                  ? `${selectedProductIds.size} Product${selectedProductIds.size === 1 ? "" : "s"}`
                  : "Selected"}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Remove Confirmation Dialog */}
      <AlertDialog
        open={!!productToRemove}
        onOpenChange={() => setProductToRemove(null)}
      >
        <AlertDialogContent className="bg-white">
          <AlertDialogHeader>
            <AlertDialogTitle>Remove Product?</AlertDialogTitle>
            <AlertDialogDescription>
              This will remove the product from this storefront. The product
              itself will not be deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleRemoveProduct}
              className="bg-red-600 hover:bg-red-700"
            >
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
