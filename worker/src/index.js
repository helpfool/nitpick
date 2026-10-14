/* Serves the download page at helpfool.dev/nitpick, and Nitpick.exe as a download.
   The old address, nitpick.helpfool.dev, answers every path with a 301 to here. */
const HOME = "https://helpfool.dev";
const BASE = "/nitpick";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.hostname === "nitpick.helpfool.dev") {
      return Response.redirect(HOME + BASE + url.pathname + url.search, 301);
    }
    if (url.hostname === "www.helpfool.dev") {
      return Response.redirect(HOME + url.pathname + url.search, 301);
    }

    // the page loads its files relative to /nitpick/
    if (url.pathname === BASE) {
      return Response.redirect(url.origin + BASE + "/" + url.search, 301);
    }
    // the route also matches paths like /nitpicky: hand those to the main site
    if (!url.pathname.startsWith(BASE + "/")) return fetch(request);

    const path = url.pathname.slice(BASE.length);
    const asset = p => env.ASSETS.fetch(new URL(p, url.origin).toString());

    if (path === "/download") {
      const exe = await asset("/Nitpick.exe");
      if (!exe.ok) return new Response("Not available", { status: 404 });
      const h = new Headers();
      h.set("Content-Type", "application/octet-stream");
      h.set("Content-Disposition", 'attachment; filename="Nitpick.exe"');
      h.set("Cache-Control", "public, max-age=300");
      const len = exe.headers.get("content-length");
      if (len) h.set("Content-Length", len);
      return new Response(exe.body, { status: 200, headers: h });
    }

    // /reference was the old name. Kept so published links still land.
    if (path === "/reference" || path === "/reference/") {
      return Response.redirect(url.origin + BASE + "/design-system", 301);
    }

    // The design system, rendered rather than served as source.
    if (path === "/design-system" || path === "/design-system/") {
      const ref = await asset("/design-system.html");
      if (!ref.ok) return new Response("Not available", { status: 404 });
      const h = new Headers();
      h.set("Content-Type", "text/html; charset=utf-8");
      h.set("Cache-Control", "public, max-age=300");
      return new Response(ref.body, { status: 200, headers: h });
    }

    const res = await env.ASSETS.fetch(new Request(new URL(path + url.search, url.origin), request));

    // the asset layer's own redirects (e.g. /index.html to /) point at the root; keep them under /nitpick
    const loc = res.headers.get("Location");
    if (!loc) return res;
    const to = new URL(loc, url.origin);
    if (to.origin !== url.origin || to.pathname.startsWith(BASE + "/")) return res;
    const out = new Response(res.body, res);
    out.headers.set("Location", BASE + to.pathname + to.search);
    return out;
  },
};
