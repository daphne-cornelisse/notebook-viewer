"use strict";
function decode64(value) {
    return Uint8Array.from(atob(value), character => character.charCodeAt(0));
}

async function openNotebook() {
    const slug = new URLSearchParams(location.search).get("n");
    const fragment = location.hash.slice(1);
    if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(slug || "") || !/^[\w-]{43}$/.test(fragment)) return;
    const status = document.getElementById("status");
    status.textContent = "Opening notebook…";
    try {
        const rawKey = decode64(fragment.replace(/-/g, "+").replace(/_/g, "/") + "=");
        const key = await crypto.subtle.importKey("raw", rawKey, "AES-GCM", false, ["decrypt"]);
        const response = await fetch("notebooks/" + slug + ".bin", {cache: "no-cache", referrerPolicy: "no-referrer"});
        if (!response.ok) throw new Error("unavailable");
        const bytes = new Uint8Array(await response.arrayBuffer());
        const compressed = await crypto.subtle.decrypt({name: "AES-GCM", iv: bytes.slice(0, 12)}, key, bytes.slice(12));
        const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream("gzip"));
        const notebook = await new Response(stream).json();
        const assets = notebook.assets.map(asset => URL.createObjectURL(new Blob([decode64(asset.data)], {type: asset.type})));
        const html = notebook.html.replace(/urn:notebook-asset:(\d+):/g, (_, i) => assets[i]);
        const frame = document.createElement("iframe");
        frame.title = notebook.title;
        frame.referrerPolicy = "no-referrer";
        document.title = notebook.title;
        frame.src = URL.createObjectURL(new Blob([html], {type: "text/html;charset=utf-8"}));
        document.body.replaceChildren(frame);
    } catch {
        status.textContent = "This notebook could not be opened. Check the full link with the author.";
    }
}
openNotebook();

window.addEventListener("hashchange", () => location.reload());
