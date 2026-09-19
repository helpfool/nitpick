/* Serves the download page, and Nitpick.exe as a download.
   Everything else falls through to the static assets. */
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/download") {
      const exe = await env.ASSETS.fetch(new URL("/Nitpick.exe", url).toString());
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
    if (url.pathname === "/reference" || url.pathname === "/reference/") {
      return Response.redirect(new URL("/design-system", url).toString(), 301);
    }

    // The design system, rendered rather than served as source. Cloudflare's
    // asset layer answers /design-system first while html_handling is on; this
    // is what serves it if that ever changes.
    if (url.pathname === "/design-system" || url.pathname === "/design-system/") {
      const ref = await env.ASSETS.fetch(new URL("/design-system.html", url).toString());
      if (!ref.ok) return new Response("Not available", { status: 404 });
      const h = new Headers();
      h.set("Content-Type", "text/html; charset=utf-8");
      h.set("Cache-Control", "public, max-age=300");
      return new Response(ref.body, { status: 200, headers: h });
    }

    return env.ASSETS.fetch(request);
  },
};
