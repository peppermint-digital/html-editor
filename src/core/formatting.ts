import type {
    TextareaState,
    FormatResult,
    ToolbarActionConfig,
    WikilinkContext,
} from './types';
import { toolbarActions, tableTemplate } from './actions';

/** Insert text at cursor position, replacing any selection */
export function insertTextAtCursor(
    state: TextareaState,
    text: string,
    cursorOffset?: number,
): FormatResult {
    const before = state.value.substring(0, state.selectionStart);
    const after = state.value.substring(state.selectionEnd);
    const newValue = before + text + after;
    const newPos =
        cursorOffset !== undefined
            ? state.selectionStart + cursorOffset
            : state.selectionStart + text.length;
    return { newValue, cursorStart: newPos, cursorEnd: newPos };
}

/**
 * Apply a toolbar formatting action. Returns a FormatResult or a signal
 * for special handlers (image upload dialog, wikilink autocomplete).
 */
export function applyFormatAction(
    state: TextareaState,
    action: ToolbarActionConfig,
):
    | FormatResult
    | { handler: 'image' }
    | { handler: 'wikilink'; result: FormatResult }
    | { handler: 'table'; result: FormatResult } {
    if (action.handler === 'image') {
        return { handler: 'image' };
    }

    if (action.handler === 'table') {
        const before = state.value.substring(0, state.selectionStart);
        const needsNewline = before.length > 0 && !before.endsWith('\n');
        const text = (needsNewline ? '\n\n' : '') + tableTemplate + '\n';
        return {
            handler: 'table',
            result: insertTextAtCursor(state, text, needsNewline ? 2 : 0),
        };
    }

    if (action.handler === 'wikilink') {
        // Insert `[[]]` and place caret inside, so the autocomplete UI kicks in
        const result = insertTextAtCursor(state, '[[]]', 2);
        return { handler: 'wikilink', result };
    }

    return applyInlineOrBlockFormat(state, action);
}

function applyInlineOrBlockFormat(
    state: TextareaState,
    action: ToolbarActionConfig,
): FormatResult {
    const { selectionStart: start, selectionEnd: end, value } = state;
    const selectedText = value.substring(start, end);
    const before = value.substring(0, start);
    const after = value.substring(end);

    let newValue: string;
    let cursorPos: number;

    if (action.block) {
        if (selectedText) {
            const lines = selectedText.split('\n');
            const formatted = lines
                .map((line) => action.prefix + line + action.suffix)
                .join('\n');
            newValue = before + formatted + after;
            cursorPos = start + formatted.length;
        } else {
            newValue = before + action.prefix + action.suffix + after;
            cursorPos = start + action.prefix.length;
        }
    } else {
        if (selectedText) {
            newValue = before + action.prefix + selectedText + action.suffix + after;
            cursorPos = end + action.prefix.length + action.suffix.length;
        } else {
            newValue = before + action.prefix + action.suffix + after;
            cursorPos = start + action.prefix.length;
        }
    }

    return { newValue, cursorStart: cursorPos, cursorEnd: cursorPos };
}

/** Handle keyboard shortcut. Returns result if a shortcut matched, null otherwise. */
export function handleShortcut(
    state: TextareaState,
    key: string,
):
    | FormatResult
    | { handler: 'image' }
    | { handler: 'wikilink'; result: FormatResult }
    | { handler: 'table'; result: FormatResult }
    | null {
    const entry = Object.entries(toolbarActions).find(([, a]) => a.shortcut === key);
    if (!entry) return null;
    return applyFormatAction(state, entry[1]);
}

/** Handle Tab/Shift+Tab for indentation */
export function handleTab(
    state: TextareaState,
    shiftKey: boolean,
): FormatResult | null {
    const { selectionStart: start, selectionEnd: end, value } = state;

    if (shiftKey) {
        const before = value.substring(0, start);
        const lineStart = before.lastIndexOf('\n') + 1;
        if (value.substring(lineStart, start).startsWith('  ')) {
            const newValue = value.substring(0, lineStart) + value.substring(lineStart + 2);
            return {
                newValue,
                cursorStart: Math.max(start - 2, lineStart),
                cursorEnd: Math.max(end - 2, lineStart),
            };
        }
        return null;
    }

    const newValue = value.substring(0, start) + '  ' + value.substring(end);
    return { newValue, cursorStart: start + 2, cursorEnd: start + 2 };
}

/** Build HTML <img> snippet */
export function buildImageHtml(fileName: string, url?: string): string {
    const safeAlt = fileName.replace(/"/g, '&quot;');
    return url
        ? `<img src="${url}" alt="${safeAlt}" />`
        : `<img src="" alt="${safeAlt}" />`;
}

/**
 * Detect whether the caret is inside an open `[[...` wikilink.
 * Returns the query (text between `[[` and the caret) plus splice positions,
 * or null if not in a wikilink context.
 */
export function detectWikilinkContext(state: TextareaState): WikilinkContext | null {
    const { selectionStart, selectionEnd, value } = state;
    if (selectionStart !== selectionEnd) return null;

    const before = value.substring(0, selectionStart);
    const lastOpen = before.lastIndexOf('[[');
    if (lastOpen === -1) return null;

    const between = before.substring(lastOpen + 2);

    // If a closing ]] or a newline appears between the opener and the caret,
    // we're not inside an open wikilink anymore.
    if (between.includes(']]') || between.includes('\n')) return null;

    return {
        query: between,
        start: lastOpen + 2,
        end: selectionStart,
    };
}

/**
 * Replace the in-progress wikilink query with the chosen suggestion id and
 * close the link with `]]`. Caret lands after the closing brackets.
 */
export function applyWikilinkSelection(
    state: TextareaState,
    ctx: WikilinkContext,
    suggestionId: string,
): FormatResult {
    const before = state.value.substring(0, ctx.start);
    const after = state.value.substring(ctx.end);

    // If the user already typed the closing `]]` past the caret, don't duplicate it
    const trailingCloser = after.startsWith(']]') ? '' : ']]';
    const newValue = before + suggestionId + trailingCloser + after;
    const cursorPos = before.length + suggestionId.length + trailingCloser.length;

    return { newValue, cursorStart: cursorPos, cursorEnd: cursorPos };
}
