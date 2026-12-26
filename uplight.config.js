// Pick a theme by changing this path. See "Make a theme" in the readme.
import theme from "./themes/standard.html";

export default {
  title: "Example Status",
  description: "Live status for our websites and services.",
  theme,

  // Up to 40 sites. History is stored under `id`, so rename `name` freely
  // but leave `id` alone once a site is live.
  sites: [
    { id: "website", name: "Website", url: "https://example.com/", link: "https://example.com/" },
    { id: "docs", name: "Docs", url: "https://example.org/" },
    // Optional settings:
    // { id: "api", name: "API", url: "https://api.example.com/health", method: "HEAD", expect: [200, 401] },
  ],
};
