import type {
  Breakpoint,
  CanvasNode,
  DropPosition,
  NodeStyle,
  NodeType,
  PageKind,
  StorefrontDesign,
  StorefrontPage,
} from "./types";

export function uid(prefix = "node"): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

const CONTAINER_TYPES = new Set<NodeType>([
  "section",
  "container",
  "stack",
  "grid",
]);

export function isContainerType(type: NodeType): boolean {
  return CONTAINER_TYPES.has(type);
}

export function cloneNodeWithFreshIds(node: CanvasNode): CanvasNode {
  return {
    ...structuredClone(node),
    id: uid(node.type),
    children: node.children?.map(cloneNodeWithFreshIds),
  };
}

export function findNode(root: CanvasNode, nodeId: string): CanvasNode | null {
  if (root.id === nodeId) return root;
  if (!root.children) return null;
  for (const child of root.children) {
    const found = findNode(child, nodeId);
    if (found) return found;
  }
  return null;
}

export function findParent(
  root: CanvasNode,
  nodeId: string,
): CanvasNode | null {
  if (!root.children) return null;
  for (const child of root.children) {
    if (child.id === nodeId) return root;
    const deeper = findParent(child, nodeId);
    if (deeper) return deeper;
  }
  return null;
}

export function updateNode(
  root: CanvasNode,
  nodeId: string,
  updater: (node: CanvasNode) => CanvasNode,
): CanvasNode {
  if (root.id === nodeId) {
    return updater(root);
  }
  if (!root.children) return root;
  let changed = false;
  const nextChildren = root.children.map((child) => {
    const updated = updateNode(child, nodeId, updater);
    if (updated !== child) changed = true;
    return updated;
  });
  return changed ? { ...root, children: nextChildren } : root;
}

export function insertNode(
  root: CanvasNode,
  parentId: string,
  newNode: CanvasNode,
  index?: number,
): CanvasNode {
  if (root.id === parentId) {
    const existing = root.children ? [...root.children] : [];
    const targetIdx =
      index === undefined
        ? existing.length
        : Math.max(0, Math.min(index, existing.length));
    existing.splice(targetIdx, 0, newNode);
    return { ...root, children: existing };
  }
  if (!root.children) return root;
  return {
    ...root,
    children: root.children.map((child) =>
      insertNode(child, parentId, newNode, index),
    ),
  };
}

export function removeNode(root: CanvasNode, nodeId: string): CanvasNode {
  if (root.id === nodeId) return root; // never delete root
  if (!root.children) return root;
  const filtered = root.children
    .filter((child) => child.id !== nodeId)
    .map((child) => removeNode(child, nodeId));
  return { ...root, children: filtered };
}

export function duplicateNode(
  root: CanvasNode,
  nodeId: string,
): { root: CanvasNode; duplicatedId: string | null } {
  if (root.id === nodeId) return { root, duplicatedId: null };
  const parent = findParent(root, nodeId);
  if (!parent || !parent.children) return { root, duplicatedId: null };
  const idx = parent.children.findIndex((c) => c.id === nodeId);
  if (idx === -1) return { root, duplicatedId: null };

  const copy = cloneNodeWithFreshIds(parent.children[idx]);
  copy.name = `${copy.name} Copy`;
  const nextRoot = insertNode(root, parent.id, copy, idx + 1);
  return { root: nextRoot, duplicatedId: copy.id };
}

export function moveNodeSibling(
  root: CanvasNode,
  nodeId: string,
  direction: "up" | "down",
): CanvasNode {
  const parent = findParent(root, nodeId);
  if (!parent || !parent.children) return root;
  const idx = parent.children.findIndex((c) => c.id === nodeId);
  if (idx === -1) return root;
  const target = direction === "up" ? idx - 1 : idx + 1;
  if (target < 0 || target >= parent.children.length) return root;

  return updateNode(root, parent.id, (p) => {
    const list = [...(p.children ?? [])];
    const [moved] = list.splice(idx, 1);
    list.splice(target, 0, moved);
    return { ...p, children: list };
  });
}

export function isDescendant(
  root: CanvasNode,
  ancestorId: string,
  targetId: string,
): boolean {
  const ancestor = findNode(root, ancestorId);
  if (!ancestor || ancestor.id === targetId) return false;
  return Boolean(findNode(ancestor, targetId));
}

export function insertNodeRelative(
  root: CanvasNode,
  targetId: string,
  newNode: CanvasNode,
  position: DropPosition,
): CanvasNode {
  if (position === "inside" || targetId === root.id) {
    const target = findNode(root, targetId);
    if (target && isContainerType(target.type)) {
      return insertNode(root, target.id, newNode);
    }
    return insertNode(root, root.id, newNode);
  }

  const parent = findParent(root, targetId);
  if (!parent || !parent.children) {
    return insertNode(root, root.id, newNode);
  }

  const idx = parent.children.findIndex((c) => c.id === targetId);
  if (idx === -1) return insertNode(root, parent.id, newNode);
  const insertIdx = position === "before" ? idx : idx + 1;
  return insertNode(root, parent.id, newNode, insertIdx);
}

export function moveNodeToTarget(
  root: CanvasNode,
  sourceId: string,
  targetId: string,
  position: DropPosition,
): CanvasNode {
  if (sourceId === targetId || sourceId === root.id) return root;
  if (isDescendant(root, sourceId, targetId)) return root;

  const sourceNode = findNode(root, sourceId);
  if (!sourceNode) return root;

  const withoutSource = removeNode(root, sourceId);
  return insertNodeRelative(withoutSource, targetId, sourceNode, position);
}

export function resolveNodeStyle(
  node: CanvasNode,
  breakpoint: Breakpoint,
): NodeStyle {
  if (breakpoint === "desktop") {
    return node.style;
  }
  if (breakpoint === "tablet") {
    return {
      ...node.style,
      ...(node.responsive?.tablet ?? {}),
    };
  }
  return {
    ...node.style,
    ...(node.responsive?.tablet ?? {}),
    ...(node.responsive?.mobile ?? {}),
  };
}

export function normalizePageSlug(raw: string): string {
  const withoutQuery = raw.split(/[?#]/)[0]?.trim().toLowerCase() ?? "";
  const collapsed = withoutQuery.replace(/\/+/g, "/").replace(/\/+$/, "");
  if (!collapsed || collapsed === "/") return "/";
  return collapsed.startsWith("/") ? collapsed : `/${collapsed}`;
}

export function findPageByKindOrSlug(
  design: StorefrontDesign,
  kindOrSlug: PageKind | string,
): StorefrontPage | undefined {
  if (kindOrSlug !== "custom") {
    const byKind = design.pages.find((p) => p.kind === kindOrSlug);
    if (byKind) return byKind;
  }

  const targetSlug = normalizePageSlug(kindOrSlug);
  return (
    design.pages.find((p) => normalizePageSlug(p.slug) === targetSlug) ??
    design.pages.find((p) => p.id === kindOrSlug)
  );
}

export function getNodePath(root: CanvasNode, nodeId: string): CanvasNode[] {
  if (root.id === nodeId) return [root];
  if (!root.children) return [];
  for (const child of root.children) {
    const subPath = getNodePath(child, nodeId);
    if (subPath.length > 0) return [root, ...subPath];
  }
  return [];
}
