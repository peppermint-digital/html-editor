# @peppermint-digital/html-editor

A customizable HTML editor component for React and Vue with:

- **Syntax-highlighted source editor** (Prism)
- **Sandboxed `<iframe>` preview** — script-free by default, safe to render untrusted HTML
- **Format toolbar** — bold, headings, links, lists, code, images, etc.
- **Wikilink autocomplete** — `[[note-name]]` syntax with custom search callback
- **Symmetric API** to `@peppermint-digital/markdown-editor` — same prop shape, drop-in feel

> Sister package to [`@peppermint-digital/markdown-editor`](https://github.com/peppermint-digital/markdown-editor). Use markdown for fast notes, HTML for "presented" documents (diagrams, reports, prototypes, dashboards).

## Why HTML alongside Markdown?

Markdown flattens spatial information. HTML can preserve it — boxes and arrows, tabs, collapsible sections, embedded diagrams. When an LLM generates a document you'd actually *read* rather than skim, it's usually because the output is a self-contained HTML file, not a wall of markdown.

## Install

```bash
npm install @peppermint-digital/html-editor
# peers (install what you use):
npm install react react-dom prism-react-renderer lucide-react
# or for Vue:
npm install vue prismjs lucide-vue-next
```

## React

```tsx
import { HtmlEditor } from '@peppermint-digital/html-editor/react';
import { useState } from 'react';

export function Example() {
    const [value, setValue] = useState('<h1>Hello</h1>');

    return (
        <HtmlEditor
            value={value}
            onChange={setValue}
            preview="split"
            onWikilinkSearch={async (q) => {
                const r = await fetch(`/api/notes/search?q=${q}`);
                return r.json();
            }}
        />
    );
}
```

## Vue

```vue
<script setup lang="ts">
import { HtmlEditor } from '@peppermint-digital/html-editor/vue';
import { ref } from 'vue';

const value = ref('<h1>Hello</h1>');
</script>

<template>
    <HtmlEditor v-model="value" preview="split" />
</template>
```

## Props

| Prop | Type | Default | Description |
| ---- | ---- | ------- | ----------- |
| `value` / `v-model` | `string` | `''` | Current HTML content |
| `onChange` | `(value: string) => void` | — | Change callback (React) |
| `placeholder` | `string` | `'Write HTML here...'` | Placeholder text |
| `className` | `string` | — | Container class |
| `minHeight` | `string` | `'150px'` | Min height of editor area |
| `preview` | `boolean \| 'split'` | `false` | Off, preview-only, or side-by-side |
| `disabled` | `boolean` | `false` | Disable the editor |
| `toolbar` | `ToolbarItem[]` | default set | Toolbar items to show |
| `variant` | `'default' \| 'shadcn'` | `'shadcn'` | Style preset |
| `sandboxAttrs` | `string` | `''` | Extra `<iframe sandbox>` flags (default: none = max-isolation) |
| `previewStyles` | `string` | — | CSS injected into iframe preview |
| `onWikilinkSearch` | `(q: string) => Promise<WikilinkSuggestion[]>` | — | Async suggestion provider for `[[...]]` autocomplete |
| `onImageUpload` | `(file: File) => Promise<string>` | — | Returns URL — wired to image button + paste/drop |

## Security

The iframe preview uses **`sandbox=""`** by default — no scripts, no forms, no top-navigation, no same-origin. Pass `sandboxAttrs="allow-same-origin"` etc. only if you need it and trust the content. The editor itself never `eval`s or injects HTML into the host page; rendering only happens inside the sandboxed iframe.

## License

MIT
