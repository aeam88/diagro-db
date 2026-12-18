"use client";

import * as Y from "yjs";
import { IndexeddbPersistence } from "y-indexeddb";

import { useDiagramStore } from "@/features/canvas/store";

const ROOM_PREFIX = "diagro:collab:";

let ydoc: Y.Doc | null = null;
let persistence: IndexeddbPersistence | null = null;
let channel: BroadcastChannel | null = null;
let unsubscribe: (() => void) | null = null;
let applyingRemote = false;
let lastLocalNodes: unknown = null;
let lastLocalEdges: unknown = null;

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let index = 0; index < bytes.length; index += 1) {
    binary += String.fromCharCode(bytes[index]);
  }
  return btoa(binary);
}

function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

export function isCollabActive(): boolean {
  return ydoc !== null;
}

export function startCollab(): void {
  if (ydoc || typeof window === "undefined") return;

  const room = `${ROOM_PREFIX}${useDiagramStore.getState().diagram.id}`;
  const doc = new Y.Doc();
  ydoc = doc;
  const store = doc.getMap("diagram");

  persistence = new IndexeddbPersistence(room, doc);

  persistence.whenSynced.then(() => {
    if (ydoc !== doc) return;

    const current = useDiagramStore.getState().diagram;
    doc.transact(() => {
      if (store.get("nodes") === undefined) store.set("nodes", current.nodes);
      if (store.get("edges") === undefined) store.set("edges", current.edges);
    });
    lastLocalNodes = current.nodes;
    lastLocalEdges = current.edges;

    unsubscribe = useDiagramStore.subscribe((state) => {
      if (applyingRemote) return;
      const { nodes, edges } = state.diagram;
      if (nodes !== lastLocalNodes) store.set("nodes", nodes);
      if (edges !== lastLocalEdges) store.set("edges", edges);
      lastLocalNodes = nodes;
      lastLocalEdges = edges;
    });

    store.observe(() => {
      if (applyingRemote) return;
      const nodes = store.get("nodes");
      const edges = store.get("edges");
      if (!Array.isArray(nodes) || !Array.isArray(edges)) return;

      const local = useDiagramStore.getState().diagram;
      if (nodes === local.nodes && edges === local.edges) return;

      applyingRemote = true;
      useDiagramStore.setState({
        diagram: { ...local, nodes, edges },
      });
      lastLocalNodes = nodes;
      lastLocalEdges = edges;
      applyingRemote = false;
    });

    channel = new BroadcastChannel(room);
    channel.onmessage = (event) => {
      if (typeof event.data === "string" && event.data.startsWith("update:")) {
        Y.applyUpdate(doc, base64ToBytes(event.data.slice(7)), "remote");
      }
    };
    doc.on("update", (update: Uint8Array, origin: unknown) => {
      if (origin === "remote") return;
      channel?.postMessage(`update:${bytesToBase64(update)}`);
    });
  });
}

export function stopCollab(): void {
  unsubscribe?.();
  unsubscribe = null;
  channel?.close();
  channel = null;
  void persistence?.destroy();
  persistence = null;
  ydoc?.destroy();
  ydoc = null;
  applyingRemote = false;
  lastLocalNodes = null;
  lastLocalEdges = null;
}
