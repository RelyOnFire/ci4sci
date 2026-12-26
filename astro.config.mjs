import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://ci4sci.org',
  output: 'static',
  trailingSlash: 'never',
  build: { format: 'file', inlineStylesheets: 'never' },
  devToolbar: { enabled: false },
});
