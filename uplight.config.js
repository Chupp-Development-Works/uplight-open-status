// Starting settings. Uplight uses this file until the first time you save
// something at /manage. From then on, /manage is in charge and edits here
// have no effect.
export default {
  title: "Example Status",
  description: "Live status for our websites and services.",
  theme: "standard", // standard, split, banner, compact, panels, board or journal
  timezone: "UTC", // For example "America/Chicago"

  // Up to 40 sites. History is stored under `id`, so rename `name` freely
  // but leave `id` alone once a site is live.
  sites: [
    { id: "website", name: "Website", url: "https://example.com/", link: "https://example.com/" },
    { id: "docs", name: "Docs", url: "https://example.org/" },
    // Optional settings:
    // { id: "api", name: "API", url: "https://api.example.com/health", folder: "Backend", method: "HEAD", expect: [200, 401] },
  ],
};
