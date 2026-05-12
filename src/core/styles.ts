/** Simple classnames merge utility */
export function cn(...classes: (string | undefined | null | false)[]): string {
    return classes.filter(Boolean).join(' ');
}

/** shadcn/ui compatible styles (CSS variables) */
export const baseStyles = {
    container: 'rounded-md border bg-background text-foreground',
    toolbar: 'flex items-center gap-0.5 border-b px-2 py-1.5 flex-wrap',
    button: 'h-7 w-7 p-0 inline-flex items-center justify-center rounded-sm hover:bg-accent hover:text-accent-foreground disabled:opacity-50 disabled:pointer-events-none',
    buttonActive: 'bg-accent text-accent-foreground',
    textarea:
        'w-full resize-none bg-transparent px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 font-mono caret-foreground',
    sourceWrapper: 'relative flex-1 overflow-hidden',
    sourceHighlight:
        'absolute inset-0 px-3 py-2 text-sm font-mono pointer-events-none overflow-hidden whitespace-pre-wrap break-words',
    preview: 'flex-1 overflow-auto bg-background',
    previewIframe: 'h-full w-full border-0',
    previewEmpty: 'flex h-full items-center justify-center text-muted-foreground italic px-3 py-2',
    divider: 'divide-x',
    suggestion:
        'absolute z-50 max-h-60 w-72 overflow-auto rounded-md border bg-popover text-popover-foreground shadow-md',
    suggestionItem:
        'flex flex-col gap-0.5 px-3 py-2 text-sm cursor-pointer hover:bg-accent hover:text-accent-foreground',
    suggestionItemActive: 'bg-accent text-accent-foreground',
    suggestionLabel: 'font-medium',
    suggestionHint: 'text-xs text-muted-foreground',
    suggestionEmpty: 'px-3 py-2 text-sm text-muted-foreground italic',
};

/** Fallback styles for non-shadcn projects */
export const fallbackStyles = {
    container: 'rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900',
    toolbar:
        'flex items-center gap-0.5 border-b border-gray-300 dark:border-gray-700 px-2 py-1.5 flex-wrap',
    button: 'h-7 w-7 p-0 inline-flex items-center justify-center rounded hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed',
    buttonActive: 'bg-gray-200 dark:bg-gray-700',
    textarea:
        'w-full resize-none bg-transparent px-3 py-2 text-sm placeholder:text-gray-400 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 font-mono caret-gray-900 dark:caret-gray-100',
    sourceWrapper: 'relative flex-1 overflow-hidden',
    sourceHighlight:
        'absolute inset-0 px-3 py-2 text-sm font-mono pointer-events-none overflow-hidden whitespace-pre-wrap break-words',
    preview: 'flex-1 overflow-auto bg-white dark:bg-gray-900',
    previewIframe: 'h-full w-full border-0',
    previewEmpty:
        'flex h-full items-center justify-center text-gray-400 italic px-3 py-2',
    divider: 'divide-x divide-gray-300 dark:divide-gray-700',
    suggestion:
        'absolute z-50 max-h-60 w-72 overflow-auto rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-md',
    suggestionItem:
        'flex flex-col gap-0.5 px-3 py-2 text-sm cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-800',
    suggestionItemActive: 'bg-gray-100 dark:bg-gray-800',
    suggestionLabel: 'font-medium',
    suggestionHint: 'text-xs text-gray-500 dark:text-gray-400',
    suggestionEmpty: 'px-3 py-2 text-sm text-gray-400 italic',
};

export type EditorStyles = typeof baseStyles;

/**
 * Build the HTML document injected into the preview iframe's srcdoc.
 * Includes optional user-provided styles and basic typography defaults.
 */
export function buildPreviewDocument(body: string, extraStyles?: string): string {
    const defaultStyles = `
        :root { color-scheme: light dark; }
        body {
            font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, sans-serif;
            line-height: 1.6;
            margin: 1rem;
            color: #111;
            background: #fff;
        }
        @media (prefers-color-scheme: dark) {
            body { color: #eee; background: #111; }
        }
        img, video, iframe { max-width: 100%; height: auto; }
        pre { overflow-x: auto; padding: 0.75rem; background: rgba(127,127,127,0.15); border-radius: 4px; }
        code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.9em; }
        blockquote { border-left: 3px solid #888; padding-left: 1rem; color: #666; }
        table { border-collapse: collapse; }
        th, td { border: 1px solid #ccc; padding: 0.25rem 0.5rem; }
    `;

    return `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<style>${defaultStyles}${extraStyles ?? ''}</style>
</head>
<body>${body}</body>
</html>`;
}
