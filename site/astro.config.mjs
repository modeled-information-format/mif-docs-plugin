import { defineConfig } from "astro/config";
import starlight from "@astrojs/starlight";
import starlightLlmsTxt from "starlight-llms-txt";
import astroMermaid from "astro-mermaid";

// mif-docs documentation site: Astro + Starlight, with llms.txt, Mermaid and
// the org's mif-brand stylesheet. The versions are pinned exactly in
// package.json, as the org style guide requires.
// Deployed to project Pages at /mif-docs-plugin; the repo docs/ tree (the
// suite's own MIF-validated
// self-documentation) is sourced via the src/content/docs symlink.
export default defineConfig({
  site: "https://modeled-information-format.github.io",
  base: "/mif-docs-plugin",
  // The docs/ tree is symlinked into src/content/docs. Without preserveSymlinks,
  // Vite resolves an MDX file (e.g. the splash index.mdx) to its real repo-root
  // path, where bare imports like `@astrojs/starlight/components` can't resolve
  // (no node_modules there). Keeping the symlinked path lets resolution walk up
  // to site/node_modules.
  vite: { resolve: { preserveSymlinks: true } },
  // Pages that moved. Released files (v0.12.1 and earlier) and other sites
  // link to the old addresses, so each one still answers, with a redirect
  // page. A source is a route under `base`; a destination is the full path,
  // base included, because Astro does not add it.
  redirects: {
    "/adr/0001-align-adr-genre-to-structured-madr/": "/mif-docs-plugin/adr/adr-001-align-adr-genre-to-structured-madr/",
    "/adr/0002-host-ontologies-in-a-separate-repo/": "/mif-docs-plugin/adr/adr-002-host-ontologies-in-a-separate-repo/",
    "/adr/0003-attested-delivery-release-pattern/": "/mif-docs-plugin/adr/adr-003-attested-delivery-release-pattern/",
    "/adr/0004-node-engine-authoritative-with-parity-gate/": "/mif-docs-plugin/adr/adr-004-node-engine-authoritative-with-parity-gate/",
    "/adr/0005-provenance-consent-in-settings-hierarchy/": "/mif-docs-plugin/adr/adr-005-provenance-consent-in-settings-hierarchy/",
    "/how-to/install-the-optional-mif-mcp-server/": "/mif-docs-plugin/how-to/install-mif-mcp-and-mif-cli/",
  },
  integrations: [
    astroMermaid(),
    starlight({
      plugins: [starlightLlmsTxt()],
      title: "mif-docs",
      customCss: ["./src/styles/mif-brand.css"],
      logo: {
        light: "./src/assets/logo-light.svg",
        dark: "./src/assets/logo-dark.svg",
        replacesTitle: true,
      },
      social: [
        {
          icon: "github",
          label: "GitHub",
          href: "https://github.com/modeled-information-format/mif-docs-plugin",
        },
      ],
      sidebar: [
        { label: "Tutorials", items: [{ autogenerate: { directory: "tutorials" } }] },
        { label: "How-to guides", items: [{ autogenerate: { directory: "how-to" } }] },
        { label: "Reference", items: [{ autogenerate: { directory: "reference" } }] },
        { label: "Explanation", items: [{ autogenerate: { directory: "explanation" } }] },
        { label: "Architecture", items: [{ autogenerate: { directory: "architecture" } }] },
        { label: "Decisions (ADRs)", items: [{ autogenerate: { directory: "adr" } }] },
        { label: "Runbooks", items: [{ autogenerate: { directory: "runbooks" } }] },
        {
          label: "MIF ecosystem",
          items: [
            { label: "MIF home", link: "https://modeled-information-format.github.io/" },
            { label: "Ecosystem docs", link: "https://modeled-information-format.github.io/docs/" },
            { label: "mif-rs", link: "https://modeled-information-format.github.io/mif-rs/" },
            { label: "mif-release", link: "https://modeled-information-format.github.io/mif-release/" },
            { label: "mif-retrieval", link: "https://modeled-information-format.github.io/mif-retrieval/" },
            { label: "Ontology corpus", link: "https://modeled-information-format.github.io/ontologies/" },
            { label: "Plugin marketplace", link: "https://modeled-information-format.github.io/claude-code-plugins/" },
            { label: "Structured MADR", link: "https://smadr.dev/" },
            { label: "Specification (mif-spec.dev)", link: "https://mif-spec.dev/introduction/" },
          ],
        },
      ],
    }),
  ],
});
