import { useState } from "react";
import {
  Upload,
  Plus,
  Trash2,
  Eye,
  EyeOff,
  ChevronDown,
  ChevronRight,
  RotateCcw,
  X,
  HardDrive,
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
  findWidgetPart,
  getWidgetParts,
  type CanvasNode,
  type NodeStyle,
  type ThemeTokens,
  type WidgetPartSpec,
} from "@oja/storefront-renderer";
import { uploadImageToCloudinary } from "@/lib/cloudinaryUpload";
import {
  isGoogleDriveConfigured,
  isGoogleDrivePickerEnabled,
  pickImagesFromGoogleDrive,
} from "@/lib/googleDrivePicker";

interface InspectorPanelProps {
  selectedNode: CanvasNode;
  selectedPartKey: string | null;
  nodePath: CanvasNode[];
  theme: ThemeTokens;
  onSelectNodeId: (nodeId: string) => void;
  onSelectPartKey: (partKey: string | null) => void;
  onUpdateNodeStyle: (updates: Partial<NodeStyle>) => void;
  onUpdateNodeProps: (updates: Record<string, unknown>) => void;
  onUpdatePartStyle: (partKey: string, updates: Partial<NodeStyle>) => void;
  onResetPartStyle: (partKey: string) => void;
  onRenameNode: (name: string) => void;
  onToggleHidden: () => void;
  onClose: () => void;
}

export function InspectorPanel({
  selectedNode,
  selectedPartKey,
  nodePath,
  theme,
  onSelectNodeId,
  onSelectPartKey,
  onUpdateNodeStyle,
  onUpdateNodeProps,
  onUpdatePartStyle,
  onResetPartStyle,
  onRenameNode,
  onToggleHidden,
  onClose,
}: InspectorPanelProps) {
  const [uploadingImg, setUploadingImg] = useState(false);
  const widgetParts = getWidgetParts(selectedNode.type);
  const selectedPartSpec = findWidgetPart(selectedNode.type, selectedPartKey);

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

  const handleDriveImageProp = async () => {
    setUploadingImg(true);
    try {
      const urls = await pickImagesFromGoogleDrive({ multiple: false });
      if (urls[0]) {
        onUpdateNodeProps({ src: urls[0] });
        toast.success("Image selected from Google Drive");
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Google Drive upload failed",
      );
    } finally {
      setUploadingImg(false);
    }
  };

  return (
    <aside className="w-72 shrink-0 border-l border-zinc-200 bg-white flex flex-col h-full overflow-hidden">
      {/* Header + Breadcrumb Trail */}
      <div className="border-b border-zinc-200 bg-zinc-50/70 px-3 py-2 space-y-1.5 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-blue-600 truncate">
            {selectedPartSpec
              ? `${NODE_TYPE_LABELS[selectedNode.type]} › ${selectedPartSpec.label}`
              : NODE_TYPE_LABELS[selectedNode.type]}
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
              const isLast = idx === nodePath.length - 1 && !selectedPartSpec;
              return (
                <span key={crumb.id} className="inline-flex items-center gap-0.5">
                  {idx > 0 && <ChevronRight className="h-2.5 w-2.5 text-zinc-300" />}
                  <button
                    type="button"
                    onClick={() => {
                      onSelectPartKey(null);
                      onSelectNodeId(crumb.id);
                    }}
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
            {selectedPartSpec && (
              <span className="inline-flex items-center gap-0.5">
                <ChevronRight className="h-2.5 w-2.5 text-zinc-300" />
                <span className="rounded px-1 py-0.5 font-semibold text-zinc-900 truncate max-w-[100px]">
                  {selectedPartSpec.label}
                </span>
              </span>
            )}
          </div>
        )}
      </div>

      {/* Block / Member Controls */}
      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {selectedPartSpec ? (
          <PartStyleEditor
            part={selectedPartSpec}
            style={selectedNode.partStyles?.[selectedPartSpec.key] ?? {}}
            theme={theme}
            parentName={selectedNode.name}
            onUpdate={(updates) =>
              onUpdatePartStyle(selectedPartSpec.key, updates)
            }
            onReset={() => onResetPartStyle(selectedPartSpec.key)}
            onBack={() => onSelectPartKey(null)}
          />
        ) : (
          <>
            <Input
              value={selectedNode.name}
              onChange={(e) => onRenameNode(e.target.value)}
              aria-label="Block name"
              className="h-8 text-xs font-medium"
            />

            {((selectedNode.children && selectedNode.children.length > 0) ||
              widgetParts.length > 0) && (
              <SectionGroup title="Members" defaultOpen>
                <div className="space-y-1">
                  {selectedNode.children?.map((child) => (
                    <button
                      key={child.id}
                      type="button"
                      onClick={() => {
                        onSelectPartKey(null);
                        onSelectNodeId(child.id);
                      }}
                      className="flex w-full items-center justify-between rounded-md border border-zinc-200 bg-zinc-50/50 px-2.5 py-1.5 text-left text-xs hover:border-blue-400 hover:bg-blue-50/30"
                    >
                      <span className="truncate font-medium text-zinc-800">
                        {child.name}
                      </span>
                      <ChevronRight className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                    </button>
                  ))}
                  {widgetParts.map((part) => {
                    const hasOverrides = Boolean(
                      selectedNode.partStyles?.[part.key] &&
                        Object.keys(selectedNode.partStyles[part.key]!)
                          .length > 0,
                    );
                    return (
                      <button
                        key={part.key}
                        type="button"
                        onClick={() => onSelectPartKey(part.key)}
                        className="flex w-full items-center justify-between rounded-md border border-zinc-200 bg-zinc-50/50 px-2.5 py-1.5 text-left text-xs hover:border-blue-400 hover:bg-blue-50/30"
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="truncate font-medium text-zinc-800">
                            {part.label}
                          </span>
                          {hasOverrides && (
                            <span
                              className="h-1.5 w-1.5 rounded-full bg-blue-500 shrink-0"
                              title="Custom styles applied"
                            />
                          )}
                        </div>
                        <ChevronRight className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                      </button>
                    );
                  })}
                </div>
              </SectionGroup>
            )}

            <SectionGroup title="Content" defaultOpen>
          <PropsEditor
            node={selectedNode}
            onUpdateProps={onUpdateNodeProps}
            onUploadImage={handleUploadImageProp}
            onDriveImage={handleDriveImageProp}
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
        </>
        )}
      </div>
    </aside>
  );
}

function PartStyleEditor({
  part,
  style,
  theme,
  parentName,
  onUpdate,
  onReset,
  onBack,
}: {
  part: WidgetPartSpec;
  style: Partial<NodeStyle>;
  theme: ThemeTokens;
  parentName: string;
  onUpdate: (updates: Partial<NodeStyle>) => void;
  onReset: () => void;
  onBack: () => void;
}) {
  const hasControl = (c: WidgetPartSpec["controls"][number]) =>
    part.controls.includes(c);

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-blue-100 bg-blue-50/50 p-2.5 space-y-1">
        <div className="text-xs font-semibold text-zinc-900">{part.label}</div>
        <p className="text-[11px] text-zinc-600">{part.description}</p>
      </div>

      <SectionGroup title="Member Styles" defaultOpen>
        <div className="grid grid-cols-2 gap-2">
          {hasControl("backgroundColor") && (
            <Field label="Background">
              <Input
                type="color"
                value={style.backgroundColor || theme.colors.surface}
                onChange={(e) => onUpdate({ backgroundColor: e.target.value })}
                className="h-8 p-1 cursor-pointer"
              />
            </Field>
          )}
          {hasControl("color") && (
            <Field label="Text Color">
              <Input
                type="color"
                value={style.color || theme.colors.text}
                onChange={(e) => onUpdate({ color: e.target.value })}
                className="h-8 p-1 cursor-pointer"
              />
            </Field>
          )}
          {hasControl("borderColor") && (
            <Field label="Border Color">
              <Input
                type="color"
                value={style.borderColor || theme.colors.border}
                onChange={(e) => onUpdate({ borderColor: e.target.value })}
                className="h-8 p-1 cursor-pointer"
              />
            </Field>
          )}
        </div>

        {hasControl("borderRadius") && (
          <Field label="Corner Radius">
            <Select
              value={style.borderRadius ?? "inherit"}
              onValueChange={(val) =>
                onUpdate({
                  borderRadius: val === "inherit" ? undefined : val,
                })
              }
            >
              <SelectTrigger className="h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-white">
                <SelectItem value="inherit">Theme Default ({theme.radius})</SelectItem>
                <SelectItem value="0px">None (0px)</SelectItem>
                <SelectItem value="6px">Small (6px)</SelectItem>
                <SelectItem value="12px">Medium (12px)</SelectItem>
                <SelectItem value="24px">Large (24px)</SelectItem>
                <SelectItem value="9999px">Pill (9999px)</SelectItem>
              </SelectContent>
            </Select>
          </Field>
        )}

        {(hasControl("fontSize") || hasControl("fontWeight")) && (
          <div className="grid grid-cols-2 gap-2">
            {hasControl("fontSize") && (
              <Field label="Font Size">
                <Select
                  value={style.fontSize ?? "inherit"}
                  onValueChange={(val) =>
                    onUpdate({ fontSize: val === "inherit" ? undefined : val })
                  }
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-white">
                    <SelectItem value="inherit">Default</SelectItem>
                    <SelectItem value="12px">12px</SelectItem>
                    <SelectItem value="14px">14px</SelectItem>
                    <SelectItem value="16px">16px</SelectItem>
                    <SelectItem value="20px">20px</SelectItem>
                    <SelectItem value="28px">28px</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            )}
            {hasControl("fontWeight") && (
              <Field label="Weight">
                <Select
                  value={style.fontWeight ?? "inherit"}
                  onValueChange={(val) =>
                    onUpdate({ fontWeight: val === "inherit" ? undefined : val })
                  }
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-white">
                    <SelectItem value="inherit">Default</SelectItem>
                    <SelectItem value="400">Regular</SelectItem>
                    <SelectItem value="500">Medium</SelectItem>
                    <SelectItem value="600">Semibold</SelectItem>
                    <SelectItem value="700">Bold</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            )}
          </div>
        )}

        {hasControl("padding") && (
          <Field label="Padding">
            <Select
              value={style.paddingTop ?? "inherit"}
              onValueChange={(val) =>
                onUpdate(
                  val === "inherit"
                    ? {
                        paddingTop: undefined,
                        paddingBottom: undefined,
                        paddingLeft: undefined,
                        paddingRight: undefined,
                      }
                    : {
                        paddingTop: val,
                        paddingBottom: val,
                        paddingLeft: val,
                        paddingRight: val,
                      },
                )
              }
            >
              <SelectTrigger className="h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-white">
                <SelectItem value="inherit">Default</SelectItem>
                <SelectItem value="0px">None (0px)</SelectItem>
                <SelectItem value="8px">Compact (8px)</SelectItem>
                <SelectItem value="16px">Normal (16px)</SelectItem>
                <SelectItem value="24px">Spacious (24px)</SelectItem>
              </SelectContent>
            </Select>
          </Field>
        )}
      </SectionGroup>

      <div className="flex flex-col gap-2 border-t border-zinc-100 pt-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onReset}
          className="w-full h-8 text-xs"
        >
          <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
          Reset to Theme Default
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onBack}
          className="w-full h-8 text-xs text-zinc-600"
        >
          Back to {parentName}
        </Button>
      </div>
    </div>
  );
}

function PropsEditor({
  node,
  onUpdateProps,
  onUploadImage,
  onDriveImage,
  uploadingImg,
}: {
  node: CanvasNode;
  onUpdateProps: (updates: Record<string, unknown>) => void;
  onUploadImage: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onDriveImage: () => void;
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
              {isGoogleDrivePickerEnabled() && (
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  disabled={!isGoogleDriveConfigured() || uploadingImg}
                  onClick={() => void onDriveImage()}
                  title="Pick from Google Drive"
                >
                  <HardDrive className="h-3.5 w-3.5" />
                </Button>
              )}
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
          <ToggleRow
            label="Collect First & Last Name"
            checked={Boolean(node.props.collectNames ?? false)}
            onChange={(v) => onUpdateProps({ collectNames: v })}
          />
          <Field label="Success Message">
            <Input
              value={String(node.props.successMessage ?? "")}
              placeholder="Thanks for subscribing!"
              onChange={(e) => onUpdateProps({ successMessage: e.target.value })}
              className="h-8 text-xs"
            />
          </Field>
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
