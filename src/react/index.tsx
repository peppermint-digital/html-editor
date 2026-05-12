import * as React from 'react';
import { Highlight, themes } from 'prism-react-renderer';
import {
    Bold,
    Italic,
    Underline,
    Heading1,
    Heading2,
    Heading3,
    Link,
    Code,
    List,
    ListOrdered,
    Quote,
    Eye,
    EyeOff,
    Minus,
    Table,
    Image,
    SquareSplitHorizontal,
} from 'lucide-react';

import type {
    HtmlEditorProps,
    FormatResult,
    WikilinkSuggestion,
    WikilinkContext,
} from '../core/types';
import { defaultToolbar, toolbarActions } from '../core/actions';
import { cn, baseStyles, fallbackStyles, buildPreviewDocument } from '../core/styles';
import {
    applyFormatAction,
    handleShortcut,
    handleTab,
    insertTextAtCursor,
    buildImageHtml,
    detectWikilinkContext,
    applyWikilinkSelection,
} from '../core/formatting';

export type { HtmlEditorProps, ToolbarItem, WikilinkSuggestion } from '../core/types';

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
    bold: Bold,
    italic: Italic,
    underline: Underline,
    h1: Heading1,
    h2: Heading2,
    h3: Heading3,
    link: Link,
    code: Code,
    codeblock: Code,
    ul: List,
    ol: ListOrdered,
    quote: Quote,
    hr: Minus,
    table: Table,
    image: Image,
    wikilink: SquareSplitHorizontal,
};

function getTextareaState(textarea: HTMLTextAreaElement, value: string) {
    return {
        value,
        selectionStart: textarea.selectionStart,
        selectionEnd: textarea.selectionEnd,
    };
}

function applyCursor(textarea: HTMLTextAreaElement, result: FormatResult) {
    requestAnimationFrame(() => {
        textarea.focus();
        textarea.setSelectionRange(result.cursorStart, result.cursorEnd);
    });
}

export function HtmlEditor({
    value,
    onChange,
    placeholder = 'Write HTML here...',
    className,
    minHeight = '150px',
    preview: initialPreview = false,
    disabled = false,
    toolbar = defaultToolbar,
    toolbarClassName,
    textareaClassName,
    previewClassName,
    buttonClassName,
    buttonActiveClassName,
    onImageUpload,
    onWikilinkSearch,
    sandboxAttrs = '',
    previewStyles,
    variant = 'shadcn',
}: HtmlEditorProps) {
    const textareaRef = React.useRef<HTMLTextAreaElement>(null);
    const highlightRef = React.useRef<HTMLPreElement>(null);
    const fileInputRef = React.useRef<HTMLInputElement>(null);
    const [showPreview, setShowPreview] = React.useState(
        initialPreview === true || initialPreview === 'split'
    );
    const [isSplit, setIsSplit] = React.useState(initialPreview === 'split');
    const [isUploading, setIsUploading] = React.useState(false);

    const [wikiCtx, setWikiCtx] = React.useState<WikilinkContext | null>(null);
    const [wikiResults, setWikiResults] = React.useState<WikilinkSuggestion[]>([]);
    const [wikiIndex, setWikiIndex] = React.useState(0);
    const wikiReqId = React.useRef(0);

    const styles = variant === 'shadcn' ? baseStyles : fallbackStyles;

    // Keep the highlight overlay scroll in sync with the textarea
    const syncScroll = React.useCallback(() => {
        if (highlightRef.current && textareaRef.current) {
            highlightRef.current.scrollTop = textareaRef.current.scrollTop;
            highlightRef.current.scrollLeft = textareaRef.current.scrollLeft;
        }
    }, []);

    const handleImageUpload = React.useCallback(
        async (file: File) => {
            if (!onImageUpload) {
                const textarea = textareaRef.current;
                if (!textarea) return;
                const state = getTextareaState(textarea, value);
                const result = insertTextAtCursor(state, buildImageHtml(file.name));
                onChange(result.newValue);
                applyCursor(textarea, result);
                return;
            }

            setIsUploading(true);
            try {
                const url = await onImageUpload(file);
                const textarea = textareaRef.current;
                if (!textarea) return;
                const state = getTextareaState(textarea, value);
                const result = insertTextAtCursor(state, buildImageHtml(file.name, url));
                onChange(result.newValue);
                applyCursor(textarea, result);
            } catch (error) {
                console.error('Image upload failed:', error);
                const textarea = textareaRef.current;
                if (!textarea) return;
                const state = getTextareaState(textarea, value);
                const result = insertTextAtCursor(
                    state,
                    buildImageHtml(file.name, 'upload-failed')
                );
                onChange(result.newValue);
                applyCursor(textarea, result);
            } finally {
                setIsUploading(false);
            }
        },
        [onImageUpload, value, onChange]
    );

    const handleFileSelect = React.useCallback(
        (e: React.ChangeEvent<HTMLInputElement>) => {
            const file = e.target.files?.[0];
            if (file) handleImageUpload(file);
            e.target.value = '';
        },
        [handleImageUpload]
    );

    const applyFormat = React.useCallback(
        (item: string) => {
            const textarea = textareaRef.current;
            if (!textarea) return;

            const action = toolbarActions[item];
            if (!action) return;

            const state = getTextareaState(textarea, value);
            const result = applyFormatAction(state, action);

            if ('handler' in result && result.handler === 'image') {
                if (onImageUpload) {
                    fileInputRef.current?.click();
                } else {
                    const insertResult = insertTextAtCursor(
                        state,
                        '<img src="image-url" alt="" />',
                        10
                    );
                    onChange(insertResult.newValue);
                    applyCursor(textarea, insertResult);
                }
                return;
            }

            const formatResult = 'handler' in result ? result.result : result;
            onChange(formatResult.newValue);
            applyCursor(textarea, formatResult);
        },
        [value, onChange, onImageUpload]
    );

    const closeSuggestions = React.useCallback(() => {
        setWikiCtx(null);
        setWikiResults([]);
        setWikiIndex(0);
    }, []);

    const maybeOpenWikilinkSuggestions = React.useCallback(
        async (rawState?: { selectionStart: number; selectionEnd: number; value: string }) => {
            const textarea = textareaRef.current;
            if (!textarea || !onWikilinkSearch) return;

            const state = rawState ?? getTextareaState(textarea, value);
            const ctx = detectWikilinkContext(state);

            if (!ctx) {
                closeSuggestions();
                return;
            }

            setWikiCtx(ctx);

            const reqId = ++wikiReqId.current;
            try {
                const results = await onWikilinkSearch(ctx.query);
                if (reqId !== wikiReqId.current) return;
                setWikiResults(results);
                setWikiIndex(0);
            } catch {
                if (reqId !== wikiReqId.current) return;
                setWikiResults([]);
            }
        },
        [onWikilinkSearch, value, closeSuggestions]
    );

    const selectWikilink = React.useCallback(
        (suggestion: WikilinkSuggestion) => {
            const textarea = textareaRef.current;
            if (!textarea || !wikiCtx) return;

            const state = getTextareaState(textarea, value);
            const result = applyWikilinkSelection(state, wikiCtx, suggestion.id);
            onChange(result.newValue);
            applyCursor(textarea, result);
            closeSuggestions();
        },
        [value, onChange, wikiCtx, closeSuggestions]
    );

    const handleKeyDown = React.useCallback(
        (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
            const textarea = textareaRef.current;
            if (!textarea) return;

            // Wikilink dropdown navigation
            if (wikiCtx && wikiResults.length > 0) {
                if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setWikiIndex((i) => Math.min(i + 1, wikiResults.length - 1));
                    return;
                }
                if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setWikiIndex((i) => Math.max(i - 1, 0));
                    return;
                }
                if (e.key === 'Enter' || e.key === 'Tab') {
                    e.preventDefault();
                    selectWikilink(wikiResults[wikiIndex]);
                    return;
                }
                if (e.key === 'Escape') {
                    e.preventDefault();
                    closeSuggestions();
                    return;
                }
            }

            if (e.metaKey || e.ctrlKey) {
                const state = getTextareaState(textarea, value);
                const result = handleShortcut(state, e.key.toLowerCase());
                if (result) {
                    e.preventDefault();
                    if ('handler' in result && result.handler === 'image') return;
                    const formatResult = 'handler' in result ? result.result : result;
                    onChange(formatResult.newValue);
                    applyCursor(textarea, formatResult);
                }
            }

            if (e.key === 'Tab' && !wikiCtx) {
                e.preventDefault();
                const state = getTextareaState(textarea, value);
                const result = handleTab(state, e.shiftKey);
                if (result) {
                    onChange(result.newValue);
                    applyCursor(textarea, result);
                }
            }
        },
        [value, onChange, wikiCtx, wikiResults, wikiIndex, selectWikilink, closeSuggestions]
    );

    const handlePaste = React.useCallback(
        (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
            const items = e.clipboardData?.items;
            if (!items || !onImageUpload) return;

            for (const item of items) {
                if (item.type.startsWith('image/')) {
                    e.preventDefault();
                    const file = item.getAsFile();
                    if (file) handleImageUpload(file);
                    return;
                }
            }
        },
        [onImageUpload, handleImageUpload]
    );

    const handleDrop = React.useCallback(
        (e: React.DragEvent<HTMLTextAreaElement>) => {
            if (!onImageUpload) return;
            const files = e.dataTransfer?.files;
            if (!files || files.length === 0) return;

            const file = files[0];
            if (file.type.startsWith('image/')) {
                e.preventDefault();
                handleImageUpload(file);
            }
        },
        [onImageUpload, handleImageUpload]
    );

    const handleInput = React.useCallback(
        (e: React.ChangeEvent<HTMLTextAreaElement>) => {
            const newValue = e.target.value;
            onChange(newValue);
            if (onWikilinkSearch) {
                // Read selection AFTER React lets the change settle
                requestAnimationFrame(() => {
                    const t = textareaRef.current;
                    if (!t) return;
                    void maybeOpenWikilinkSuggestions({
                        value: newValue,
                        selectionStart: t.selectionStart,
                        selectionEnd: t.selectionEnd,
                    });
                });
            }
        },
        [onChange, onWikilinkSearch, maybeOpenWikilinkSuggestions]
    );

    const togglePreview = () => {
        if (showPreview && isSplit) {
            setIsSplit(false);
        } else if (showPreview) {
            setShowPreview(false);
        } else {
            setShowPreview(true);
            setIsSplit(true);
        }
    };

    const previewSrcDoc = React.useMemo(
        () => buildPreviewDocument(value, previewStyles),
        [value, previewStyles]
    );

    return (
        <div className={cn(styles.container, className)}>
            <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileSelect}
                className="hidden"
            />

            <div className={cn(styles.toolbar, toolbarClassName)}>
                {toolbar.map((item) => {
                    if (item === 'preview') {
                        return (
                            <button
                                key={item}
                                type="button"
                                className={cn(
                                    styles.button,
                                    buttonClassName,
                                    showPreview && (buttonActiveClassName || styles.buttonActive)
                                )}
                                onClick={togglePreview}
                                disabled={disabled}
                                title={showPreview ? 'Hide Preview' : 'Show Preview'}
                            >
                                {showPreview ? (
                                    <EyeOff className="h-4 w-4" />
                                ) : (
                                    <Eye className="h-4 w-4" />
                                )}
                            </button>
                        );
                    }

                    const Icon = iconMap[item];
                    if (!Icon) return null;

                    const action = toolbarActions[item];
                    const isImageUploading = item === 'image' && isUploading;

                    return (
                        <button
                            key={item}
                            type="button"
                            className={cn(styles.button, buttonClassName)}
                            onClick={() => applyFormat(item)}
                            disabled={disabled || isImageUploading}
                            title={action?.label}
                        >
                            <Icon
                                className={cn(
                                    'h-4 w-4',
                                    isImageUploading && 'animate-pulse'
                                )}
                            />
                        </button>
                    );
                })}
            </div>

            <div
                className={cn(
                    'flex items-stretch relative',
                    isSplit && showPreview && styles.divider
                )}
            >
                {(!showPreview || isSplit) && (
                    <div
                        className={cn(styles.sourceWrapper, isSplit && 'w-1/2')}
                        style={{ minHeight }}
                    >
                        <Highlight code={value} language="markup" theme={themes.vsDark}>
                            {({ tokens, getLineProps, getTokenProps, style }) => (
                                <pre
                                    ref={highlightRef}
                                    aria-hidden="true"
                                    className={styles.sourceHighlight}
                                    style={{
                                        ...style,
                                        background: 'transparent',
                                        minHeight,
                                    }}
                                >
                                    {tokens.map((line, i) => (
                                        <div key={i} {...getLineProps({ line })}>
                                            {line.map((token, j) => (
                                                <span
                                                    key={j}
                                                    {...getTokenProps({ token })}
                                                />
                                            ))}
                                            {/* trailing space so empty lines keep height */}
                                            {line.length === 0 && '​'}
                                        </div>
                                    ))}
                                </pre>
                            )}
                        </Highlight>

                        <textarea
                            ref={textareaRef}
                            value={value}
                            onChange={handleInput}
                            onKeyDown={handleKeyDown}
                            onPaste={handlePaste}
                            onDrop={handleDrop}
                            onDragOver={(e) => e.preventDefault()}
                            onScroll={syncScroll}
                            onClick={() => onWikilinkSearch && maybeOpenWikilinkSuggestions()}
                            onBlur={() => {
                                // Close after a tick so click on suggestion still fires
                                setTimeout(closeSuggestions, 150);
                            }}
                            placeholder={placeholder}
                            disabled={disabled}
                            spellCheck={false}
                            className={cn(
                                styles.textarea,
                                'absolute inset-0 text-transparent',
                                textareaClassName
                            )}
                            style={{ minHeight }}
                        />

                        {wikiCtx && (
                            <div
                                className={styles.suggestion}
                                style={{ top: '2.25rem', left: '0.75rem' }}
                            >
                                {wikiResults.length === 0 ? (
                                    <div className={styles.suggestionEmpty}>
                                        {wikiCtx.query
                                            ? 'No matches'
                                            : 'Type to search notes…'}
                                    </div>
                                ) : (
                                    wikiResults.map((s, i) => (
                                        <div
                                            key={s.id}
                                            className={cn(
                                                styles.suggestionItem,
                                                i === wikiIndex && styles.suggestionItemActive
                                            )}
                                            onMouseDown={(e) => {
                                                e.preventDefault();
                                                selectWikilink(s);
                                            }}
                                            onMouseEnter={() => setWikiIndex(i)}
                                        >
                                            <span className={styles.suggestionLabel}>
                                                {s.label}
                                            </span>
                                            {s.hint && (
                                                <span className={styles.suggestionHint}>
                                                    {s.hint}
                                                </span>
                                            )}
                                        </div>
                                    ))
                                )}
                            </div>
                        )}
                    </div>
                )}

                {showPreview && (
                    <div
                        className={cn(
                            styles.preview,
                            isSplit && 'w-1/2',
                            previewClassName
                        )}
                        style={{ minHeight }}
                    >
                        {value ? (
                            <iframe
                                title="HTML preview"
                                sandbox={sandboxAttrs}
                                srcDoc={previewSrcDoc}
                                className={styles.previewIframe}
                                style={{ minHeight }}
                            />
                        ) : (
                            <p className={styles.previewEmpty}>
                                Preview will appear here…
                            </p>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}

export default HtmlEditor;
