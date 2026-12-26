// A small Mustache-style template engine for themes:
//   {{name}}               value, always HTML-escaped
//   {{#name}}...{{/name}}  repeats for a list, or shows once if the value is set.
//                          For an object, its own values can be used inside.
//   {{^name}}...{{/name}}  shows if the value is empty
//   {{>name}}              includes a shared piece from partials.js
const TAG = /\{\{\s*([#^/]?)\s*([\w.]+)\s*\}\}/g;
const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (c) => ESCAPES[c]);

function parse(source) {
  const root = { children: [] };
  const stack = [root];
  let position = 0;
  for (const match of source.matchAll(TAG)) {
    const [tag, kind, name] = match;
    const parent = stack.at(-1);
    parent.children.push(source.slice(position, match.index));
    position = match.index + tag.length;
    if (kind === "/") {
      if (parent.name !== name) throw new Error(`Theme error: {{/${name}}} does not close ${parent.name ? `{{#${parent.name}}}` : "anything"}`);
      stack.pop();
    } else {
      const node = { kind, name, children: [] };
      parent.children.push(node);
      if (kind) stack.push(node);
    }
  }
  if (stack.length > 1) throw new Error(`Theme error: {{#${stack.at(-1).name}}} is never closed`);
  root.children.push(source.slice(position));
  return root.children;
}

function lookup(scopes, name) {
  for (let i = scopes.length - 1; i >= 0; i--) {
    if (Object.hasOwn(scopes[i], name)) return scopes[i][name];
  }
  return undefined;
}

function render(nodes, scopes) {
  let out = "";
  for (const node of nodes) {
    if (typeof node === "string") {
      out += node;
      continue;
    }
    const value = lookup(scopes, node.name);
    const isSet = Array.isArray(value) ? value.length > 0 : Boolean(value);
    if (!node.kind) out += escapeHtml(value ?? "");
    else if (node.kind === "^") out += isSet ? "" : render(node.children, scopes);
    else if (Array.isArray(value)) for (const item of value) out += render(node.children, [...scopes, item]);
    else if (isSet) out += render(node.children, typeof value === "object" ? [...scopes, value] : scopes);
  }
  return out;
}

function includePartials(source, partials, depth = 0) {
  if (depth > 5) throw new Error("Theme error: a partial includes itself");
  return source.replace(/\{\{>\s*(\w+)\s*\}\}/g, (_, name) => {
    if (!Object.hasOwn(partials, name)) throw new Error(`Theme error: there is no partial called "${name}"`);
    return includePartials(partials[name], partials, depth + 1);
  });
}

export function compile(source, partials = {}) {
  const nodes = parse(includePartials(source, partials));
  return (view) => render(nodes, [view]);
}
