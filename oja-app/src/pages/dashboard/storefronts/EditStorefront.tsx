import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router-dom";
import {
  Button,
  Input,
  Label,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Alert,
  AlertDescription,
  Textarea,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  toast,
  Separator,
} from "@oja/ui";
import {
  Loader2,
  ArrowLeft,
  Info,
  Rocket,
  Globe,
  CheckCircle2,
  Circle,
  Copy,
  ExternalLink,
  Upload,
  Link2,
  HardDrive,
} from "lucide-react";
import { uploadImageToCloudinary } from "@/lib/cloudinaryUpload";
import { UpdateStorefrontMutationFn } from "@/api/storefronts/updateStorefront";
import { fetchStorefront } from "@/api/storefronts/fetchStorefront";
import type { UpdateStorefrontRequest } from "@/requests/storefront";
import type { Storefront, StorefrontStatus } from "@/types/storefront";
import { AppHref } from "@/routes/constants";
import { AppLoader } from "@/components/loaders/AppLoader";
import { StorefrontPaymentsForm } from "@/components/storefronts/StorefrontPaymentsForm";
import { FeatureGate } from "@/components/billing/FeatureGate";
import { useEntitlements } from "@/hooks/useEntitlements";

const SEO_MAX_TITLE = 60;
const SEO_MAX_DESCRIPTION = 160;

export default function EditStorefront() {
  const { storeId } = useParams<{ storeId: string }>();
  const navigate = useNavigate();

  const { data: storefront, isLoading: isLoadingStorefront } = useQuery({
    queryKey: ["storefronts", storeId!],
    queryFn: fetchStorefront,
    enabled: !!storeId,
  });

  if (isLoadingStorefront) {
    return (
      <div className="flex items-center justify-center h-64">
        <AppLoader text={"Loading storefronts"} />
      </div>
    );
  }

  if (!storefront) {
    return (
      <div className="max-w-2xl mx-auto py-8 px-4 text-center">
        <Alert variant="destructive">
          <AlertDescription>Storefront not found</AlertDescription>
        </Alert>
        <Button
          variant="outline"
          onClick={() => navigate(AppHref.storefrontsRoute)}
          className="mt-4"
        >
          <ArrowLeft className="h-4 w-4 mr-2" /> Back to Storefronts
        </Button>
      </div>
    );
  }

  return (
    <EditStorefrontForm
      key={`${storefront.id}-${storefront.slug_updated_at}`}
      storefront={storefront}
    />
  );
}


function SeoImageField({
  id,
  label,
  value,
  placeholder,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  placeholder: string;
  disabled?: boolean;
  onChange: (value: string) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [mode, setMode] = useState<"url" | "upload">("url");

  const handleFile = async (file?: File | null) => {
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadImageToCloudinary(file);
      onChange(url);
      toast.success("Image uploaded");
    } catch (err) {
      toast.error("Image upload failed", {
        description: err instanceof Error ? err.message : "Please try again.",
      });
    } finally {
      setUploading(false);
    }
  };

  const googleDriveEnabled =
    import.meta.env.VITE_ENABLE_GOOGLE_DRIVE_PICKER === "true";
  const googleDriveConfigured =
    Boolean(import.meta.env.VITE_GOOGLE_DRIVE_CLIENT_ID) &&
    Boolean(import.meta.env.VITE_GOOGLE_API_KEY);

  const pickFromGoogleDrive = async () => {
    const clientId = (import.meta.env.VITE_GOOGLE_DRIVE_CLIENT_ID ?? "").trim();
    const apiKey = (import.meta.env.VITE_GOOGLE_API_KEY ?? "").trim();
    const appId = clientId.split("-")[0]?.trim();
    if (!clientId || !apiKey) {
      toast.error("Google Drive is not configured", {
        description:
          "Set VITE_GOOGLE_DRIVE_CLIENT_ID (OAuth client ID) and VITE_GOOGLE_API_KEY (Google API key with Picker/Drive API enabled) in your app env.",
      });
      return;
    }

    interface LoadedScriptElement extends HTMLScriptElement {
      _loaded?: boolean;
    }

    interface GoogleTokenResponse {
      access_token?: string;
    }

    interface GooglePickerDoc {
      url?: string;
      embedUrl?: string;
      thumbnailUrl?: string;
    }

    interface GooglePickerCallbackData {
      action?: string;
      docs?: GooglePickerDoc[];
    }

    interface GooglePickerDocsView {
      setIncludeFolders: (include: boolean) => GooglePickerDocsView;
      setMimeTypes: (mimeTypes: string) => GooglePickerDocsView;
    }

    interface GooglePickerBuilder {
      addView: (view: GooglePickerDocsView) => GooglePickerBuilder;
      setOAuthToken: (token: string) => GooglePickerBuilder;
      setDeveloperKey: (key: string) => GooglePickerBuilder;
      setAppId: (appId: string) => GooglePickerBuilder;
      setOrigin: (origin: string) => GooglePickerBuilder;
      setCallback: (cb: (data: GooglePickerCallbackData) => void) => GooglePickerBuilder;
      build: () => { setVisible: (visible: boolean) => void };
    }

    interface GoogleApiWindow extends Window {
      gapi: {
        load: (api: string, callback: () => void) => void;
      };
      google: {
        accounts: {
          oauth2: {
            initTokenClient: (config: {
              client_id: string;
              scope: string;
              callback: (tokenResponse: GoogleTokenResponse) => void;
            }) => { requestAccessToken: (opts: { prompt: string }) => void };
          };
        };
        picker: {
          DocsView: new () => GooglePickerDocsView;
          PickerBuilder: new () => GooglePickerBuilder;
          Action: { PICKED: string };
        };
      };
    }

    // Load Google APIs on demand.
    const loadScript = (src: string) =>
      new Promise<void>((resolve, reject) => {
        const existing = document.querySelector(`script[src="${src}"]`) as LoadedScriptElement | null;
        if (existing) {
          if (existing._loaded) return resolve();
          existing.addEventListener("load", () => resolve());
          existing.addEventListener("error", () => reject(new Error("Failed to load Google API")));
          return;
        }
        const s = document.createElement("script") as LoadedScriptElement;
        s.src = src;
        s.async = true;
        s.defer = true;
        s.onload = () => {
          s._loaded = true;
          resolve();
        };
        s.onerror = () => reject(new Error("Failed to load Google API"));
        document.body.appendChild(s);
      });

    try {
      await Promise.all([
        loadScript("https://apis.google.com/js/api.js"),
        loadScript("https://accounts.google.com/gsi/client"),
      ]);

      const gWin = window as unknown as GoogleApiWindow;
      await new Promise<void>((resolve) => gWin.gapi.load("picker", resolve));

      const tokenClient = gWin.google.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope: "https://www.googleapis.com/auth/drive.readonly",
        callback: (tokenResponse: GoogleTokenResponse) => {
          const accessToken = tokenResponse?.access_token;
          if (!accessToken) {
            toast.error("Google Drive authorization failed");
            return;
          }
          const view = new gWin.google.picker.DocsView()
            .setIncludeFolders(false)
            .setMimeTypes("image/png,image/jpeg,image/jpg,image/webp,image/gif,image/svg+xml");
          const pickerBuilder = new gWin.google.picker.PickerBuilder()
            .addView(view)
            .setOAuthToken(accessToken)
            .setDeveloperKey(apiKey)
            .setOrigin(window.location.origin);
          if (appId && /^\d+$/.test(appId)) {
            pickerBuilder.setAppId(appId);
          }
          const picker = pickerBuilder
            .setCallback((data: GooglePickerCallbackData) => {
              if (data.action === gWin.google.picker.Action.PICKED) {
                const doc = data.docs?.[0];
                // Prefer a direct content link; fall back to url/thumb.
                const url = doc?.url || doc?.embedUrl || doc?.thumbnailUrl;
                if (url) {
                  onChange(url);
                  toast.success("Image selected from Google Drive");
                } else {
                  toast.error("Could not read the selected file URL");
                }
              }
            })
            .build();
          picker.setVisible(true);
        },
      });
      tokenClient.requestAccessToken({ prompt: "consent" });
    } catch (err) {
      toast.error("Could not open Google Drive picker", {
        description: err instanceof Error ? err.message : "Please try again.",
      });
    }
  };

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant={mode === "url" ? "default" : "outline"}
          size="sm"
          onClick={() => setMode("url")}
          disabled={disabled || uploading}
        >
          <Link2 className="h-4 w-4 mr-1" /> Link
        </Button>
        <Button
          type="button"
          variant={mode === "upload" ? "default" : "outline"}
          size="sm"
          onClick={() => setMode("upload")}
          disabled={disabled || uploading}
        >
          <Upload className="h-4 w-4 mr-1" /> Upload
        </Button>
        {googleDriveEnabled && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void pickFromGoogleDrive()}
            disabled={disabled || uploading || !googleDriveConfigured}
            title={
              googleDriveConfigured
                ? "Pick an image from Google Drive"
                : "Configure VITE_GOOGLE_DRIVE_CLIENT_ID and VITE_GOOGLE_API_KEY to enable"
            }
          >
            <HardDrive className="h-4 w-4 mr-1" /> Google Drive
          </Button>
        )}
      </div>

      {mode === "url" ? (
        <Input
          id={id}
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled || uploading}
        />
      ) : (
        <div className="flex items-center gap-3">
          <Input
            id={id}
            type="file"
            accept="image/*"
            onChange={(e) => void handleFile(e.target.files?.[0])}
            disabled={disabled || uploading}
          />
          {uploading && (
            <span className="text-xs text-gray-500 flex items-center gap-1">
              <Loader2 className="h-3 w-3 animate-spin" /> Uploading…
            </span>
          )}
        </div>
      )}

      {value ? (
        <div className="flex items-center gap-3">
          <img
            src={value}
            alt={label}
            className="h-14 w-14 rounded border object-cover bg-gray-50"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).style.display = "none";
            }}
          />
          <p className="text-xs text-gray-500 break-all line-clamp-2 flex-1">{value}</p>
          <Button type="button" variant="ghost" size="sm" onClick={() => onChange("")} disabled={disabled || uploading}>
            Remove
          </Button>
        </div>
      ) : (
        <p className="text-xs text-gray-500">Provide an image URL, upload from your device, or pick from Google Drive.</p>
      )}
    </div>
  );
}
function EditStorefrontForm({ storefront }: { storefront: Storefront }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasFeature } = useEntitlements();
  const canCustomDomain = hasFeature("custom_domains");

  const [formData, setFormData] = useState<UpdateStorefrontRequest>({
    name: storefront.name,
    slug: storefront.slug,
    domain: storefront.domain || "",
    status: (storefront.status === "active"
      ? "active"
      : "inactive") as StorefrontStatus,
    meta_title: storefront.meta_title || "",
    meta_description: storefront.meta_description || "",
    og_image: storefront.og_image || "",
    favicon: storefront.favicon || "",
  });

  const [tab, setTab] = useState("general");

  const initialSnapshot = useMemo(
    () => JSON.stringify(formData),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const isDirty = initialSnapshot !== JSON.stringify(formData);

  const [errors, setErrors] = useState<
    Partial<Record<keyof typeof formData, string>>
  >({});

  const cooldownDays = 30;
  const lastUpdated = useMemo(() => {
    if (!storefront.slug_updated_at) return null;
    return new Date(storefront.slug_updated_at);
  }, [storefront.slug_updated_at]);
  const canChangeSlug = useMemo(() => {
    if (!lastUpdated) return true;
    const diffTime = Math.abs(new Date().getTime() - lastUpdated.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays >= cooldownDays;
  }, [lastUpdated]);

  const daysRemaining = lastUpdated
    ? Math.max(
        0,
        cooldownDays -
          Math.ceil(
            (new Date().getTime() - lastUpdated.getTime()) /
              (1000 * 60 * 60 * 24),
          ),
      )
    : 0;

  const updateStorefrontMutation = useMutation({
    mutationFn: UpdateStorefrontMutationFn,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["storefronts"] });
      toast.success("Storefront updated");
      navigate(AppHref.storefrontsRoute);
    },
    onError: (err) =>
      toast.error("Could not save changes", { description: err.message }),
  });

  const handleFieldChange = (field: keyof typeof formData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const validateForm = () => {
    const newErrors: Partial<Record<keyof typeof formData, string>> = {};
    if (!formData.name.trim()) newErrors.name = "Storefront name is required";
    if (!formData.slug?.trim()) newErrors.slug = "Slug is required";
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;
    updateStorefrontMutation.mutate({
      storefrontId: storefront.id,
      storefrontUpdate: formData,
    });
  };

  return (
    <div className="mx-auto max-w-2xl py-8 px-4">
      <Button
        variant="ghost"
        onClick={() => navigate(AppHref.storefrontsRoute)}
        className="mb-4"
      >
        <ArrowLeft className="h-4 w-4 mr-2" /> Back
      </Button>
      <h1 className="text-3xl font-bold mb-1">Edit Storefront</h1>
      <p className="text-gray-600 mb-6">{storefront.name}</p>

      <Card>
        <CardHeader className="space-y-4">
          <div>
            <CardTitle>Storefront settings</CardTitle>
            <CardDescription>
              General details and search-engine configuration.
            </CardDescription>
          </div>
          <Tabs value={tab} onValueChange={setTab}>
            <TabsList className="w-full justify-start">
              <TabsTrigger value="general" className="flex-1">
                General
              </TabsTrigger>
              <TabsTrigger value="seo" className="flex-1">
                SEO &amp; Sharing
              </TabsTrigger>
              <TabsTrigger value="payments" className="flex-1">
                Payments
              </TabsTrigger>
            </TabsList>
          </Tabs>
          <div className="pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => navigate("/channels")}
            >
              Customize Order &amp; Status Emails
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {tab === "payments" ? (
            <FeatureGate feature="paystack_subaccounts">
              <StorefrontPaymentsForm storefront={storefront} />
            </FeatureGate>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6">
            <Tabs value={tab} onValueChange={setTab}>
              <TabsContent value="general" className="space-y-6">
                <div className="space-y-2">
                  <Label htmlFor="name">Name</Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) => handleFieldChange("name", e.target.value)}
                    disabled={updateStorefrontMutation.isPending}
                  />
                  {errors.name && (
                    <p className="text-sm text-red-500">{errors.name}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="slug">Storefront Slug</Label>
                  <Input
                    id="slug"
                    value={formData.slug}
                    disabled={!canChangeSlug || updateStorefrontMutation.isPending}
                    onChange={(e) =>
                      handleFieldChange(
                        "slug",
                        e.target.value.toLowerCase().replace(/\s+/g, "-"),
                      )
                    }
                    className={!canChangeSlug ? "bg-gray-50 opacity-70" : ""}
                  />
                  {!canChangeSlug ? (
                    <div className="flex items-center gap-2 mt-2 text-amber-600 bg-amber-50 p-2 rounded text-xs">
                      <Info className="h-3 w-3" />
                      <span>
                        The slug was recently changed. You can change it again in{" "}
                        <b>{daysRemaining} days</b>.
                      </span>
                    </div>
                  ) : (
                    <p className="text-xs text-gray-500">
                      Slugs can be changed once every 30 days.
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="domain">Custom Domain (optional)</Label>
                  <Input
                    id="domain"
                    value={formData.domain}
                    onChange={(e) => handleFieldChange("domain", e.target.value)}
                    className={errors.domain ? "border-red-500" : ""}
                    disabled={!canCustomDomain || updateStorefrontMutation.isPending}
                  />
                  {!canCustomDomain && (
                    <FeatureGate feature="custom_domains" mode="inline">
                      <></>
                    </FeatureGate>
                  )}
                  {errors.domain && (
                    <p className="text-sm text-red-500">{errors.domain}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="status">Status</Label>
                  <Select
                    value={formData.status}
                    onValueChange={(v) => handleFieldChange("status", v)}
                    disabled={updateStorefrontMutation.isPending}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-white">
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="inactive">Inactive</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </TabsContent>

              <TabsContent value="seo" className="space-y-6">
                <FeatureGate feature="custom_seo">
                <div className="flex items-start gap-2 rounded-lg bg-blue-50 p-3 text-sm text-blue-700">
                  <Rocket className="mt-0.5 h-4 w-4 shrink-0" />
                  <p>
                    These fields power how your store appears in search engines
                    and when shared on social media.
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="meta_title">Meta Title</Label>
                  <Input
                    id="meta_title"
                    value={formData.meta_title}
                    maxLength={SEO_MAX_TITLE}
                    onChange={(e) =>
                      handleFieldChange("meta_title", e.target.value)
                    }
                    disabled={updateStorefrontMutation.isPending}
                  />
                  <p className="text-xs text-gray-500">
                    {formData.meta_title?.length ?? 0}/{SEO_MAX_TITLE} characters
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="meta_description">Meta Description</Label>
                  <Textarea
                    id="meta_description"
                    value={formData.meta_description}
                    rows={3}
                    maxLength={SEO_MAX_DESCRIPTION}
                    onChange={(e) =>
                      handleFieldChange("meta_description", e.target.value)
                    }
                    disabled={updateStorefrontMutation.isPending}
                  />
                  <p className="text-xs text-gray-500">
                    {formData.meta_description?.length ?? 0}/{SEO_MAX_DESCRIPTION}{" "}
                    characters
                  </p>
                </div>

                <SeoImageField
                  id="og_image"
                  label="Social Preview Image"
                  value={formData.og_image || ""}
                  placeholder="https://… (used for OG and Twitter cards)"
                  disabled={updateStorefrontMutation.isPending}
                  onChange={(v) => handleFieldChange("og_image", v)}
                />

                <SeoImageField
                  id="favicon"
                  label="Favicon"
                  value={formData.favicon || ""}
                  placeholder="https://… (browser tab icon)"
                  disabled={updateStorefrontMutation.isPending}
                  onChange={(v) => handleFieldChange("favicon", v)}
                />

                <Separator />

                {/* SEO Readiness Checklist */}
                <div className="space-y-2.5">
                  <div className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                    SEO Readiness
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(
                      [
                        ["Meta Title", Boolean(formData.meta_title?.trim())],
                        [
                          "Meta Description",
                          Boolean(formData.meta_description?.trim()),
                        ],
                        ["Social Image", Boolean(formData.og_image?.trim())],
                        ["Favicon", Boolean(formData.favicon?.trim())],
                      ] as const
                    ).map(([label, ready]) => (
                      <div
                        key={label}
                        className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs ${
                          ready
                            ? "border-emerald-200 bg-emerald-50/60 text-emerald-800"
                            : "border-gray-200 bg-gray-50 text-gray-500"
                        }`}
                      >
                        {ready ? (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        ) : (
                          <Circle className="h-3.5 w-3.5 shrink-0 text-gray-300" />
                        )}
                        <span className="truncate font-medium">{label}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Live Search & Social Previews */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <div className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                      Google Search Preview
                    </div>
                    <div className="rounded-lg border border-gray-200 bg-white p-4 space-y-1.5">
                      <div className="flex items-center gap-2 text-xs text-gray-600">
                        {formData.favicon ? (
                          <img
                            src={formData.favicon}
                            alt=""
                            className="h-4 w-4 rounded-sm object-cover"
                          />
                        ) : (
                          <Globe className="h-4 w-4 text-gray-400" />
                        )}
                        <span className="truncate">
                          {storefront.domain ||
                            `https://storefront.oja/${storefront.slug}`}
                        </span>
                      </div>
                      <div className="text-base font-medium text-[#1a0dab] leading-snug line-clamp-1">
                        {formData.meta_title?.trim() ||
                          `${formData.name || storefront.name} — Online Store`}
                      </div>
                      <p className="text-xs text-gray-600 leading-relaxed line-clamp-2">
                        {formData.meta_description?.trim() ||
                          `Browse products and shop online at ${formData.name || storefront.name}.`}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                      Social Share Card (Open Graph)
                    </div>
                    <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
                      {formData.og_image ? (
                        <img
                          src={formData.og_image}
                          alt="Social preview"
                          className="h-28 w-full object-cover border-b border-gray-100"
                        />
                      ) : (
                        <div className="flex h-20 items-center justify-center border-b border-gray-100 bg-gray-50 text-xs text-gray-400">
                          No social preview image configured
                        </div>
                      )}
                      <div className="p-3 space-y-1">
                        <div className="text-[10px] uppercase tracking-wider text-gray-400">
                          {storefront.slug}
                        </div>
                        <div className="text-xs font-semibold text-gray-900 line-clamp-1">
                          {formData.meta_title?.trim() ||
                            formData.name ||
                            storefront.name}
                        </div>
                        <p className="text-[11px] text-gray-500 line-clamp-1">
                          {formData.meta_description?.trim() ||
                            "Shop products online."}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Sitemap & Robots Endpoints */}
                <div className="space-y-2.5 rounded-lg border border-gray-200 bg-gray-50/60 p-3.5">
                  <div className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                    Crawler Endpoints
                  </div>
                  {(["sitemap.xml", "robots.txt"] as const).map((file) => {
                    const apiBase = (
                      import.meta.env.VITE_API_URL || "http://localhost:8000"
                    ).replace(/\/+$/, "");
                    const endpointUrl = `${apiBase}/storefronts/resolve/${storefront.slug}/${file}`;
                    return (
                      <div
                        key={file}
                        className="flex items-center justify-between gap-2 rounded-md border border-gray-200 bg-white px-2.5 py-1.5"
                      >
                        <div className="min-w-0 flex-1">
                          <span className="text-[11px] font-semibold text-gray-700 mr-2">
                            {file}
                          </span>
                          <span className="text-[11px] font-mono text-gray-500 truncate inline-block max-w-full align-bottom">
                            {endpointUrl}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <Button
                            type="button"
                            variant="ghost"
                            size="xs"
                            onClick={() => {
                              void navigator.clipboard.writeText(endpointUrl);
                              toast.success(`Copied ${file} URL`);
                            }}
                            title={`Copy ${file} URL`}
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="xs"
                            onClick={() => window.open(endpointUrl, "_blank")}
                            title={`Open ${file}`}
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
                </FeatureGate>
              </TabsContent>
            </Tabs>

            <Separator />

            <div className="flex items-center justify-between gap-4 pt-2">
              <p className="text-xs text-gray-400">
                {isDirty ? (
                  <span className="font-medium text-amber-600">
                    <span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-amber-500 align-middle" />
                    Unsaved changes
                  </span>
                ) : (
                  "All changes saved"
                )}
              </p>
              <div className="flex gap-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => navigate(AppHref.storefrontsRoute)}
                  className="hover:cursor-pointer"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={!isDirty || updateStorefrontMutation.isPending}
                  className="hover:cursor-pointer"
                >
                  {updateStorefrontMutation.isPending && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  Save changes
                </Button>
              </div>
            </div>
          </form>
            )}
        </CardContent>
      </Card>
    </div>
  );
}