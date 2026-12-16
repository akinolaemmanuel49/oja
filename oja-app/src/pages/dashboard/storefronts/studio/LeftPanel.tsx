import { useState } from "react";
import {
  Layers,
  PlusSquare,
  FileText,
  Palette,
  LayoutTemplate,
  ChevronRight,
  ChevronDown,
  Eye,
  EyeOff,
  Trash2,
  Copy,
  Plus,
  GripVertical,
  PanelTop,
  PanelBottom,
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
} from "@oja/ui";
import {
  ELEMENT_PALETTE,
  SECTION_PRESETS,
  THEME_PRESETS,
  getWidgetParts,
  isContainerType,
  normalizePageSlug,
  type CanvasNode,
  type CanvasRegion,
  type NodeType,
  type StorefrontDesign,
  type StorefrontPage,
  type ThemeTokens,
} from "@oja/storefront-renderer";

export type StudioDrawerTab = "add" | "pages" | "layers" | "theme" | null;

interface LeftPanelProps {
  design: StorefrontDesign;
  activePageId: string;
  activeRegion: CanvasRegion;
  selectedNodeId: string | null;
  selectedPartKey: string | null;
  activeDrawer: StudioDrawerTab;
  onChangeDrawer: (drawer: StudioDrawerTab) => void;
  onOpenTemplates: () => void;
  onSelectPage: (pageId: string) => void;
  onSelectRegion: (region: CanvasRegion, nodeId?: string) => void;
  onSelectNode: (nodeId: string, region: CanvasRegion) => void;
  onSelectPart: (nodeId: string, partKey: string, region: CanvasRegion) => void;
  onToggleVisibility: (nodeId: string, region: CanvasRegion) => void;
  onDuplicateNode: (nodeId: string, region: CanvasRegion) => void;
  onDeleteNode: (nodeId: string, region: CanvasRegion) => void;
  onInsertNode: (newNode: CanvasNode) => void;
  onCreatePage: (title: string, slug: string) => void;
  onDeletePage: (pageId: string) => void;
  onUpdatePageMeta: (
    pageId: string,
    updates: Partial<StorefrontPage["meta"]>,
  ) => void;
  onUpdateTheme: (theme: ThemeTokens) => void;
}

const CORE_BLOCK_TYPES = new Set<NodeType>([
  "container",
  "grid",
  "heading",
  "text",
  "button",
  "image",
  "product_grid",
  "newsletter",
  "spacer",
  "divider",
]);

const FONT_PAIRINGS = [
  {
    label: "Modern Sans (Inter)",
    heading: "Inter, system-ui, sans-serif",
    body: "Inter, system-ui, sans-serif",
  },
  {
    label: "Editorial Serif",
    heading: "Georgia, 'Playfair Display', serif",
    body: "Inter, system-ui, sans-serif",
  },
  {
    label: "Studio Mono",
    heading: "'JetBrains Mono', ui-monospace, monospace",
    body: "Inter, system-ui, sans-serif",
  },
];

const DRAWER_TITLES: Record<Exclude<StudioDrawerTab, null>, string> = {
  add: "Add Elements",
  pages: "Pages & Regions",
  layers: "Layer Tree",
  theme: "Global Theme",
};

export function LeftPanel({
  design,
  activePageId,
  activeRegion,
  selectedNodeId,
  selectedPartKey,
  activeDrawer,
  onChangeDrawer,
  onOpenTemplates,
  onSelectPage,
  onSelectRegion,
  onSelectNode,
  onSelectPart,
  onToggleVisibility,
  onDuplicateNode,
  onDeleteNode,
  onInsertNode,
  onCreatePage,
  onDeletePage,
  onUpdatePageMeta,
  onUpdateTheme,
}: LeftPanelProps) {
  const [search, setSearch] = useState("");
  const [newPageTitle, setNewPageTitle] = useState("");
  const [newPageSlug, setNewPageSlug] = useState("");
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const toggleGroup = (key: string) =>
    setCollapsed((prev) => ({ ...prev, [key]: !prev[key] }));

  const activePage: StorefrontPage =
    design.pages.find((p) => p.id === activePageId) ?? design.pages[0];

  const activeRoot =
    activeRegion === "header"
      ? design.globals.header
      : activeRegion === "footer"
        ? design.globals.footer
        : activePage.root;

  const q = search.trim().toLowerCase();
  const sections = SECTION_PRESETS.filter(
    (s) =>
      !q ||
      s.label.toLowerCase().includes(q) ||
      s.description.toLowerCase().includes(q),
  );
  const blocks = ELEMENT_PALETTE.filter((item) => {
    if (q) {
      return (
        item.label.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    }
    return CORE_BLOCK_TYPES.has(item.type);
  });

  const handleDragPalette = (e: React.DragEvent, paletteKey: string) => {
    e.dataTransfer.setData("application/x-oja-palette-key", paletteKey);
    e.dataTransfer.effectAllowed = "copy";
  };

  const handleAddPage = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newPageTitle.trim();
    if (!title) return;
    const rawSlug = (newPageSlug.trim() || title)
      .toLowerCase()
      .replace(/[^a-z0-9/-]+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^[-/]+|[-/]+$/g, "");
    const slug = normalizePageSlug(rawSlug);
    if (slug === "/") return;
    onCreatePage(title, slug);
    setNewPageTitle("");
    setNewPageSlug("");
  };

  const updateThemeColor = (
    key: keyof ThemeTokens["colors"],
    value: string,
  ) => {
    onUpdateTheme({
      ...design.theme,
      colors: { ...design.theme.colors, [key]: value },
    });
  };

  return (
    <div className="flex h-full shrink-0 overflow-hidden bg-white">
      {/* Slim 48px Left Icon Rail */}
      <nav
        aria-label="Studio tools"
        className="w-12 shrink-0 border-r border-zinc-200 bg-zinc-50/70 flex flex-col items-center py-2 gap-1.5"
      >
        {(
          [
            ["add", "Add Elements", PlusSquare],
            ["pages", "Pages", FileText],
            ["layers", "Layers", Layers],
            ["theme", "Global Theme", Palette],
          ] as const
        ).map(([key, title, Icon]) => {
          const isOpen = activeDrawer === key;
          return (
            <button
              key={key}
              type="button"
              title={title}
              onClick={() => onChangeDrawer(isOpen ? null : key)}
              className={cn(
                "flex h-9 w-9 items-center justify-center rounded-lg transition-colors",
                isOpen
                  ? "bg-zinc-900 text-white shadow-xs"
                  : "text-zinc-500 hover:bg-zinc-200/70 hover:text-zinc-900",
              )}
            >
              <Icon className="h-4 w-4" />
            </button>
          );
        })}

        <div className="my-1 h-px w-6 bg-zinc-200" />

        <button
          type="button"
          title="Templates & Marketplace"
          onClick={onOpenTemplates}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-zinc-200/70 hover:text-zinc-900"
        >
          <LayoutTemplate className="h-4 w-4" />
        </button>
      </nav>

      {/* Collapsible Flyout Drawer */}
      {activeDrawer && (
        <aside className="w-64 shrink-0 border-r border-zinc-200 bg-white flex flex-col h-full overflow-hidden">
          <div className="flex items-center justify-between border-b border-zinc-200 px-3 py-2 shrink-0">
            <span className="text-xs font-semibold text-zinc-900">
              {DRAWER_TITLES[activeDrawer]}
            </span>
            <button
              type="button"
              onClick={() => onChangeDrawer(null)}
              title="Close drawer (Ctrl+\)"
              className="rounded-md p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-2.5 space-y-3">
            {activeDrawer === "add" && (
              <>
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search blocks (drag to canvas)..."
                  className="h-8 text-xs"
                />

                {sections.length > 0 && (
                  <div className="space-y-1.5">
                    <button
                      type="button"
                      onClick={() => toggleGroup("sections")}
                      className="flex w-full items-center justify-between rounded px-1 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800"
                    >
                      <span>Sections ({sections.length})</span>
                      {collapsed["sections"] ? (
                        <ChevronRight className="h-3.5 w-3.5 text-zinc-400" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5 text-zinc-400" />
                      )}
                    </button>
                    {!collapsed["sections"] && (
                      <div className="space-y-1.5">
                        {sections.map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            draggable
                            onDragStart={(e) =>
                              handleDragPalette(e, `section:${preset.id}`)
                            }
                            onClick={() => onInsertNode(preset.create())}
                            className="group flex w-full items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50/60 px-2.5 py-2 text-left cursor-grab active:cursor-grabbing hover:border-blue-500 hover:bg-white"
                          >
                            <GripVertical className="h-3.5 w-3.5 shrink-0 text-zinc-300 group-hover:text-zinc-500" />
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-zinc-900 truncate">
                                {preset.label}
                              </div>
                              <div className="text-[10px] text-zinc-500 truncate">
                                {preset.description}
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {blocks.length > 0 && (
                  <div className="space-y-1.5">
                    <button
                      type="button"
                      onClick={() => toggleGroup("blocks")}
                      className="flex w-full items-center justify-between rounded px-1 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800"
                    >
                      <span>Blocks ({blocks.length})</span>
                      {collapsed["blocks"] ? (
                        <ChevronRight className="h-3.5 w-3.5 text-zinc-400" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5 text-zinc-400" />
                      )}
                    </button>
                    {!collapsed["blocks"] && (
                      <div className="grid grid-cols-2 gap-1.5">
                        {blocks.map((item) => (
                          <button
                            key={item.type}
                            type="button"
                            draggable
                            onDragStart={(e) =>
                              handleDragPalette(e, `element:${item.type}`)
                            }
                            onClick={() => onInsertNode(item.create())}
                            title="Drag onto canvas or click to add"
                            className="group flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2 py-2 text-left cursor-grab active:cursor-grabbing hover:border-blue-500 hover:bg-blue-50/30"
                          >
                            <GripVertical className="h-3 w-3 shrink-0 text-zinc-300 group-hover:text-zinc-500" />
                            <span className="text-xs font-medium text-zinc-900 truncate">
                              {item.label}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}

            {activeDrawer === "pages" && (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 px-1">
                    Global Regions
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onSelectRegion("header", design.globals.header.id)
                    }
                    className={cn(
                      "flex w-full items-center gap-2 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors",
                      activeRegion === "header"
                        ? "border-blue-500 bg-blue-50/50 text-blue-700"
                        : "border-zinc-200 hover:bg-zinc-50",
                    )}
                  >
                    <PanelTop className="h-3.5 w-3.5" />
                    Global Header
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onSelectRegion("footer", design.globals.footer.id)
                    }
                    className={cn(
                      "flex w-full items-center gap-2 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors",
                      activeRegion === "footer"
                        ? "border-blue-500 bg-blue-50/50 text-blue-700"
                        : "border-zinc-200 hover:bg-zinc-50",
                    )}
                  >
                    <PanelBottom className="h-3.5 w-3.5" />
                    Global Footer
                  </button>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 px-1">
                    Pages
                  </div>
                  <div className="space-y-1">
                    {design.pages.map((p) => {
                      const isActive =
                        p.id === activePage.id && activeRegion === "page";
                      return (
                        <div
                          key={p.id}
                          className={cn(
                            "flex items-center justify-between rounded-lg border px-2.5 py-2 text-xs transition-colors",
                            isActive
                              ? "border-blue-500 bg-blue-50/50 text-blue-700"
                              : "border-zinc-200 hover:bg-zinc-50",
                          )}
                        >
                          <button
                            type="button"
                            onClick={() => onSelectPage(p.id)}
                            className="flex-1 text-left min-w-0"
                          >
                            <div className="font-medium truncate">
                              {p.title}
                            </div>
                            <div className="text-[10px] text-zinc-400 truncate">
                              {p.slug}
                            </div>
                          </button>
                          {p.kind === "custom" && (
                            <button
                              type="button"
                              onClick={() => onDeletePage(p.id)}
                              title="Delete custom page"
                              className="p-1 text-zinc-400 hover:text-red-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <form
                  onSubmit={handleAddPage}
                  className="space-y-2 rounded-lg border border-dashed border-zinc-300 bg-zinc-50/60 p-2.5"
                >
                  <div className="text-[11px] font-semibold text-zinc-700">
                    New Custom Page
                  </div>
                  <Input
                    value={newPageTitle}
                    onChange={(e) => setNewPageTitle(e.target.value)}
                    placeholder="Page title (e.g. FAQ)"
                    className="h-8 text-xs bg-white"
                  />
                  <Input
                    value={newPageSlug}
                    onChange={(e) => setNewPageSlug(e.target.value)}
                    placeholder="Path (e.g. /faq)"
                    className="h-8 text-xs bg-white"
                  />
                  <Button
                    type="submit"
                    variant="outline"
                    size="xs"
                    className="w-full bg-white"
                    disabled={!newPageTitle.trim()}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Page
                  </Button>
                </form>

                {/* Active Page SEO */}
                <div className="space-y-2 border-t border-zinc-200 pt-3">
                  <button
                    type="button"
                    onClick={() => toggleGroup("page-seo")}
                    className="flex w-full items-center justify-between rounded px-1 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800"
                  >
                    <span>Active Page SEO ({activePage.title})</span>
                    {collapsed["page-seo"] ? (
                      <ChevronRight className="h-3.5 w-3.5 text-zinc-400" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5 text-zinc-400" />
                    )}
                  </button>
                  {!collapsed["page-seo"] && (
                    <div className="space-y-2.5 rounded-lg border border-zinc-200 bg-zinc-50/50 p-2.5">
                      <div className="space-y-1">
                        <Label className="text-[11px] text-zinc-500">
                          Meta Title
                        </Label>
                        <Input
                          value={activePage.meta?.title ?? ""}
                          onChange={(e) =>
                            onUpdatePageMeta(activePage.id, {
                              title: e.target.value,
                            })
                          }
                          placeholder={activePage.title}
                          className="h-7 text-xs bg-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[11px] text-zinc-500">
                          Meta Description
                        </Label>
                        <Textarea
                          rows={2}
                          value={activePage.meta?.description ?? ""}
                          onChange={(e) =>
                            onUpdatePageMeta(activePage.id, {
                              description: e.target.value,
                            })
                          }
                          placeholder="Search snippet description..."
                          className="text-xs bg-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[11px] text-zinc-500">
                          Social Image URL (OG)
                        </Label>
                        <Input
                          value={activePage.meta?.ogImage ?? ""}
                          onChange={(e) =>
                            onUpdatePageMeta(activePage.id, {
                              ogImage: e.target.value || undefined,
                            })
                          }
                          placeholder="https://... (overrides store OG)"
                          className="h-7 text-xs bg-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[11px] text-zinc-500">
                          Keywords (comma-separated)
                        </Label>
                        <Input
                          value={(activePage.meta?.keywords ?? []).join(", ")}
                          onChange={(e) =>
                            onUpdatePageMeta(activePage.id, {
                              keywords: e.target.value
                                .split(",")
                                .map((k) => k.trim())
                                .filter(Boolean),
                            })
                          }
                          placeholder="e.g. sneakers, apparel"
                          className="h-7 text-xs bg-white"
                        />
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[11px] text-zinc-600">
                          Hide from search engines
                        </span>
                        <Switch
                          checked={Boolean(activePage.meta?.noIndex)}
                          onCheckedChange={(v) =>
                            onUpdatePageMeta(activePage.id, { noIndex: v })
                          }
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeDrawer === "layers" && (
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-1 rounded-lg bg-zinc-100 p-1 text-[11px]">
                  {(
                    [
                      ["header", "Header"],
                      ["page", "Body"],
                      ["footer", "Footer"],
                    ] as const
                  ).map(([reg, label]) => (
                    <button
                      key={reg}
                      type="button"
                      onClick={() =>
                        onSelectRegion(
                          reg,
                          reg === "header"
                            ? design.globals.header.id
                            : reg === "footer"
                              ? design.globals.footer.id
                              : activePage.root.id,
                        )
                      }
                      className={cn(
                        "rounded py-1 font-medium transition-colors",
                        activeRegion === reg
                          ? "bg-white text-zinc-900 shadow-xs"
                          : "text-zinc-500 hover:text-zinc-800",
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <LayerTreeNode
                  node={activeRoot}
                  region={activeRegion}
                  depth={0}
                  isRoot
                  selectedNodeId={selectedNodeId}
                  selectedPartKey={selectedPartKey}
                  onSelect={onSelectNode}
                  onSelectPart={onSelectPart}
                  onToggleVisibility={onToggleVisibility}
                  onDuplicate={onDuplicateNode}
                  onDelete={onDeleteNode}
                />
              </div>
            )}

            {activeDrawer === "theme" && (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                    Theme Presets
                  </Label>
                  <div className="space-y-1.5">
                    {THEME_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          onUpdateTheme(structuredClone(preset.theme))
                        }
                        className="flex w-full items-center justify-between rounded-lg border border-zinc-200 px-2.5 py-2 text-left hover:border-blue-500"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-zinc-900">
                            {preset.name}
                          </div>
                          <div className="text-[10px] text-zinc-500 truncate">
                            {preset.description}
                          </div>
                        </div>
                        <div className="flex gap-1 shrink-0 ml-2">
                          {[
                            preset.theme.colors.primary,
                            preset.theme.colors.accent,
                            preset.theme.colors.surface,
                          ].map((c, i) => (
                            <span
                              key={i}
                              className="h-3 w-3 rounded-full border border-black/15"
                              style={{ backgroundColor: c }}
                            />
                          ))}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 border-t pt-3">
                  <Label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                    Core Colors
                  </Label>
                  {(
                    [
                      ["background", "Background"],
                      ["surface", "Surface"],
                      ["text", "Text"],
                      ["accent", "Accent"],
                    ] as const
                  ).map(([k, lbl]) => (
                    <div
                      key={k}
                      className="flex items-center justify-between gap-2"
                    >
                      <span className="text-xs text-zinc-600">{lbl}</span>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="color"
                          value={design.theme.colors[k]}
                          onChange={(e) => updateThemeColor(k, e.target.value)}
                          className="h-7 w-8 cursor-pointer rounded border border-zinc-200 bg-white p-0.5"
                        />
                        <Input
                          value={design.theme.colors[k]}
                          onChange={(e) => updateThemeColor(k, e.target.value)}
                          className="h-7 w-24 font-mono text-[11px]"
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="space-y-2 border-t pt-3">
                  <Label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                    Typography & Shape
                  </Label>
                  <div className="space-y-1">
                    <Label className="text-[11px] text-zinc-500">
                      Font Pairing
                    </Label>
                    <Select
                      value={
                        FONT_PAIRINGS.find(
                          (p) => p.heading === design.theme.fonts.heading,
                        )?.label ?? FONT_PAIRINGS[0].label
                      }
                      onValueChange={(label) => {
                        const match = FONT_PAIRINGS.find(
                          (p) => p.label === label,
                        );
                        if (match) {
                          onUpdateTheme({
                            ...design.theme,
                            fonts: {
                              ...design.theme.fonts,
                              heading: match.heading,
                              body: match.body,
                            },
                          });
                        }
                      }}
                    >
                      <SelectTrigger className="h-8 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-white">
                        {FONT_PAIRINGS.map((p) => (
                          <SelectItem key={p.label} value={p.label}>
                            {p.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[11px] text-zinc-500">
                      Global Corner Radius
                    </Label>
                    <Input
                      value={design.theme.radius}
                      onChange={(e) =>
                        onUpdateTheme({
                          ...design.theme,
                          radius: e.target.value,
                        })
                      }
                      placeholder="12px"
                      className="h-8 text-xs"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </aside>
      )}
    </div>
  );
}

function LayerTreeNode({
  node,
  region,
  depth,
  isRoot = false,
  selectedNodeId,
  selectedPartKey,
  onSelect,
  onSelectPart,
  onToggleVisibility,
  onDuplicate,
  onDelete,
}: {
  node: CanvasNode;
  region: CanvasRegion;
  depth: number;
  isRoot?: boolean;
  selectedNodeId: string | null;
  selectedPartKey: string | null;
  onSelect: (nodeId: string, region: CanvasRegion) => void;
  onSelectPart: (nodeId: string, partKey: string, region: CanvasRegion) => void;
  onToggleVisibility: (nodeId: string, region: CanvasRegion) => void;
  onDuplicate: (nodeId: string, region: CanvasRegion) => void;
  onDelete: (nodeId: string, region: CanvasRegion) => void;
}) {
  const parts = getWidgetParts(node.type);
  const hasChildren = Boolean(node.children && node.children.length > 0);
  const hasParts = parts.length > 0;
  const container = isContainerType(node.type);
  const [expanded, setExpanded] = useState(() => container || hasChildren);
  const isSelected = node.id === selectedNodeId;
  const isExpanded = expanded || (isSelected && Boolean(selectedPartKey));

  return (
    <div>
      <div
        onClick={() => onSelect(node.id, region)}
        style={{ paddingLeft: `${depth * 12 + 6}px` }}
        className={cn(
          "group flex items-center justify-between rounded-md py-1 pr-1.5 text-xs cursor-pointer transition-colors",
          isSelected && !selectedPartKey
            ? "bg-blue-50 text-blue-700 font-medium"
            : isSelected
              ? "bg-zinc-100 text-zinc-900 font-medium"
              : "text-zinc-700 hover:bg-zinc-100",
          node.hidden && "opacity-45",
        )}
      >
        <div className="flex items-center gap-1 min-w-0">
          {hasChildren || container || hasParts ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setExpanded((v) => !v);
              }}
              className="p-0.5 text-zinc-400 hover:text-zinc-700"
            >
              {isExpanded ? (
                <ChevronDown className="h-3 w-3" />
              ) : (
                <ChevronRight className="h-3 w-3" />
              )}
            </button>
          ) : (
            <span className="w-4" />
          )}
          <span className="truncate">{node.name}</span>
        </div>

        {!isRoot && (
          <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleVisibility(node.id, region);
              }}
              className="p-0.5 text-zinc-400 hover:text-zinc-700"
              title={node.hidden ? "Show" : "Hide"}
            >
              {node.hidden ? (
                <EyeOff className="h-3 w-3" />
              ) : (
                <Eye className="h-3 w-3" />
              )}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDuplicate(node.id, region);
              }}
              className="p-0.5 text-zinc-400 hover:text-zinc-700"
              title="Duplicate"
            >
              <Copy className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDelete(node.id, region);
              }}
              className="p-0.5 text-zinc-400 hover:text-red-600"
              title="Delete"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
        )}
      </div>

      {isExpanded &&
        hasChildren &&
        node.children!.map((child) => (
          <LayerTreeNode
            key={child.id}
            node={child}
            region={region}
            depth={depth + 1}
            selectedNodeId={selectedNodeId}
            selectedPartKey={selectedPartKey}
            onSelect={onSelect}
            onSelectPart={onSelectPart}
            onToggleVisibility={onToggleVisibility}
            onDuplicate={onDuplicate}
            onDelete={onDelete}
          />
        ))}

      {isExpanded &&
        hasParts &&
        parts.map((part) => {
          const isPartActive = isSelected && selectedPartKey === part.key;
          const hasOverrides = Boolean(
            node.partStyles?.[part.key] &&
              Object.keys(node.partStyles[part.key]!).length > 0,
          );
          return (
            <div
              key={`${node.id}-${part.key}`}
              onClick={(e) => {
                e.stopPropagation();
                onSelectPart(node.id, part.key, region);
              }}
              style={{ paddingLeft: `${(depth + 1) * 12 + 18}px` }}
              className={cn(
                "flex items-center justify-between rounded-md py-1 pr-2 text-[11px] cursor-pointer transition-colors",
                isPartActive
                  ? "bg-blue-50 text-blue-700 font-medium"
                  : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900",
              )}
            >
              <span className="truncate">{part.label}</span>
              {hasOverrides && (
                <span
                  className="h-1.5 w-1.5 rounded-full bg-blue-500 shrink-0"
                  title="Custom styles applied"
                />
              )}
            </div>
          );
        })}
    </div>
  );
}
