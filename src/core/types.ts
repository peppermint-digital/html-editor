export type ToolbarItem =
    | 'bold'
    | 'italic'
    | 'underline'
    | 'h1'
    | 'h2'
    | 'h3'
    | 'link'
    | 'code'
    | 'codeblock'
    | 'ul'
    | 'ol'
    | 'quote'
    | 'hr'
    | 'table'
    | 'image'
    | 'wikilink'
    | 'preview';

export interface WikilinkSuggestion {
    /** Unique id (usually the vault-relative path) */
    id: string;
    /** Display label shown in the autocomplete dropdown */
    label: string;
    /** Optional secondary line (e.g. folder path) */
    hint?: string;
}

export interface HtmlEditorProps {
    /** Current HTML content */
    value: string;
    /** Callback when content changes */
    onChange: (value: string) => void;
    /** Placeholder text */
    placeholder?: string;
    /** Additional CSS classes for the container */
    className?: string;
    /** Minimum height of the editor area */
    minHeight?: string;
    /** Preview mode: false (off), true (preview only), 'split' (side by side) */
    preview?: boolean | 'split';
    /** Disable the editor */
    disabled?: boolean;
    /** Toolbar items to show */
    toolbar?: ToolbarItem[];
    /** Custom class for the toolbar */
    toolbarClassName?: string;
    /** Custom class for the textarea / source area */
    textareaClassName?: string;
    /** Custom class for the preview area */
    previewClassName?: string;
    /** Custom class for toolbar buttons */
    buttonClassName?: string;
    /** Custom class for active toolbar buttons */
    buttonActiveClassName?: string;
    /** Callback for image upload — receives File, should return URL */
    onImageUpload?: (file: File) => Promise<string>;
    /**
     * Async suggestion provider for `[[...]]` wikilink autocomplete.
     * Called whenever the user types inside an unclosed `[[query`. The
     * editor renders the returned list and inserts the chosen id into
     * the source on selection.
     */
    onWikilinkSearch?: (query: string) => Promise<WikilinkSuggestion[]>;
    /**
     * Extra flags appended to the preview iframe's `sandbox=""` attribute.
     * Default is empty (maximum isolation). Use e.g. `'allow-same-origin'`
     * only if you trust the content.
     */
    sandboxAttrs?: string;
    /** CSS injected into the preview iframe's <head>. */
    previewStyles?: string;
    /** Use shadcn/ui compatible styling */
    variant?: 'default' | 'shadcn';
}

/** Framework-agnostic toolbar action config (no icon reference) */
export interface ToolbarActionConfig {
    label: string;
    prefix: string;
    suffix: string;
    /** Apply per-line for block elements */
    block?: boolean;
    /** Keyboard shortcut key (combined with Cmd/Ctrl) */
    shortcut?: string;
    /** Special handler — bypasses prefix/suffix logic */
    handler?: 'default' | 'image' | 'table' | 'wikilink';
}

/** Represents the current textarea selection state */
export interface TextareaState {
    value: string;
    selectionStart: number;
    selectionEnd: number;
}

/** Result of a formatting operation */
export interface FormatResult {
    newValue: string;
    cursorStart: number;
    cursorEnd: number;
}

/**
 * Detection result for an in-progress wikilink at the caret position.
 * `query` is what's between `[[` and the caret. `start` is the position of
 * the opening `[[` so the editor knows where to splice in a chosen id.
 */
export interface WikilinkContext {
    query: string;
    start: number;
    end: number;
}
