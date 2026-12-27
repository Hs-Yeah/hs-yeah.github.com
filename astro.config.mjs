// @ts-check
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://hs-yeah.github.io',
  trailingSlash: 'ignore',
  build: { format: 'directory' },
  image: {
    layout: 'constrained',
    responsiveStyles: true,
  },
  markdown: {
    shikiConfig: {
      themes: { dark: 'github-dark', light: 'github-light' },
      wrap: false,
    },
  },
  devToolbar: { enabled: false },
});
