import type { Config, Context } from "@netlify/functions";
import { getStore } from "@netlify/blobs";
import seed from "./seed.json";

// Čtení je veřejné (rodina), zápis vyžaduje heslo editora v hlavičce x-edit-key.
// Heslo je v proměnné prostředí EDIT_PASSWORD (nastavuje se v Netlify, ne v kódu).

const STATES = ["nápad", "v přípravě", "hotovo"];
const ID_RE = /^[A-Za-z0-9_-]{1,40}$/;
const MAX_IMG = 2 * 1024 * 1024;

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function isEditor(req: Request): boolean | null {
  const pwd = Netlify.env.get("EDIT_PASSWORD");
  if (!pwd) return null; // heslo není nastavené
  const given = req.headers.get("x-edit-key") || "";
  return safeEqual(given, pwd);
}

const str = (v: unknown, max = 6000) => (typeof v === "string" ? v.slice(0, max) : "");
const int = (v: unknown, min: number, max: number) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : 0;
};

function clean(id: string, b: any) {
  const zdroj = str(b?.zdroj, 500);
  const imgUrl = str(b?.imgUrl, 200);
  const imgId = str(b?.imgId, 60);
  const stav = str(b?.stav, 20);
  return {
    id,
    nazev: str(b?.nazev, 150) || "Bez názvu",
    kategorie: str(b?.kategorie, 60),
    stav: STATES.includes(stav) ? stav : "nápad",
    datum: /^\d{4}-\d{2}-\d{2}$/.test(str(b?.datum, 10)) ? str(b?.datum, 10) : "",
    hodnoceni: int(b?.hodnoceni, 0, 5),
    doba: str(b?.doba, 120),
    zakladObjem: int(b?.zakladObjem, 0, 20000),
    zdroj: /^https:\/\//.test(zdroj) ? zdroj : "",
    ingredience: str(b?.ingredience),
    postup: str(b?.postup),
    upravit: str(b?.upravit),
    imgId: ID_RE.test(imgId) ? imgId : "",
    imgUrl: /^\/img\/[A-Za-z0-9._-]+$/.test(imgUrl) ? imgUrl : "",
  };
}

const dataStore = () => getStore({ name: "recepty", consistency: "strong" });
const imgStore = () => getStore({ name: "fotky", consistency: "strong" });

async function loadAll(): Promise<any[]> {
  const store = dataStore();
  let rows = (await store.get("recipes", { type: "json" })) as any[] | null;
  if (!Array.isArray(rows)) {
    rows = seed as any[];
    await store.setJSON("recipes", rows);
  }
  return rows;
}

export default async (req: Request, context: Context) => {
  const url = new URL(req.url);
  const parts = url.pathname.replace(/^\/api\/?/, "").split("/").filter(Boolean);
  const [res, id] = parts;
  const method = req.method;

  try {
    // GET /api/recipes
    if (res === "recipes" && !id && method === "GET") {
      return json(await loadAll());
    }

    // GET /api/img/:id
    if (res === "img" && id && method === "GET") {
      if (!ID_RE.test(id)) return json({ error: "bad id" }, 400);
      const entry = await imgStore().getWithMetadata(id, { type: "arrayBuffer" });
      if (!entry) return new Response("Not found", { status: 404 });
      return new Response(entry.data, {
        headers: {
          "content-type": String(entry.metadata?.type || "image/jpeg"),
          "cache-control": "public, max-age=31536000, immutable",
        },
      });
    }

    // Vše níže vyžaduje heslo editora
    const auth = isEditor(req);
    if (auth === null) return json({ error: "EDIT_PASSWORD není nastavené" }, 503);
    if (!auth) return json({ error: "špatné heslo" }, 401);

    if (res === "login" && method === "POST") return json({ ok: true });

    if (res === "recipes" && id && method === "PUT") {
      if (!ID_RE.test(id)) return json({ error: "bad id" }, 400);
      const body = await req.json().catch(() => null);
      if (!body || typeof body !== "object") return json({ error: "bad body" }, 400);
      const rows = await loadAll();
      const item = clean(id, body);
      const i = rows.findIndex((r) => r.id === id);
      if (i >= 0) rows[i] = item;
      else rows.push(item);
      await dataStore().setJSON("recipes", rows);
      return json(item);
    }

    if (res === "recipes" && id && method === "DELETE") {
      if (!ID_RE.test(id)) return json({ error: "bad id" }, 400);
      const rows = (await loadAll()).filter((r) => r.id !== id);
      await dataStore().setJSON("recipes", rows);
      return json({ ok: true });
    }

    if (res === "img" && id && method === "PUT") {
      if (!ID_RE.test(id)) return json({ error: "bad id" }, 400);
      const type = req.headers.get("content-type") || "";
      if (!/^image\/(jpeg|png|webp)$/.test(type)) return json({ error: "jen jpeg/png/webp" }, 415);
      const buf = await req.arrayBuffer();
      if (buf.byteLength === 0 || buf.byteLength > MAX_IMG) return json({ error: "obrázek je prázdný nebo příliš velký" }, 413);
      await imgStore().set(id, buf, { metadata: { type } });
      return json({ ok: true, imgId: id });
    }

    return json({ error: "not found" }, 404);
  } catch (e) {
    console.error("api error", e);
    return json({ error: "chyba serveru" }, 500);
  }
};

export const config: Config = { path: "/api/*" };
