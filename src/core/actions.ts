import type { ToolbarActionConfig, ToolbarItem } from './types';

export const defaultToolbar: ToolbarItem[] = [
    'bold',
    'italic',
    'underline',
    'h2',
    'h3',
    'link',
    'code',
    'codeblock',
    'ul',
    'ol',
    'quote',
    'table',
    'image',
    'wikilink',
    'hr',
    'preview',
];

export const toolbarActions: Record<string, ToolbarActionConfig> = {
    bold: { label: 'Bold (⌘B)', prefix: '<strong>', suffix: '</strong>', shortcut: 'b' },
    italic: { label: 'Italic (⌘I)', prefix: '<em>', suffix: '</em>', shortcut: 'i' },
    underline: { label: 'Underline (⌘U)', prefix: '<u>', suffix: '</u>', shortcut: 'u' },
    h1: { label: 'Heading 1', prefix: '<h1>', suffix: '</h1>', block: true },
    h2: { label: 'Heading 2', prefix: '<h2>', suffix: '</h2>', block: true },
    h3: { label: 'Heading 3', prefix: '<h3>', suffix: '</h3>', block: true },
    link: { label: 'Link (⌘K)', prefix: '<a href="url">', suffix: '</a>', shortcut: 'k' },
    code: { label: 'Inline Code', prefix: '<code>', suffix: '</code>' },
    codeblock: {
        label: 'Code Block',
        prefix: '<pre><code>',
        suffix: '</code></pre>',
        block: true,
    },
    ul: { label: 'Bullet List', prefix: '<ul>\n  <li>', suffix: '</li>\n</ul>', block: true },
    ol: { label: 'Numbered List', prefix: '<ol>\n  <li>', suffix: '</li>\n</ol>', block: true },
    quote: {
        label: 'Quote',
        prefix: '<blockquote>',
        suffix: '</blockquote>',
        block: true,
    },
    hr: { label: 'Horizontal Rule', prefix: '\n<hr />\n', suffix: '', block: true },
    table: { label: 'Table', prefix: '', suffix: '', handler: 'table' },
    image: { label: 'Image', prefix: '<img src="', suffix: '" alt="" />', handler: 'image' },
    wikilink: { label: 'Wikilink', prefix: '[[', suffix: ']]', handler: 'wikilink' },
};

export const tableTemplate = `<table>
  <thead>
    <tr>
      <th>Header 1</th>
      <th>Header 2</th>
      <th>Header 3</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>Cell 1</td>
      <td>Cell 2</td>
      <td>Cell 3</td>
    </tr>
  </tbody>
</table>`;
