/* Leo's controls. Loaded only when the address ends in #studio.
   Changes stay in this browser until they are copied into settings.js. */
{
const { settings, defaults, apply } = window.MESH, KEY = "mesh-studio";
// key, label, min, max, step, unit; without numbers: a colour, a list of choices, or "text"
const GROUPS = {
  Text: [["textColor", "Colour"], ["textPlace", "Position", ["top left", "bottom left", "top right", "bottom right"]]],
  Mesh: [["meshSize", "Mesh size", 5, 240, 1, " px"], ["irregularity", "Irregularity", 0, 1, .05], ["relief", "Facet depth", 0, 1, .05]],
  Movement: [["radius", "Cursor radius", 60, 600, 10, " px"], ["falloff", "Falloff to the edge", 0, 6, .25], ["push", "Push strength", 0, 3, .1], ["spread", "Flow spread", 0, 1, .05],
    ["waves", "Waves", 0, 3, .1], ["waveSpeed", "Wave speed", 50, 800, 10, " px/s"], ["calm", "Time to calm", 1, 40, 1, " s"], ["speed", "Overall speed", .1, 3, .1, "×"],
    ["drift", "Idle movement", 0, 30, 1, " px"], ["driftSpeed", "Idle speed", .1, 4, .1, "×"]],
  Colour: [["colorA", "Start colour"], ["colorMid", "Middle colour"], ["colorB", "End colour"], ["angle", "Gradient angle", 0, 360, 5, "°"], ["colorShift", "Colour shift when moved", 0, 1, .05]],
  Edges: [["edgeWidth", "Width", 0, 4, .25, " px"], ["edgeOpacity", "Opacity", 0, 1, .05], ["edgeColor", "Colour"]]
};
const FONTS = ["Host Grotesk", "Inter", "Work Sans", "DM Sans", "IBM Plex Sans", "Helvetica", "Source Serif 4", "IBM Plex Mono"];
const WEIGHTS = { 400: "Regular", 500: "Medium", 700: "Bold" };
const rows = Object.values(GROUPS).flat();

try {
  const saved = JSON.parse(localStorage.getItem(KEY)) || {};
  for (const [k] of rows) if (typeof saved[k] === typeof settings[k]) settings[k] = saved[k];
  if (Array.isArray(saved.lines) && saved.lines.length) settings.lines = saved.lines;
  else for (const [i, k] of ["title", "line1", "line2", "more"].entries()) {   // drafts from before the line editor
    if (typeof saved[k] === "string" && settings.lines[i]) settings.lines[i].text = saved[k];
    if (saved.textSize > 0 && settings.lines[i]) Object.assign(settings.lines[i], { size: saved.textSize, gap: Math.round(saved.textSize * 1.45) });
  }
  if (Array.isArray(saved.page2) && saved.page2.length) settings.page2 = saved.page2;
  else if (Array.isArray(saved.lines)) {   // a new second page starts in the style of the first
    const [a, b = a] = settings.lines, link = settings.lines.find(l => l.button) || b;
    settings.page2 = settings.page2.map(l => ({ ...(l.button ? link : b), text: l.text, ...(l.button && { button: true }) }));
  }
  if (Array.isArray(saved.links) && saved.links.length) settings.links = saved.links;
  else if (Array.isArray(saved.lines)) {
    const { font, weight, size, gap } = settings.lines.find((l, i) => i && !l.button) || settings.lines[0];
    settings.links = settings.links.map(l => ({ ...l, font, weight, size, gap }));
  }
} catch {}
apply();

const list = lines => lines.map(l => "    " + JSON.stringify(l)).join(",\n");
const file = () => "/* What visitors get. To change it, open the page with #studio at the end of the address,\n" +
  "   change what you like, press Copy settings, and replace everything in this file with the copy. */\n" +
  "window.MESH_SETTINGS = {\n" + rows.map(([k, label]) => `  ${k}: ${JSON.stringify(settings[k])},`.padEnd(27) + ` // ${label}`).join("\n") +
  "\n  // size in px, gap = distance from the line above, baseline to baseline\n  lines: [\n" +
  list(settings.lines) + "\n  ],\n  // the text after a click on the button\n  page2: [\n" + list(settings.page2) + "\n  ],\n  // always at the lower left; link = a web address or an email address\n  links: [\n" + list(settings.links) + "\n  ]\n};\n";

const css = document.createElement("style");
css.textContent = `
#studio{position:fixed;top:16px;right:16px;width:300px;max-height:calc(100% - 32px);display:flex;flex-direction:column;box-sizing:border-box;
  background:#fff;color:#111;font:14px/1.4 "Helvetica Neue",Helvetica,Arial,sans-serif;border-radius:4px;overflow:hidden}
#studio *{box-sizing:border-box}
#studio summary{padding:0 16px;min-height:44px;display:flex;align-items:center;justify-content:space-between;cursor:pointer;font-weight:600;list-style:none}
#studio summary::-webkit-details-marker{display:none}
#studio summary::after{content:"Hide";font-weight:400}#studio details:not([open]) summary::after{content:"Show"}
#studio details{display:flex;flex-direction:column;min-height:0;overflow:auto}
#studio fieldset{border:0;border-top:1px solid #ddd;margin:0;padding:10px 16px 12px}
#studio legend{float:left;width:100%;font-weight:600;padding:0 0 6px}
#studio label{clear:both;display:grid;grid-template-columns:1fr auto;align-items:center;min-height:28px}
#studio output{font-variant-numeric:tabular-nums}
#studio input[type=range]{grid-column:1/-1;width:100%;height:24px;margin:0;accent-color:#111}
#studio input[type=color]{width:56px;height:28px;padding:0;border:1px solid #999;background:none}
#studio input[type=text],#studio select{width:180px;height:32px;margin:2px 0;padding:0 8px;font:inherit;color:#111;background:#fff;border:1px solid #999;border-radius:3px}
#studio input[type=number]{width:72px;height:32px;margin:2px 0;padding:0 4px 0 8px;font:inherit;color:#111;background:#fff;border:1px solid #999;border-radius:3px}
#studio [hidden]{display:none}
#s-lines{clear:both}
#s-lines div{display:flex;gap:4px;margin:0 0 4px}
#s-lines input[type=text]{flex:1;width:auto;margin:0;height:36px}
#s-lines .on input{border-color:#111;box-shadow:inset 0 0 0 1px #111}
#studio .small{white-space:nowrap;height:36px;padding:0 10px;font:inherit;border:1px solid #999;border-radius:3px;background:#fff;color:#111;cursor:pointer}
#studio .small:disabled{color:#767676;border-color:#ddd;cursor:default}
#studio .small[aria-pressed=true]{background:#111;color:#fff;border-color:#111}
#studio .pair{clear:both;display:flex;gap:8px;margin:4px 0 8px}#studio .pair .small{flex:1;padding:0 6px}
#studio footer{position:sticky;bottom:0;background:#fff;border-top:1px solid #ddd;padding:12px 16px;display:flex;flex-wrap:wrap;gap:8px}
#studio footer button{flex:1;min-height:44px;font:inherit;border:1px solid #111;border-radius:3px;background:#fff;color:#111;cursor:pointer}
#studio footer button:first-child{flex:1.6;background:#111;color:#fff}
#studio textarea{width:100%;height:120px;font:12px/1.4 monospace}
#studio :focus-visible{outline:2px solid #2563eb;outline-offset:2px}
@media(max-width:600px){#studio input[type=text],#studio input[type=number],#studio select{font-size:16px}#studio{top:auto;bottom:8px;right:8px;width:calc(100% - 16px);max-height:50%}}`;

const pick = (id, label, list) => `<label><span>${label}</span><select id="${id}">${list}</select></label>`;
const TEXT = `<div class="pair" role="group" aria-label="Page to edit"><button type="button" class="small" id="s-start">First page</button><button type="button" class="small" id="s-more">More page</button><button type="button" class="small" id="s-links">Links</button></div>
  <div id="s-lines"></div>
  <div class="pair"><button type="button" class="small" id="s-add">Add line below</button><button type="button" class="small" id="s-all">Font for all lines</button></div>
  ${pick("l-font", "Font", FONTS.map(f => `<option>${f}</option>`).join(""))}
  ${pick("l-weight", "Weight", Object.entries(WEIGHTS).map(([v, t]) => `<option value="${v}">${t}</option>`).join(""))}
  <label><span>Text size, px</span><input type="number" id="l-size" min="6" max="400" step="1"></label>
  <label><span>Distance to line above, px</span><input type="number" id="l-gap" min="0" max="600" step="1"></label>
  <label id="l-to"><span>Links to</span><input type="text" id="l-link" placeholder="address or email" autocapitalize="off" spellcheck="false"></label>`;

const panel = document.createElement("section");
panel.id = "studio"; panel.setAttribute("aria-label", "Controls");
panel.innerHTML = `<details open><summary>Controls</summary>${Object.entries(GROUPS).map(([name, list]) =>
  `<fieldset><legend>${name}</legend>${name === "Text" ? TEXT : ""}${list.map(([k, label, min, max, step]) => step
    ? `<label><span>${label}</span><output id="o-${k}"></output><input type="range" id="s-${k}" min="${min}" max="${max}" step="${step}"></label>`
    : Array.isArray(min) ? `<label><span>${label}</span><select id="s-${k}">${min.map(v => `<option>${v}</option>`).join("")}</select></label>`
    : min ? `<label><span>${label}</span><input type="text" id="s-${k}"></label>`
    : `<label><span>${label}</span><input type="color" id="s-${k}"></label>`).join("")}</fieldset>`).join("")}
  <footer><button type="button" id="s-copy">Copy settings</button><button type="button" id="s-reset">Reset</button></footer></details>`;
document.head.append(css); document.body.append(panel);

const $ = id => document.getElementById(id);
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch {} };

/* the text editor: pick a line, then set it */
let at = 0;
let part = "lines";
const here = () => settings[part];   // the lines being edited: first page, more page or links
const boxes = () => [...document.querySelectorAll("#s-lines input")];
function lineControls() {
  const l = here()[at];
  boxes().forEach((b, i) => b.parentNode.classList.toggle("on", i === at));
  for (const k of ["font", "weight", "size", "gap"]) if (document.activeElement !== $("l-" + k) || $("l-" + k).tagName === "SELECT") $("l-" + k).value = l[k];
  $("l-gap").disabled = at === 0;
  $("l-to").hidden = part !== "links";
  if (document.activeElement !== $("l-link")) $("l-link").value = l.link || "";
}
function lines() {
  for (const [id, key] of [["s-start", "lines"], ["s-more", "page2"], ["s-links", "links"]]) $(id).setAttribute("aria-pressed", part === key);
  // draws the list again after lines were added or removed
  at = Math.max(0, Math.min(at, here().length - 1));
  $("s-lines").replaceChildren(...here().map((l, i) => {
    const div = document.createElement("div"), box = document.createElement("input"), cut = document.createElement("button");
    box.type = "text"; box.value = l.text; box.setAttribute("aria-label", l.button ? `Line ${i + 1}, button to the other page` : `Line ${i + 1}`);
    box.onfocus = () => { at = i; lineControls(); };
    box.oninput = () => { l.text = box.value; changed(); };
    box.onkeydown = e => {
      if (e.isComposing) return;
      if (e.key === "Enter") { e.preventDefault(); add(); }
      else if (e.key === "Backspace" && !box.value && here().length > 1) { e.preventDefault(); remove(i); }
      else if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); boxes()[i + (e.key === "ArrowUp" ? -1 : 1)]?.focus(); }
    };
    box.onpaste = e => {   // several lines pasted at once become several lines here
      const parts = e.clipboardData.getData("text").replace(/\r/g, "").replace(/\n+$/, "").split("\n");
      if (parts.length < 2) return;
      e.preventDefault();
      const { button, ...style } = l, before = box.value.slice(0, box.selectionStart), after = box.value.slice(box.selectionEnd);
      l.text = before + parts[0].trim();
      here().splice(i + 1, 0, ...parts.slice(1).map(t => ({ ...style, text: t.trim() })));
      at = i + parts.length - 1; here()[at].text += after;
      changed(); lines(); boxes()[at].focus();
    };
    cut.type = "button"; cut.className = "small"; cut.textContent = "×"; cut.disabled = here().length < 2;
    cut.setAttribute("aria-label", `Remove line ${i + 1}`); cut.onclick = () => remove(i);
    div.append(box, cut);
    return div;
  }));
  lineControls();
}
const changed = () => { apply("lines"); save(); };
function add() {
  const { button, ...style } = here()[at];
  here().splice(++at, 0, { ...style, text: "", ...("link" in style && { link: "" }) });
  changed(); lines(); boxes()[at].focus();
}
function remove(i) {
  here().splice(i, 1);
  at = i ? i - 1 : 0;
  changed(); lines(); boxes()[at].focus();
}
const edit = to => { part = to; at = 0; lines(); };
$("s-start").onclick = () => { window.MESH.turn(0); edit("lines"); };
$("s-more").onclick = () => { window.MESH.turn(1); edit("page2"); };
$("s-links").onclick = () => edit("links");
addEventListener("pageturn", () => edit(window.MESH.page));
$("s-add").onclick = add;
$("s-all").onclick = () => { for (const l of here()) l.font = here()[at].font; changed(); };
for (const k of ["font", "weight", "size", "gap"]) {
  const el = $("l-" + k);
  el.addEventListener("input", () => {
    const v = k === "font" ? el.value : Number(el.value);
    if (k !== "font" && (el.value === "" || !(v >= (+el.min || 0)) || v > (+el.max || 1000))) return;   // half-typed number
    here()[at][k] = v; changed();
  });
  el.addEventListener("blur", lineControls);
}
$("l-link").addEventListener("input", () => { here()[at].link = $("l-link").value; changed(); });
// a click on the page text picks that line
document.head.append(Object.assign(document.createElement("style"), { textContent: "#text>*,#links>*{pointer-events:auto;cursor:text}" }));
$("text").addEventListener("click", e => {
  const i = [...$("text").children].indexOf(e.target);
  if (i >= 0 && e.target.tagName !== "BUTTON") {
    if (part === "links") edit(window.MESH.page); boxes()[i].focus(); boxes()[i].scrollIntoView({ block: "nearest" }); }
});

$("links").addEventListener("click", e => {   // here a link is picked, not opened
  e.preventDefault();
  const i = [...$("links").children].indexOf(e.target);
  if (i >= 0) { if (part !== "links") edit("links"); boxes()[i].focus(); }
});

function show() {
  for (const [k, , , , step, unit = ""] of rows) {
    if ($("s-" + k).value !== String(settings[k])) $("s-" + k).value = settings[k];   // leaves the typing position alone
    if (step) $("o-" + k).textContent = settings[k] + unit;
  }
}
lines(); show();
for (const [k, , , , step] of rows) $("s-" + k).addEventListener("input", e => {
  settings[k] = step ? +e.target.value : e.target.value;
  apply(k); show();
  save();
});
$("s-reset").onclick = () => {
  Object.assign(settings, structuredClone(defaults)); apply(); edit(window.MESH.page); show();
  try { localStorage.removeItem(KEY); } catch {}
};
$("s-copy").onclick = async e => {
  const b = e.currentTarget;
  try { await navigator.clipboard.writeText(file()); b.textContent = "Copied"; }
  catch {   // clipboard blocked: show the text to copy by hand
    const t = $("s-text") || b.parentNode.appendChild(Object.assign(document.createElement("textarea"), { id: "s-text", readOnly: true }));
    t.setAttribute("aria-label", "Settings to copy"); t.value = file(); t.focus(); t.select(); b.textContent = "Copy the text below";
  }
  setTimeout(() => { b.textContent = "Copy settings"; }, 2500);
};
window.MESH.file = file;
}
