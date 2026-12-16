import { useState, useCallback, useEffect, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  Check,
  Eye,
  Monitor,
  Redo2,
  Save,
  Smartphone,
  Sparkles,
  Store,
  Tablet,
  Undo2,
} from "lucide-react";
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  toast,
} from "@oja/ui";
import {
  ELEMENT_PALETTE,
  SECTION_PRESETS,
  STOREFRONT_TEMPLATES,
  createDefaultDesign,
  duplicateNode,
  findNode,
  findParent,
  getNodePath,
  insertNode,
  insertNodeRelative,
  isContainerType,
  isV2Design,
  moveNodeSibling,
  moveNodeToTarget,
  normalizePageSlug,
  removeNode,
  uid,
  updateNode,
  type Breakpoint,
  type CanvasNode,
  type CanvasRegion,
  type NodeStyle,
  type StorefrontDesign,
  type StorefrontPage,
  type StorefrontTemplate,
  type StudioEditorBridge,
  type ThemeTokens,
} from "@oja/storefront-renderer";
import { fetchStorefront } from "@/api/storefronts/fetchStorefront";
import { fetchStorefrontDesign } from "@/api/storefronts/fetchStorefrontDesign";
import { fetchStorefrontProducts } from "@/api/storefronts/fetchStorefrontProducts";
import { saveStorefrontDesign } from "@/api/storefronts/saveStorefrontDesign";
import { StorefrontProvider } from "@/contexts/StorefrontContext";
import type { ErrorResponse } from "@/responses/error";
import { LeftPanel, type StudioDrawerTab } from "./studio/LeftPanel";
import { InspectorPanel } from "./studio/InspectorPanel";
import { StorefrontRenderer } from "./components/StorefrontRenderer";
import { PreviewDialog } from "./components/PreviewDialog";

import type { Storefront } from "@/types/storefront";
import type { StorefrontProduct } from "@/types/storefront.product";

const MAX_HISTORY = 50;

export default function StorefrontDesigner() {
  const { storeId } = useParams<{ storeId: string }>();

  const { data: storefront, isLoading: isLoadingStorefront } = useQuery({
    queryKey: ["storefronts", storeId!],
    queryFn: fetchStorefront,
    enabled: Boolean(storeId),
  });

  const { data: existingDesign, isLoading: isLoadingDesign } = useQuery({
    queryKey: ["storefront-design", storeId!],
    queryFn: fetchStorefrontDesign,
    enabled: Boolean(storeId),
  });

  const { data: productsRes } = useQuery({
    queryKey: ["storefront-products", storeId!, 1, 100],
    queryFn: fetchStorefrontProducts,
    enabled: Boolean(storeId),
  });

  const storefrontProducts = useMemo(
    () => productsRes?.data ?? [],
    [productsRes],
  );

  if (isLoadingStorefront || isLoadingDesign) {
    return (
      <div className="h-screen flex items-center justify-center bg-zinc-100 text-zinc-600 text-sm">
        Loading Storefront Studio...
      </div>
    );
  }

  const resolvedInitial = isV2Design(existingDesign)
    ? structuredClone(existingDesign)
    : createDefaultDesign(
        storeId ?? "unknown",
        storefront?.name ?? "Oja Studio",
      );

  return (
    <StorefrontDesignerWorkspace
      key={storeId ?? "studio"}
      storeId={storeId}
      storefront={storefront}
      initialDesign={resolvedInitial}
      storefrontProducts={storefrontProducts}
    />
  );
}

interface WorkspaceProps {
  storeId?: string;
  storefront?: Storefront;
  initialDesign: StorefrontDesign;
  storefrontProducts: StorefrontProduct[];
}

function StorefrontDesignerWorkspace({
  storeId,
  storefront,
  initialDesign,
  storefrontProducts,
}: WorkspaceProps) {
  const navigate = useNavigate();

  const [design, setDesign] = useState<StorefrontDesign>(initialDesign);
  const [activePageId, setActivePageId] = useState<string>(
    () => initialDesign.pages[0]?.id ?? "",
  );
  const [activeRegion, setActiveRegion] = useState<CanvasRegion>("page");
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedPartKey, setSelectedPartKey] = useState<string | null>(null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [hoveredPartKey, setHoveredPartKey] = useState<string | null>(null);
  const [breakpoint, setBreakpoint] = useState<Breakpoint>("desktop");
  const [selectedProductId, setSelectedProductId] = useState<string | null>(
    null,
  );
  const [showPreview, setShowPreview] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const [templatesTab, setTemplatesTab] = useState<"starter" | "marketplace">(
    "starter",
  );
  const [activeDrawer, setActiveDrawer] = useState<StudioDrawerTab>("add");
  const [isDirty, setIsDirty] = useState(false);

  const [history, setHistory] = useState<StorefrontDesign[]>(() => [
    structuredClone(initialDesign),
  ]);
  const [historyIndex, setHistoryIndex] = useState<number>(0);

  const commitDesign = useCallback(
    (updater: (prev: StorefrontDesign) => StorefrontDesign) => {
      setDesign((prev) => {
        const next = updater(prev);
        const snap = structuredClone(next);
        setHistory((hist) => {
          const base = hist.slice(0, historyIndex + 1);
          const merged = [...base, snap].slice(-MAX_HISTORY);
          setHistoryIndex(merged.length - 1);
          return merged;
        });
        setIsDirty(true);
        return next;
      });
    },
    [historyIndex],
  );

  const canUndo = historyIndex > 0;
  const canRedo = historyIndex >= 0 && historyIndex < history.length - 1;

  const handleUndo = useCallback(() => {
    if (!canUndo) return;
    const prevIdx = historyIndex - 1;
    const snap = history[prevIdx];
    if (!snap) return;
    setDesign(structuredClone(snap));
    setHistoryIndex(prevIdx);
    setIsDirty(true);
  }, [canUndo, history, historyIndex]);

  const handleRedo = useCallback(() => {
    if (!canRedo) return;
    const nextIdx = historyIndex + 1;
    const snap = history[nextIdx];
    if (!snap) return;
    setDesign(structuredClone(snap));
    setHistoryIndex(nextIdx);
    setIsDirty(true);
  }, [canRedo, history, historyIndex]);

  const saveMutation = useMutation({
    mutationFn: (payload: StorefrontDesign) =>
      saveStorefrontDesign(storeId!, payload),
    onSuccess: () => {
      setIsDirty(false);
      toast.success("Storefront design saved");
    },
    onError: (err: unknown) => {
      let msg = "Failed to save design";
      if (err && typeof err === "object" && "response" in err) {
        msg =
          (err as { response?: { data?: ErrorResponse } }).response?.data
            ?.detail ?? msg;
      }
      toast.error(msg);
    },
  });

  const handleSave = useCallback(() => {
    if (!storeId) return;
    saveMutation.mutate(design);
  }, [storeId, design, saveMutation]);

  const activePage: StorefrontPage = useMemo(
    () =>
      design.pages.find((p) => p.id === activePageId) ?? design.pages[0],
    [design.pages, activePageId],
  );

  const getRegionRoot = useCallback(
    (d: StorefrontDesign, reg: CanvasRegion): CanvasNode => {
      if (reg === "header") return d.globals.header;
      if (reg === "footer") return d.globals.footer;
      return (
        d.pages.find((p) => p.id === activePage.id)?.root ?? d.pages[0].root
      );
    },
    [activePage.id],
  );

  const setRegionRoot = useCallback(
    (
      d: StorefrontDesign,
      reg: CanvasRegion,
      nextRoot: CanvasNode,
    ): StorefrontDesign => {
      if (reg === "header") {
        return { ...d, globals: { ...d.globals, header: nextRoot } };
      }
      if (reg === "footer") {
        return { ...d, globals: { ...d.globals, footer: nextRoot } };
      }
      return {
        ...d,
        pages: d.pages.map((p) =>
          p.id === activePage.id ? { ...p, root: nextRoot } : p,
        ),
      };
    },
    [activePage.id],
  );

  const activeRegionRoot = getRegionRoot(design, activeRegion);
  const selectedNode = useMemo(
    () =>
      selectedNodeId ? findNode(activeRegionRoot, selectedNodeId) : null,
    [activeRegionRoot, selectedNodeId],
  );
  const nodePath = useMemo(
    () => (selectedNode ? getNodePath(activeRegionRoot, selectedNode.id) : []),
    [activeRegionRoot, selectedNode],
  );

  const scrollNodeIntoView = useCallback((nodeId: string) => {
    requestAnimationFrame(() => {
      const escaped = nodeId.replace(/"/g, '\\"');
      document
        .querySelector(`[data-studio-node-id="${escaped}"]`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }, []);

  // Tree mutation callbacks
  const mutateRegion = useCallback(
    (region: CanvasRegion, fn: (root: CanvasNode) => CanvasNode) => {
      commitDesign((prev) => {
        const root = getRegionRoot(prev, region);
        return setRegionRoot(prev, region, fn(root));
      });
    },
    [commitDesign, getRegionRoot, setRegionRoot],
  );

  const handleInsertNode = useCallback(
    (newNode: CanvasNode) => {
      commitDesign((prev) => {
        const reg: CanvasRegion =
          activeRegion === "page" ? "page" : "page";
        const root = getRegionRoot(prev, reg);
        let parentId = root.id;
        if (selectedNodeId && activeRegion === "page") {
          const sel = findNode(root, selectedNodeId);
          if (sel && isContainerType(sel.type)) {
            parentId = sel.id;
          } else {
            const parent = findParent(root, selectedNodeId);
            if (parent) parentId = parent.id;
          }
        }
        const nextRoot = insertNode(root, parentId, newNode);
        return setRegionRoot(prev, reg, nextRoot);
      });
      setActiveRegion("page");
      setSelectedNodeId(newNode.id);
      scrollNodeIntoView(newNode.id);
    },
    [
      activeRegion,
      selectedNodeId,
      commitDesign,
      getRegionRoot,
      setRegionRoot,
      scrollNodeIntoView,
    ],
  );

  const editorBridge = useMemo<StudioEditorBridge>(
    () => ({
      activeRegion,
      breakpoint,
      selectedNodeId,
      selectedPartKey,
      hoveredNodeId,
      hoveredPartKey,
      onSelectNode: (id, reg) => {
        setActiveRegion(reg);
        setSelectedNodeId(id);
        setSelectedPartKey(null);
      },
      onSelectPart: (id, partKey, reg) => {
        setActiveRegion(reg);
        setSelectedNodeId(id);
        setSelectedPartKey(partKey);
      },
      onHoverNode: (id) => {
        setHoveredNodeId(id);
        setHoveredPartKey(null);
      },
      onHoverPart: (id, partKey) => {
        setHoveredNodeId(partKey ? id : null);
        setHoveredPartKey(partKey);
      },
      onCommitInlineText: (id, reg, nextText) => {
        mutateRegion(reg, (root) =>
          updateNode(root, id, (n) => ({
            ...n,
            props:
              n.type === "button"
                ? { ...n.props, label: nextText }
                : { ...n.props, text: nextText },
          })),
        );
      },
      onDuplicateNode: (id, reg) => {
        commitDesign((prev) => {
          const root = getRegionRoot(prev, reg);
          const { root: nextRoot, duplicatedId } = duplicateNode(root, id);
          if (duplicatedId) {
            setSelectedNodeId(duplicatedId);
            scrollNodeIntoView(duplicatedId);
          }
          return setRegionRoot(prev, reg, nextRoot);
        });
      },
      onDeleteNode: (id, reg) => {
        mutateRegion(reg, (root) => removeNode(root, id));
        if (selectedNodeId === id) setSelectedNodeId(null);
      },
      onMoveNode: (id, reg, dir) => {
        mutateRegion(reg, (root) => moveNodeSibling(root, id, dir));
      },
      onSelectParent: (id, reg) => {
        const root = getRegionRoot(design, reg);
        const parent = findParent(root, id);
        if (parent) setSelectedNodeId(parent.id);
      },
      onDropExistingNode: (sourceId, targetId, reg, pos) => {
        mutateRegion(reg, (root) =>
          moveNodeToTarget(root, sourceId, targetId, pos),
        );
        setActiveRegion(reg);
        setSelectedNodeId(sourceId);
      },
      onDropNewNode: (paletteKey, targetId, reg, pos) => {
        let created: CanvasNode | null = null;
        if (paletteKey.startsWith("section:")) {
          const id = paletteKey.slice("section:".length);
          const preset = SECTION_PRESETS.find((s) => s.id === id);
          if (preset) created = preset.create();
        } else if (paletteKey.startsWith("element:")) {
          const type = paletteKey.slice("element:".length);
          const item = ELEMENT_PALETTE.find((p) => p.type === type);
          if (item) created = item.create();
        }
        if (!created) return;
        const node = created;
        mutateRegion(reg, (root) => insertNodeRelative(root, targetId, node, pos));
        setActiveRegion(reg);
        setSelectedNodeId(node.id);
        scrollNodeIntoView(node.id);
      },
      onRequestAddSection: () => setActiveDrawer("add"),
    }),
    [
      activeRegion,
      breakpoint,
      selectedNodeId,
      selectedPartKey,
      hoveredNodeId,
      hoveredPartKey,
      mutateRegion,
      commitDesign,
      getRegionRoot,
      setRegionRoot,
      design,
      scrollNodeIntoView,
    ],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      const key = e.key.toLowerCase();

      if (mod && key === "s") {
        e.preventDefault();
        handleSave();
        return;
      }
      if (mod && key === "\\") {
        e.preventDefault();
        setActiveDrawer((prev) => {
          const next = prev ? null : "add";
          if (!next) setSelectedNodeId(null);
          return next;
        });
        return;
      }

      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || target?.isContentEditable) {
        return;
      }

      if (e.key === "Escape") {
        setSelectedNodeId(null);
        return;
      }

      if (mod && key === "z" && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
        return;
      }
      if ((mod && key === "z" && e.shiftKey) || (mod && key === "y")) {
        e.preventDefault();
        handleRedo();
        return;
      }

      if (!selectedNodeId || selectedNodeId === activeRegionRoot.id) return;

      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        editorBridge.onDeleteNode(selectedNodeId, activeRegion);
      } else if (mod && key === "d") {
        e.preventDefault();
        editorBridge.onDuplicateNode(selectedNodeId, activeRegion);
      } else if (e.altKey && e.key === "ArrowUp") {
        e.preventDefault();
        editorBridge.onMoveNode(selectedNodeId, activeRegion, "up");
      } else if (e.altKey && e.key === "ArrowDown") {
        e.preventDefault();
        editorBridge.onMoveNode(selectedNodeId, activeRegion, "down");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    handleSave,
    handleUndo,
    handleRedo,
    selectedNodeId,
    activeRegion,
    activeRegionRoot.id,
    editorBridge,
  ]);

  const handleUpdateNodeStyle = useCallback(
    (updates: Partial<NodeStyle>) => {
      if (!selectedNodeId) return;
      mutateRegion(activeRegion, (root) =>
        updateNode(root, selectedNodeId, (n) => ({
          ...n,
          style: { ...n.style, ...updates },
        })),
      );
    },
    [selectedNodeId, activeRegion, mutateRegion],
  );

  const handleUpdateNodeProps = useCallback(
    (updates: Record<string, unknown>) => {
      if (!selectedNodeId) return;
      mutateRegion(activeRegion, (root) =>
        updateNode(root, selectedNodeId, (n) => ({
          ...n,
          props: { ...n.props, ...updates },
        })),
      );
    },
    [selectedNodeId, activeRegion, mutateRegion],
  );

  const handleUpdatePartStyle = useCallback(
    (partKey: string, updates: Partial<NodeStyle>) => {
      if (!selectedNodeId) return;
      mutateRegion(activeRegion, (root) =>
        updateNode(root, selectedNodeId, (n) => {
          const existing = n.partStyles?.[partKey] ?? {};
          const merged: Partial<NodeStyle> = { ...existing, ...updates };
          for (const k of Object.keys(merged) as Array<keyof NodeStyle>) {
            if (merged[k] === undefined) {
              delete merged[k];
            }
          }
          const nextPartStyles = { ...(n.partStyles ?? {}), [partKey]: merged };
          if (Object.keys(merged).length === 0) {
            delete nextPartStyles[partKey];
          }
          return {
            ...n,
            partStyles:
              Object.keys(nextPartStyles).length > 0 ? nextPartStyles : undefined,
          };
        }),
      );
    },
    [selectedNodeId, activeRegion, mutateRegion],
  );

  const handleResetPartStyle = useCallback(
    (partKey: string) => {
      if (!selectedNodeId) return;
      mutateRegion(activeRegion, (root) =>
        updateNode(root, selectedNodeId, (n) => {
          if (!n.partStyles?.[partKey]) return n;
          const nextPartStyles = { ...n.partStyles };
          delete nextPartStyles[partKey];
          return {
            ...n,
            partStyles:
              Object.keys(nextPartStyles).length > 0 ? nextPartStyles : undefined,
          };
        }),
      );
    },
    [selectedNodeId, activeRegion, mutateRegion],
  );

  const handleUpdatePageMeta = useCallback(
    (pageId: string, updates: Partial<StorefrontPage["meta"]>) => {
      commitDesign((prev) => ({
        ...prev,
        pages: prev.pages.map((p) =>
          p.id === pageId ? { ...p, meta: { ...p.meta, ...updates } } : p,
        ),
      }));
    },
    [commitDesign],
  );

  const handleApplyTemplate = (tpl: StorefrontTemplate) => {
    const next = tpl.build(
      storeId ?? "unknown",
      storefront?.name ?? design.storefrontName,
    );
    commitDesign(() => next);
    setActivePageId(next.pages[0].id);
    setActiveRegion("page");
    setSelectedNodeId(null);
    setShowTemplates(false);
    toast.success(`Applied "${tpl.name}" template`);
  };

  const handleCreatePage = (title: string, slug: string) => {
    const normalizedSlug = normalizePageSlug(slug);
    const reserved = ["/", "/products", "/payment-callback", "/404"];
    if (
      reserved.includes(normalizedSlug) ||
      normalizedSlug.startsWith("/products/")
    ) {
      toast.error(`The path "${normalizedSlug}" is reserved.`);
      return;
    }
    if (
      design.pages.some((p) => normalizePageSlug(p.slug) === normalizedSlug)
    ) {
      toast.error(`A page with path "${normalizedSlug}" already exists.`);
      return;
    }

    const newPage: StorefrontPage = {
      id: uid("page"),
      slug: normalizedSlug,
      title,
      kind: "custom",
      meta: { title, description: `${title} page` },
      root: {
        id: uid("root"),
        type: "section",
        name: "Page Root",
        props: {},
        style: {
          display: "flex",
          flexDirection: "column",
          backgroundColor: design.theme.colors.background,
        },
        children: [
          {
            id: uid("sec"),
            type: "section",
            name: "Hero Band",
            props: {},
            style: {
              paddingTop: "64px",
              paddingBottom: "64px",
              paddingLeft: "24px",
              paddingRight: "24px",
              backgroundColor: design.theme.colors.surface,
            },
            children: [
              {
                id: uid("cnt"),
                type: "container",
                name: "Container",
                props: {},
                style: {
                  maxWidth: "900px",
                  marginLeft: "auto",
                  marginRight: "auto",
                  display: "flex",
                  flexDirection: "column",
                  gap: "12px",
                },
                children: [
                  {
                    id: uid("hdg"),
                    type: "heading",
                    name: "Page Title",
                    props: { text: title, level: "h1" },
                    style: {
                      fontSize: "42px",
                      fontWeight: "700",
                      letterSpacing: "-0.03em",
                    },
                  },
                  {
                    id: uid("txt"),
                    type: "text",
                    name: "Intro",
                    props: {
                      text: "Double-click any text block to edit inline, or insert containers and commerce widgets from the left panel.",
                    },
                    style: {
                      fontSize: "16px",
                      color: design.theme.colors.textMuted,
                    },
                  },
                ],
              },
            ],
          },
        ],
      },
    };
    commitDesign((prev) => ({ ...prev, pages: [...prev.pages, newPage] }));
    setActivePageId(newPage.id);
    setActiveRegion("page");
    setSelectedNodeId(null);
  };

  const handleDeletePage = (pageId: string) => {
    commitDesign((prev) => {
      const remaining = prev.pages.filter((p) => p.id !== pageId);
      if (activePageId === pageId && remaining[0]) {
        setActivePageId(remaining[0].id);
      }
      return { ...prev, pages: remaining };
    });
    setSelectedNodeId(null);
  };

  const canvasMaxWidth =
    breakpoint === "desktop"
      ? "100%"
      : breakpoint === "tablet"
        ? "768px"
        : "390px";

  const currentProduct =
    storefrontProducts.find((p) => p.product_id === selectedProductId) ??
    storefrontProducts[0];

  return (
    <div className="h-screen flex flex-col bg-zinc-100 text-zinc-950 overflow-hidden">
      {/* Studio 3-Zone Top Bar */}
      <header className="h-11 shrink-0 border-b border-zinc-200 bg-white px-3 flex items-center justify-between gap-3">
        {/* Left: Exit + Store Name + Sync Status */}
        <div className="flex items-center gap-2 min-w-0">
          <Button
            variant="ghost"
            size="sm"
            className="h-7 px-2"
            onClick={() => navigate(-1)}
          >
            <ArrowLeft className="h-3.5 w-3.5 mr-1" />
            Exit
          </Button>
          <div className="h-4 w-px bg-zinc-200" />
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs font-semibold truncate">
              {storefront?.name ?? design.storefrontName}
            </span>
            <Badge
              variant={isDirty ? "warning" : "outline"}
              className="text-[10px]"
            >
              {isDirty ? "Unsaved" : "Saved"}
            </Badge>
          </div>
        </div>

        {/* Center: Page Switcher + Viewport Breakpoints */}
        <div className="flex items-center gap-2">
          <Select
            value={
              activeRegion === "header"
                ? "__header__"
                : activeRegion === "footer"
                  ? "__footer__"
                  : activePage.id
            }
            onValueChange={(val) => {
              if (val === "__header__") {
                setActiveRegion("header");
                setSelectedNodeId(design.globals.header.id);
              } else if (val === "__footer__") {
                setActiveRegion("footer");
                setSelectedNodeId(design.globals.footer.id);
              } else {
                setActiveRegion("page");
                setActivePageId(val);
                setSelectedNodeId(null);
              }
            }}
          >
            <SelectTrigger className="h-7 w-44 text-xs bg-zinc-50">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-white">
              {design.pages.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.title} ({p.slug})
                </SelectItem>
              ))}
              <SelectItem value="__header__">Global Header</SelectItem>
              <SelectItem value="__footer__">Global Footer</SelectItem>
            </SelectContent>
          </Select>

          <div className="flex items-center gap-0.5 rounded-lg bg-zinc-100 p-0.5">
            {(
              [
                ["desktop", Monitor, "Desktop"],
                ["tablet", Tablet, "Tablet (768px)"],
                ["mobile", Smartphone, "Mobile (390px)"],
              ] as const
            ).map(([bp, Icon, title]) => (
              <Button
                key={bp}
                variant={breakpoint === bp ? "default" : "ghost"}
                size="sm"
                title={title}
                onClick={() => setBreakpoint(bp)}
                className="h-7 w-7 p-0"
              >
                <Icon className="h-3.5 w-3.5" />
              </Button>
            ))}
          </div>
        </div>

        {/* Right: Undo/Redo | Preview | Save */}
        <div className="flex items-center gap-1.5">
          <div className="flex items-center gap-0.5 rounded-lg bg-zinc-100 p-0.5">
            <Button
              variant="ghost"
              size="sm"
              disabled={!canUndo}
              onClick={handleUndo}
              title="Undo (Ctrl+Z)"
              className="h-7 w-7 p-0"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={!canRedo}
              onClick={handleRedo}
              title="Redo (Ctrl+Shift+Z)"
              className="h-7 w-7 p-0"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </Button>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="h-7 px-2.5"
            onClick={() => setShowPreview(true)}
          >
            <Eye className="h-3.5 w-3.5 mr-1.5" />
            Preview
          </Button>
          <Button
            variant={isDirty ? "primary" : "outline"}
            size="sm"
            className="h-7 px-2.5"
            onClick={handleSave}
            loading={saveMutation.isPending}
          >
            {isDirty ? (
              <>
                <Save className="h-3.5 w-3.5 mr-1.5" />
                Save
              </>
            ) : (
              <>
                <Check className="h-3.5 w-3.5 mr-1.5" />
                Saved
              </>
            )}
          </Button>
        </div>
      </header>

      {/* Studio Workspace */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        <LeftPanel
          design={design}
          activePageId={activePage.id}
          activeRegion={activeRegion}
          selectedNodeId={selectedNodeId}
          selectedPartKey={selectedPartKey}
          activeDrawer={activeDrawer}
          onChangeDrawer={setActiveDrawer}
          onOpenTemplates={() => {
            setTemplatesTab("starter");
            setShowTemplates(true);
          }}
          onSelectPage={(id) => {
            setActiveRegion("page");
            setActivePageId(id);
            setSelectedNodeId(null);
            setSelectedPartKey(null);
          }}
          onSelectRegion={(reg, nodeId) => {
            setActiveRegion(reg);
            setSelectedNodeId(nodeId ?? null);
            setSelectedPartKey(null);
          }}
          onSelectNode={(id, reg) => {
            setActiveRegion(reg);
            setSelectedNodeId(id);
            setSelectedPartKey(null);
          }}
          onSelectPart={(id, partKey, reg) => {
            setActiveRegion(reg);
            setSelectedNodeId(id);
            setSelectedPartKey(partKey);
          }}
          onToggleVisibility={(id, reg) =>
            mutateRegion(reg, (root) =>
              updateNode(root, id, (n) => ({ ...n, hidden: !n.hidden })),
            )
          }
          onDuplicateNode={editorBridge.onDuplicateNode}
          onDeleteNode={editorBridge.onDeleteNode}
          onInsertNode={handleInsertNode}
          onCreatePage={handleCreatePage}
          onDeletePage={handleDeletePage}
          onUpdatePageMeta={handleUpdatePageMeta}
          onUpdateTheme={(theme: ThemeTokens) =>
            commitDesign((prev) => ({ ...prev, theme }))
          }
        />

        {/* Center Live WYSIWYG Canvas */}
        <div
          onClick={() => {
            setSelectedNodeId(null);
            setSelectedPartKey(null);
          }}
          className={`flex-1 overflow-auto flex justify-center bg-[#EBECEE] ${
            breakpoint === "desktop" ? "p-0" : "py-3 px-2"
          }`}
        >
          <div
            style={{ maxWidth: canvasMaxWidth }}
            className={`w-full h-fit min-h-full bg-white overflow-hidden transition-all duration-200 ${
              breakpoint === "desktop"
                ? ""
                : "shadow-lg rounded-md border border-zinc-200"
            }`}
          >
            <StorefrontProvider
              storefrontId={storeId ?? "preview"}
              mode="preview"
            >
              <StorefrontRenderer
                design={design}
                page={activePage}
                storefrontProducts={storefrontProducts}
                currentProduct={
                  activePage.kind === "product_detail"
                    ? currentProduct
                    : undefined
                }
                forcedBreakpoint={breakpoint}
                editor={editorBridge}
                productSelector={
                  activePage.kind === "product_detail" &&
                  storefrontProducts.length > 0 ? (
                    <div className="flex items-center gap-2">
                      <span>Preview Product:</span>
                      <Select
                        value={currentProduct?.product_id ?? ""}
                        onValueChange={setSelectedProductId}
                      >
                        <SelectTrigger className="h-7 w-56 bg-zinc-800 border-zinc-700 text-xs text-white">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="bg-white">
                          {storefrontProducts.map((p) => (
                            <SelectItem key={p.product_id} value={p.product_id}>
                              {p.product_name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  ) : undefined
                }
              />
            </StorefrontProvider>
          </div>
        </div>

        {selectedNode && (
          <InspectorPanel
            selectedNode={selectedNode}
            selectedPartKey={selectedPartKey}
            nodePath={nodePath}
            theme={design.theme}
            onSelectNodeId={(id) => {
              setSelectedNodeId(id);
              setSelectedPartKey(null);
            }}
            onSelectPartKey={setSelectedPartKey}
            onUpdateNodeStyle={handleUpdateNodeStyle}
            onUpdateNodeProps={handleUpdateNodeProps}
            onUpdatePartStyle={handleUpdatePartStyle}
            onResetPartStyle={handleResetPartStyle}
            onRenameNode={(name) => {
              if (!selectedNodeId) return;
              mutateRegion(activeRegion, (root) =>
                updateNode(root, selectedNodeId, (n) => ({ ...n, name })),
              );
            }}
            onToggleHidden={() => {
              if (!selectedNodeId) return;
              mutateRegion(activeRegion, (root) =>
                updateNode(root, selectedNodeId, (n) => ({
                  ...n,
                  hidden: !n.hidden,
                })),
              );
            }}
            onClose={() => {
              setSelectedNodeId(null);
              setSelectedPartKey(null);
            }}
          />
        )}
      </div>

      {/* Preview Dialog */}
      <PreviewDialog
        open={showPreview}
        onClose={() => setShowPreview(false)}
        design={design}
        activePageId={activePage.id}
        onPageChange={(id) => setActivePageId(id)}
        storefrontProducts={storefrontProducts}
        onOpenStandalonePreview={() =>
          window.open(
            `/storefronts/${storeId}/preview?page=${encodeURIComponent(
              activePage.slug || activePage.kind,
            )}`,
            "_blank",
          )
        }
      />

      {/* Templates & Template Marketplace Modal */}
      <Dialog open={showTemplates} onOpenChange={setShowTemplates}>
        <DialogContent className="max-w-3xl bg-white">
          <DialogHeader>
            <DialogTitle>Storefront Templates</DialogTitle>
            <DialogDescription>
              Switch to a starter template or preview upcoming themes from the Oja Template Marketplace.
            </DialogDescription>
          </DialogHeader>

          <div className="flex items-center gap-1 rounded-lg bg-zinc-100 p-1 w-fit">
            <button
              type="button"
              onClick={() => setTemplatesTab("starter")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                templatesTab === "starter"
                  ? "bg-white text-zinc-950 shadow-xs"
                  : "text-zinc-600 hover:text-zinc-900"
              }`}
            >
              Starter Templates
            </button>
            <button
              type="button"
              onClick={() => setTemplatesTab("marketplace")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                templatesTab === "marketplace"
                  ? "bg-white text-zinc-950 shadow-xs"
                  : "text-zinc-600 hover:text-zinc-900"
              }`}
            >
              <Store className="h-3.5 w-3.5" />
              Template Marketplace
              <Badge variant="outline" className="text-[9px] px-1.5 py-0">
                Soon
              </Badge>
            </button>
          </div>

          {templatesTab === "starter" ? (
            <div className="grid gap-4 sm:grid-cols-3 pt-1">
              {STOREFRONT_TEMPLATES.map((tpl) => (
                <div
                  key={tpl.id}
                  className="flex flex-col justify-between rounded-xl border border-zinc-200 p-4 hover:border-zinc-400 transition-colors"
                >
                  <div>
                    <div className="text-sm font-semibold text-zinc-900">
                      {tpl.name}
                    </div>
                    <p className="mt-1 text-xs text-zinc-500 leading-relaxed">
                      {tpl.description}
                    </p>
                  </div>
                  <Button
                    variant="primary"
                    size="sm"
                    className="mt-4 w-full"
                    onClick={() => handleApplyTemplate(tpl)}
                  >
                    Apply Template
                  </Button>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-3 pt-1">
              <div className="flex items-center gap-2.5 rounded-xl border border-blue-100 bg-blue-50/70 px-3.5 py-2.5 text-xs text-blue-900">
                <Sparkles className="h-4 w-4 shrink-0 text-blue-600" />
                <span>
                  The <strong>Oja Template Marketplace</strong> is coming soon — browse, install, and customize designer-crafted multi-page storefronts with one click.
                </span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  {
                    name: "Lagos Streetwear",
                    category: "Fashion & Apparel",
                    description:
                      "Lookbook hero, drop countdown banner, sticky quick-buy cards, and editorial size guides.",
                  },
                  {
                    name: "Artisan Bakery",
                    category: "Food & Beverage",
                    description:
                      "Warm photography grids, menu categories, delivery zone FAQ page, and seasonal bundles.",
                  },
                  {
                    name: "Beauty Atelier",
                    category: "Skincare & Wellness",
                    description:
                      "Ingredient story sections, routine comparison rows, and minimalist product galleries.",
                  },
                  {
                    name: "Tech Hardware Pro",
                    category: "Electronics & Gear",
                    description:
                      "Spec sheets, high-contrast bento specs showcase, warranty page, and accessories upsells.",
                  },
                ].map((item) => (
                  <div
                    key={item.name}
                    className="flex flex-col justify-between rounded-xl border border-dashed border-zinc-300 bg-zinc-50/60 p-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-zinc-900">
                          {item.name}
                        </span>
                        <Badge variant="outline" className="text-[10px]">
                          Coming Soon
                        </Badge>
                      </div>
                      <div className="text-[11px] font-medium text-zinc-400 mt-0.5">
                        {item.category}
                      </div>
                      <p className="mt-1.5 text-xs text-zinc-500 leading-relaxed">
                        {item.description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
