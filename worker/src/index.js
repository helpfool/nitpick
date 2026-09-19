/* Serves the download page. The executable is far too big to be a static
   asset, so it lives in R2 and /download redirects to it there.
   Everything else falls through to the static assets. */

const KEY = (v) => `Nitpick-${v}.exe`;

/* The same shape worker/build.py used to write into version.js. */
function human(n) {
  return n >= 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.round(n / 1024) + " KB";
}

function plain(body, status) {
  return new Response(body + "\n", {
    status,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}

/* The version the site currently advertises. version.js is written from the
   VERSION file by worker/build.py, so the object name follows a release on
   its own and no version is written down anywhere here. */
async function published(env, url) {
  const r = await env.ASSETS.fetch(new URL("/version.js", url).toString());
  if (!r.ok) return { text: "", version: "" };
  const text = await r.text();
  const m = /NIT_VERSION\s*=\s*"([^"]+)"/.exec(text);
  return { text, version: m ? m[1] : "" };
}

/* Uploaded beside the exe, because the page and the app both check the hash. */
async function sha256(env, key, head) {
  const meta = head.customMetadata && head.customMetadata.sha256;
  if (meta) return meta;
  const o = await env.DOWNLOADS.get(key + ".sha256");
  if (!o) return "";
  const first = (await o.text()).trim().split(/\s+/)[0];
  return /^[0-9a-f]{64}$/.test(first) ? first : "";
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/download") {
      const base = (env.DOWNLOAD_BASE || "").replace(/\/+$/, "");
      const { version } = await published(env, url);
      if (!version) return plain("No version is published yet.", 503);
      const key = KEY(version);
      if (!(await env.DOWNLOADS.head(key))) {
        return plain(`Nitpick ${version} is not in the bucket yet.`, 404);
      }
      if (base) {
        return new Response(null, {
          status: 302,
          headers: {
            // Short: the object this points at changes with every release.
            "Cache-Control": "public, max-age=60",
            Location: `${base}/${encodeURIComponent(key)}`,
          },
        });
      }
      // No public domain on the bucket yet, so serve it through the worker.
      const obj = await env.DOWNLOADS.get(key);
      if (!obj) return plain(`Nitpick ${version} is not in the bucket yet.`, 404);
      const dh = new Headers();
      obj.writeHttpMetadata(dh);                 // type and filename, set at upload
      dh.set("Content-Length", String(obj.size));
      dh.set("Cache-Control", "public, max-age=60");
      return new Response(obj.body, { status: 200, headers: dh });
    }

    // The size and hash used to be read off the exe sitting beside the page.
    // They are read off the object in the bucket now, at request time, so a
    // version that is not uploaded yet simply has none rather than a wrong one.
    if (url.pathname === "/version.js") {
      const { text, version } = await published(env, url);
      if (!text) return plain("Not available", 404);
      let body = text;
      if (version) {
        const key = KEY(version);
        const head = await env.DOWNLOADS.head(key);
        if (head) {
          const sha = await sha256(env, key, head);
          body += `var NIT_SIZE = "${human(head.size)}";\n`;
          body += `var NIT_BYTES = ${head.size};\n`;
          if (sha) body += `var NIT_SHA256 = "${sha}";\n`;
        }
      }
      return new Response(body, {
        status: 200,
        headers: {
          "Content-Type": "application/javascript; charset=utf-8",
          "Cache-Control": "public, max-age=60",
        },
      });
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
