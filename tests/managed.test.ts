import { managedStockImages, stockInventory } from "@absolutejs/stock-images";
import { createUnsplashProvider } from "../unsplash/src/index.js";
import { createPexelsProvider } from "../pexels/src/index.js";
import { test, expect } from "bun:test";
const pexels = {
  id: 1,
  width: 1200,
  height: 800,
  url: "https://www.pexels.com/photo/test-1/",
  photographer: "Test Person",
  photographer_url: "https://www.pexels.com/@test",
  alt: "A reformer machine",
  src: {
    original: "https://images.pexels.com/photos/1/a.jpg",
    large2x: "https://images.pexels.com/photos/1/a.jpg?w=1000",
    medium: "https://images.pexels.com/photos/1/a.jpg?w=300",
  },
};
const unsplash = {
  id: "abc",
  width: 1200,
  height: 800,
  alt_description: "Pilates equipment",
  description: null,
  urls: {
    raw: "https://images.unsplash.com/photo-abc?ixid=keep",
    regular: "https://images.unsplash.com/photo-abc?w=1000&ixid=keep",
    small: "https://images.unsplash.com/photo-abc?w=300&ixid=keep",
  },
  links: {
    html: "https://unsplash.com/photos/abc",
    download_location: "https://api.unsplash.com/photos/abc/download?ixid=keep",
  },
  user: { name: "Test Person", links: { html: "https://unsplash.com/@test" } },
};

for (const u of [true, false]) {
  test(
    "managed selection verifies metadata and resumes only by receipt " +
      (u ? "unsplash" : "pexels"),
    async () => {
      let calls = 0,
        notified = 0,
        insert = 0,
        drift = false;
      const options = {
        apiKey: "fixture",
        appName: "studio",
        singleAttempt: true as const,
        transport: async (url: URL, init: RequestInit) => {
          expect(init.redirect).toBe("error");
          calls++;
          if (url.pathname.endsWith("/download")) {
            notified++;
            return Response.json({ url: unsplash.urls.raw });
          }
          if (url.pathname.includes("search"))
            return Response.json(
              u
                ? { results: [unsplash], total: 1, total_pages: 1 }
                : { photos: [pexels], total_results: 1, page: 1, per_page: 12 },
            );
          const p = u ? unsplash : pexels;
          return Response.json(drift ? { ...p, width: 4 } : p);
        },
      };
      const provider = u
        ? createUnsplashProvider(options)
        : createPexelsProvider(options);
      let st: any;
      const expires = Date.now() + 60000;
      const api = managedStockImages({
        route: "studio",
        providers: [provider],
        ledger: {
          protected: true,
          async transaction(_, fn) {
            const c = await fn(structuredClone(st));
            if (c.next) st = c.next;
            return c.value;
          },
        },
        identity: async () => ({ tenant: "t", project: "p", actor: "a" }),
        authorize: async () => true,
        approve: async () => ({ key: "k", approval: "g", expires }),
        review: async () => true,
        insert: async (e, guard) => {
          await guard();
          expect(e.input.image.attribution.required).toBe(true);
          insert++;
        },
        lookup: async (e) =>
          insert
            ? { binding: e.binding, revision: "2", evidence: "lookup" }
            : null,
      });
      await api.adopt([], stockInventory([]).digest, {
        operator: "a",
        reason: "empty",
        evidence: "ref",
      });
      expect((await api.search({ query: "test" })).results[0]?.ok).toBe(true);
      const image = await api.get(provider.id, u ? "abc" : "1");
      const selection = {
        target: "page",
        revision: "1",
        placement: "banner",
        image,
      };
      drift = true;
      await expect(api.select(selection)).rejects.toThrow();
      expect(notified + insert).toBe(0);
      drift = false;
      const result = await api.select(selection);
      expect(result?.receipt?.revision).toBe("2");
      const before = calls;
      expect(await api.select(selection)).toEqual(result);
      expect(calls).toBe(before);
      expect(notified).toBe(u ? 1 : 0);
      expect(insert).toBe(1);
    },
  );
}
import {
  managedBlobStore,
  postgresCatalog,
  catalogDDL,
} from "@absolutejs/blob/managed";
import { localBlobStore } from "@absolutejs/blob/local";
import { SQL } from "bun";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
(process.env.STOCK_TEST_DATABASE_URL ? test : test.skip)(
  "Pexels imports one verified version through managed Blob",
  async () => {
    const root = await mkdtemp(join(tmpdir(), "stock-import-"));
    const db = new SQL(process.env.STOCK_TEST_DATABASE_URL!);
    try {
      await db.unsafe(catalogDDL);
      const identity = async () => ({
        tenant: crypto.randomUUID(),
        actor: "a",
        project: "p",
      });
      const scope = await identity();
      const blob = managedBlobStore({
        backend: "disk",
        catalog: postgresCatalog(db),
        store: localBlobStore({ access: "fixture", root }),
        identity: async () => ({ ...scope, environment: "test" }),
        authorize: async () => true,
        verify: async () => true,
      });
      const limit = { bytes: 1024, uploads: 3, objects: 4 };
      const sha = (x: Uint8Array | string) =>
        createHash("sha256").update(x).digest("hex");
      const review = { operator: "a", reason: "empty", evidence: "ref" };
      await blob.open({
        inventory: sha("empty"),
        quarantine: [],
        tenant: limit,
        project: limit,
        review,
      });
      const bytes = Uint8Array.from([255, 216, 255, 217]);
      let state: any;
      const api = managedStockImages({
        providers: [
          createPexelsProvider({
            apiKey: "stub",
            singleAttempt: true,
            transport: async () => Response.json(pexels),
          }),
        ],
        route: "test",
        ledger: {
          protected: true,
          async transaction(_, fn) {
            const c = await fn(structuredClone(state));
            if (c.next) state = c.next;
            return c.value;
          },
        },
        media: {
          blob,
          singleAttempt: true,
          validate: async () => true,
          transport: async () =>
            new Response(bytes, { headers: { "content-type": "image/jpeg" } }),
        },
        identity: async () => scope,
        authorize: async () => true,
        review: async () => true,
        approve: async () => ({
          key: "key",
          approval: "grant",
          expires: Date.now() + 60000,
        }),
        insert: async (_, check) => {
          await check();
        },
        lookup: async (e) => ({
          revision: "2",
          binding: e.binding,
          evidence: "ref",
        }),
      });
      await api.adopt([], stockInventory([]).digest, review);
      const image = await api.get("pexels", "1");
      const request = {
        image,
        target: "doc",
        placement: "hero",
        revision: "1",
        copy: { bytes: bytes.length, sha256: sha(bytes) },
      };
      const receipt = await api.select(request);
      expect(receipt?.file?.sha256).toBe(sha(bytes));
      expect(await api.select(request)).toEqual(receipt);
      expect(await blob.list()).toHaveLength(1);
    } finally {
      await db.close();
      await rm(root, { recursive: true, force: true });
    }
  },
);
