import { useState } from "react";
import {
  Upload,
  Plus,
  Trash2,
  Eye,
  EyeOff,
  ChevronDown,
  ChevronRight,
  X,
} from "lucide-react";
import {
  Button,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
  Textarea,
  cn,
  toast,
} from "@oja/ui";
import {
  NODE_TYPE_LABELS,
  type CanvasNode,
  type NodeStyle,
  type ThemeTokens,
} from "@oja/storefront-renderer";
import { uploadImageToCloudinary } from "@/lib/cloudinaryUpload";

interface InspectorPanelProps {
  selectedNode: CanvasNode;
  nodePath: CanvasNode[];
  theme: ThemeTokens;
  onSelectNodeId: (nodeId: string) => void;
  onUpdateNodeStyle: (updates: Partial<NodeStyle>) => void;
  onUpdateNodeProps: (updates: Record<string, unknown>) => void;
  onRenameNode: (name: string) => void;
  onToggleHidden: () => void;
  onClose: () => void;
}

export function InspectorPanel({
  selectedNode,
  nodePath,
  theme,
  onSelectNodeId,
  onUpdateNodeStyle,
  onUpdateNodeProps,
  onRenameNode,
  onToggleHidden,
  onClose,
}: InspectorPanelProps) {
  const [uploadingImg, setUploadingImg] = useState(false);

  const handleUploadImageProp = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    try {
      const url = await uploadImageToCloudinary(file);
      onUpdateNodeProps({ src: url });
      toast.success("Image uploaded");
    } catch {
      toast.error("Image upload failed");
    } finally {
      setUploadingImg(false);
    }
  };

  return (
    <aside className="w-72 shrink-0 border-l border-zinc-200 bg-white flex flex-col h-full overflow-hidden">
      {/* Header + Breadcrumb Trail */}
      <div className="border-b border-zinc-200 bg-zinc-50/70 px-3 py-2 space-y-1.5 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-blue-600">
            {NODE_TYPE_LABELS[selectedNode.type]}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleHidden}
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-zinc-500 hover:bg-zinc-200/60 hover:text-zinc-900"
            >
              {selectedNode.hidden ? (
                <>
                  <EyeOff className="h-3 w-3" /> Hidden
                </>
              ) : (
                <>
                  <Eye className="h-3 w-3" /> Visible
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              title="Close inspector (Esc)"
              className="rounded-md p-1 text-zinc-400 hover:bg-zinc-200/60 hover:text-zinc-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {nodePath.length > 0 && (
          <div className="flex items-center flex-wrap gap-0.5 text-[10px] text-zinc-500">
            {nodePath.map((crumb, idx) => {
              const isLast = idx === nodePath.length - 1;
              return (
                <span key={crumb.id} className="inline-flex items-center gap-0.5">
                  {idx > 0 && <ChevronRight className="h-2.5 w-2.5 text-zinc-300" />}
                  <button
                    type="button"
                    onClick={() => onSelectNodeId(crumb.id)}
                    className={cn(
                      "rounded px-1 py-0.5 truncate max-w-[90px] transition-colors",
                      isLast
                        ? "font-semibold text-zinc-900"
                        : "hover:bg-zinc-200/70 hover:text-zinc-900",
                    )}
                    title={crumb.name}
                  >
                    {crumb.name}
                  </button>
                </span>
              );
            })}
          </div>
        )}
      </div>

      {/* Block Controls */}
      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        <Input
          value={selectedNode.name}
          onChange={(e) => onRenameNode(e.target.value)}
          aria-label="Block name"
          className="h-8 text-xs font-medium"
        />

        <SectionGroup title="Content" defaultOpen>
          <PropsEditor
            node={selectedNode}
            onUpdateProps={onUpdateNodeProps}
            onUploadImage={handleUploadImageProp}
            uploadingImg={uploadingImg}
          />
        </SectionGroup>

        <SectionGroup title="Appearance" defaultOpen>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Background">
              <Input
                type="color"
                value={selectedNode.style.backgroundColor || "#ffffff"}
                onChange={(e) =>
                  onUpdateNodeStyle({ backgroundColor: e.target.value })
                }
                className="h-8 p-1 cursor-pointer"
              />
            </Field>
            <Field label="Text Color">
              <Input
                type="color"
                value={selectedNode.style.color || theme.colors.text}
                onChange={(e) => onUpdateNodeStyle({ color: e.target.value })}
                className="h-8 p-1 cursor-pointer"
              />
            </Field>
          </div>

          <Field label="Text Alignment">
            <div className="grid grid-cols-3 gap-1 rounded-md bg-zinc-100 p-0.5">
              {(["left", "center", "right"] as const).map((align) => (
                <button
                  key={align}
                  type="button"
                  onClick={() => onUpdateNodeStyle({ textAlign: align })}
                  className={cn(
                    "rounded py-1 text-[11px] font-medium capitalize transition-colors",
                    (selectedNode.style.textAlign ?? "left") === align
                      ? "bg-white text-zinc-900 shadow-xs"
                      : "text-zinc-500 hover:text-zinc-900",
                  )}
                >
                  {align}
                </button>
              ))}
            </div>
          </Field>

          <div className="grid grid-cols-2 gap-2">
            <Field label="Padding">
              <Select
                value={selectedNode.style.paddingTop ?? "0px"}
                onValueChange={(val) =>
                  onUpdateNodeStyle({
                    paddingTop: val,
                    paddingBottom: val,
                    paddingLeft: val === "0px" ? "0px" : "24px",
                    paddingRight: val === "0px" ? "0px" : "24px",
                  })
                }
              >
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-white">
                  <SelectItem value="0px">None</SelectItem>
                  <SelectItem value="16px">Compact</SelectItem>
                  <SelectItem value="36px">Normal</SelectItem>
                  <SelectItem value="72px">Spacious</SelectItem>
                </SelectContent>
              </Select>
            </Field>

            <Field label="Corner Radius">
              <Select
                value={selectedNode.style.borderRadius ?? "inherit"}
                onValueChange={(val) =>
                  onUpdateNodeStyle({
                    borderRadius: val === "inherit" ? undefined : val,
                  })
                }
              >
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-white">
                  <SelectItem value="inherit">Default</SelectItem>
                  <SelectItem value="0px">None</SelectItem>
                  <SelectItem value="6px">Small</SelectItem>
                  <SelectItem value="12px">Medium</SelectItem>
                  <SelectItem value="24px">Large</SelectItem>
                </SelectContent>
              </Select>
            </Field>
          </div>

          <Field label="Max Width">
            <Select
              value={selectedNode.style.maxWidth ?? "none"}
              onValueChange={(val) =>
                onUpdateNodeStyle({
                  maxWidth: val === "none" ? undefined : val,
                  marginLeft: val === "none" ? undefined : "auto",
                  marginRight: val === "none" ? undefined : "auto",
                })
              }
            >
              <SelectTrigger className="h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-white">
                <SelectItem value="none">Full Width</SelectItem>
                <SelectItem value="1280px">Wide (1280px)</SelectItem>
                <SelectItem value="960px">Medium (960px)</SelectItem>
                <SelectItem value="720px">Narrow (720px)</SelectItem>
              </SelectContent>
            </Select>
          </Field>
        </SectionGroup>
      </div>
    </aside>
  );
}

function PropsEditor({
  node,
  onUpdateProps,
  onUploadImage,
  uploadingImg,
}: {
  node: CanvasNode;
  onUpdateProps: (updates: Record<string, unknown>) => void;
  onUploadImage: (e: React.ChangeEvent<HTMLInputElement>) => void;
  uploadingImg: boolean;
}) {
  switch (node.type) {
    case "heading":
      return (
        <div className="space-y-2.5">
          <Field label="Heading Text">
            <Input
              value={String(node.props.text ?? "")}
              onChange={(e) => onUpdateProps({ text: e.target.value })}
              className="h-8 text-xs"
            />
          </Field>
          <Field label="Level">
            <Select
              value={String(node.props.level ?? "h2")}
              onValueChange={(v) => onUpdateProps({ level: v })}
            >
              <SelectTrigger className="h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-white">
                <SelectItem value="h1">H1 (Display)</SelectItem>
                <SelectItem value="h2">H2 (Section)</SelectItem>
                <SelectItem value="h3">H3 (Subhead)</SelectItem>
                <SelectItem value="h4">H4 (Small)</SelectItem>
              </SelectContent>
            </Select>
          </Field>
        </div>
      );

    case "text":
    case "badge":
      return (
        <Field label="Text">
          <Textarea
            rows={3}
            value={String(node.props.text ?? "")}
            onChange={(e) => onUpdateProps({ text: e.target.value })}
            className="text-xs"
          />
        </Field>
      );

    case "button":
      return (
        <div className="space-y-2.5">
          <Field label="Label">
            <Input
              value={String(node.props.label ?? "Button")}
              onChange={(e) => onUpdateProps({ label: e.target.value })}
              className="h-8 text-xs"
            />
          </Field>
          <Field label="Link Path">
            <Input
              value={String(node.props.href ?? "/products")}
              onChange={(e) => onUpdateProps({ href: e.target.value })}
              placeholder="/products or /about"
              className="h-8 text-xs"
            />
          </Field>
          <Field label="Variant">
            <Select
              value={String(node.props.variant ?? "primary")}
              onValueChange={(v) => onUpdateProps({ variant: v })}
            >
              <SelectTrigger className="h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-white">
                <SelectItem value="primary">Primary</SelectItem>
                <SelectItem value="secondary">Secondary</SelectItem>
                <SelectItem value="outline">Outline</SelectItem>
              </SelectContent>
            </Select>
          </Field>
        </div>
      );

    case "image":
      return (
        <div className="space-y-2.5">
          <Field label="Image URL">
            <div className="flex gap-1.5">
              <Input
                value={String(node.props.src ?? "")}
                onChange={(e) => onUpdateProps({ src: e.target.value })}
                className="flex-1 h-8 text-xs"
              />
              <label className="cursor-pointer">
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={onUploadImage}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  disabled={uploadingImg}
                  asChild
                >
                  <span>
                    <Upload className="h-3.5 w-3.5" />
                  </span>
                </Button>
              </label>
            </div>
          </Field>
          <Field label="Alt Text">
            <Input
              value={String(node.props.alt ?? "")}
              onChange={(e) => onUpdateProps({ alt: e.target.value })}
              className="h-8 text-xs"
            />
          </Field>
        </div>
      );

    case "navbar": {
      const links = Array.isArray(node.props.links)
        ? (node.props.links as Array<{ label: string; href: string }>)
        : [];
      return (
        <div className="space-y-3">
          <Field label="Brand Wordmark">
            <Input
              value={String(node.props.brandName ?? "")}
              onChange={(e) => onUpdateProps({ brandName: e.target.value })}
              className="h-8 text-xs"
            />
          </Field>
          <ToggleRow
            label="Sticky Header"
            checked={Boolean(node.props.sticky ?? true)}
            onChange={(v) => onUpdateProps({ sticky: v })}
          />
          <ToggleRow
            label="Show Cart Button"
            checked={Boolean(node.props.showCart ?? true)}
            onChange={(v) => onUpdateProps({ showCart: v })}
          />
          <ToggleRow
            label="Show Account Button"
            checked={Boolean(node.props.showAccount ?? true)}
            onChange={(v) => onUpdateProps({ showAccount: v })}
          />
          <div className="space-y-2 border-t pt-2.5">
            <div className="flex items-center justify-between">
              <Label className="text-[11px] font-medium">Links</Label>
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() =>
                  onUpdateProps({
                    links: [...links, { label: "New Link", href: "/products" }],
                  })
                }
              >
                <Plus className="h-3 w-3" /> Add
              </Button>
            </div>
            {links.map((l, idx) => (
              <div key={idx} className="grid grid-cols-11 gap-1 items-center">
                <Input
                  className="col-span-5 h-7 text-xs"
                  value={l.label}
                  onChange={(e) => {
                    const next = [...links];
                    next[idx] = { ...l, label: e.target.value };
                    onUpdateProps({ links: next });
                  }}
                />
                <Input
                  className="col-span-5 h-7 text-xs"
                  value={l.href}
                  onChange={(e) => {
                    const next = [...links];
                    next[idx] = { ...l, href: e.target.value };
                    onUpdateProps({ links: next });
                  }}
                />
                <button
                  type="button"
                  onClick={() =>
                    onUpdateProps({ links: links.filter((_, i) => i !== idx) })
                  }
                  className="col-span-1 text-zinc-400 hover:text-red-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      );
    }

    case "footer":
      return (
        <div className="space-y-2.5">
          <Field label="Brand Name">
            <Input
              value={String(node.props.brandName ?? "")}
              onChange={(e) => onUpdateProps({ brandName: e.target.value })}
              className="h-8 text-xs"
            />
          </Field>
          <Field label="Tagline">
            <Textarea
              rows={2}
              value={String(node.props.tagline ?? "")}
              onChange={(e) => onUpdateProps({ tagline: e.target.value })}
              className="text-xs"
            />
          </Field>
          <Field label="Copyright">
            <Input
              value={String(node.props.copyright ?? "")}
              onChange={(e) => onUpdateProps({ copyright: e.target.value })}
              className="h-8 text-xs"
            />
          </Field>
        </div>
      );

    case "product_grid":
    case "product_carousel":
    case "related_products":
      return (
        <div className="space-y-2.5">
          <Field label="Columns (Desktop)">
            <Select
              value={String(node.props.columns ?? 4)}
              onValueChange={(v) => onUpdateProps({ columns: Number(v) })}
            >
              <SelectTrigger className="h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-white">
                <SelectItem value="2">2 Columns</SelectItem>
                <SelectItem value="3">3 Columns</SelectItem>
                <SelectItem value="4">4 Columns</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="Max Items">
            <Input
              type="number"
              min={1}
              max={48}
              value={Number(node.props.limit ?? 8)}
              onChange={(e) =>
                onUpdateProps({
                  limit: Math.max(1, Number(e.target.value) || 8),
                })
              }
              className="h-8 text-xs"
            />
          </Field>
          <ToggleRow
            label="Show Price"
            checked={node.props.showPrice !== false}
            onChange={(v) => onUpdateProps({ showPrice: v })}
          />
          <ToggleRow
            label="Show Variant Count"
            checked={node.props.showVariantCount !== false}
            onChange={(v) => onUpdateProps({ showVariantCount: v })}
          />
        </div>
      );

    case "newsletter":
      return (
        <div className="space-y-2.5">
          <Field label="Heading">
            <Input
              value={String(node.props.title ?? "")}
              onChange={(e) => onUpdateProps({ title: e.target.value })}
              className="h-8 text-xs"
            />
          </Field>
          <Field label="Subtitle">
            <Input
              value={String(node.props.subtitle ?? "")}
              onChange={(e) => onUpdateProps({ subtitle: e.target.value })}
              className="h-8 text-xs"
            />
          </Field>
          <Field label="Button Label">
            <Input
              value={String(node.props.buttonText ?? "Subscribe")}
              onChange={(e) => onUpdateProps({ buttonText: e.target.value })}
              className="h-8 text-xs"
            />
          </Field>
        </div>
      );

    default:
      return (
        <p className="text-[11px] text-zinc-500">
          Edit spacing, colors, and alignment under Appearance below.
        </p>
      );
  }
}

function SectionGroup({
  title,
  defaultOpen = true,
  children,
}: {
  title: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-t border-zinc-100 pt-2.5 first:border-t-0 first:pt-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between rounded py-1 text-left text-[11px] font-semibold uppercase tracking-wider text-zinc-500 hover:text-zinc-800"
      >
        <span>{title}</span>
        {open ? (
          <ChevronDown className="h-3.5 w-3.5 text-zinc-400" />
        ) : (
          <ChevronRight className="h-3.5 w-3.5 text-zinc-400" />
        )}
      </button>
      {open && <div className="mt-2 space-y-2.5">{children}</div>}
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1">
      <Label className="text-[11px] text-zinc-500">{label}</Label>
      {children}
    </div>
  );
}

function ToggleRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between py-0.5">
      <span className="text-xs text-zinc-700">{label}</span>
      <Switch checked={checked} onCheckedChange={onChange} />
    </div>
  );
}
