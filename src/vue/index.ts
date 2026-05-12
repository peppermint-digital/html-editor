import {
    defineComponent,
    ref,
    computed,
    nextTick,
    h,
    onUnmounted,
    type PropType,
} from 'vue';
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
} from 'lucide-vue-next';
import Prism from 'prismjs';
import 'prismjs/components/prism-markup';

import type {
    ToolbarItem,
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

const iconMap: Record<string, ReturnType<typeof defineComponent>> = {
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
    nextTick(() => {
        textarea.focus();
        textarea.setSelectionRange(result.cursorStart, result.cursorEnd);
    });
}

export const HtmlEditor = defineComponent({
    name: 'HtmlEditor',

    props: {
        modelValue: { type: String, default: '' },
        placeholder: { type: String, default: 'Write HTML here...' },
        className: { type: String, default: undefined },
        minHeight: { type: String, default: '150px' },
        preview: { type: [Boolean, String] as PropType<boolean | 'split'>, default: false },
        disabled: { type: Boolean, default: false },
        toolbar: {
            type: Array as PropType<ToolbarItem[]>,
            default: () => defaultToolbar,
        },
        toolbarClassName: { type: String, default: undefined },
        textareaClassName: { type: String, default: undefined },
        previewClassName: { type: String, default: undefined },
        buttonClassName: { type: String, default: undefined },
        buttonActiveClassName: { type: String, default: undefined },
        onImageUpload: {
            type: Function as PropType<(file: File) => Promise<string>>,
            default: undefined,
        },
        onWikilinkSearch: {
            type: Function as PropType<(q: string) => Promise<WikilinkSuggestion[]>>,
            default: undefined,
        },
        sandboxAttrs: { type: String, default: '' },
        previewStyles: { type: String, default: undefined },
        variant: {
            type: String as PropType<'default' | 'shadcn'>,
            default: 'shadcn',
        },
    },

    emits: ['update:modelValue'],

    setup(props, { emit }) {
        const textareaRef = ref<HTMLTextAreaElement | null>(null);
        const highlightRef = ref<HTMLPreElement | null>(null);
        const fileInputRef = ref<HTMLInputElement | null>(null);
        const showPreview = ref(props.preview === true || props.preview === 'split');
        const isSplit = ref(props.preview === 'split');
        const isUploading = ref(false);

        const wikiCtx = ref<WikilinkContext | null>(null);
        const wikiResults = ref<WikilinkSuggestion[]>([]);
        const wikiIndex = ref(0);
        let wikiReqId = 0;
        let blurTimer: number | null = null;

        const styles = computed(() =>
            props.variant === 'shadcn' ? baseStyles : fallbackStyles
        );

        const highlightedSource = computed(() => {
            try {
                return Prism.highlight(props.modelValue, Prism.languages.markup, 'markup');
            } catch {
                return props.modelValue;
            }
        });

        const previewSrcDoc = computed(() =>
            buildPreviewDocument(props.modelValue, props.previewStyles)
        );

        function updateValue(newValue: string) {
            emit('update:modelValue', newValue);
        }

        function syncScroll() {
            if (highlightRef.value && textareaRef.value) {
                highlightRef.value.scrollTop = textareaRef.value.scrollTop;
                highlightRef.value.scrollLeft = textareaRef.value.scrollLeft;
            }
        }

        async function handleImageUpload(file: File) {
            const textarea = textareaRef.value;
            if (!textarea) return;

            if (!props.onImageUpload) {
                const state = getTextareaState(textarea, props.modelValue);
                const result = insertTextAtCursor(state, buildImageHtml(file.name));
                updateValue(result.newValue);
                applyCursor(textarea, result);
                return;
            }

            isUploading.value = true;
            try {
                const url = await props.onImageUpload(file);
                const state = getTextareaState(textarea, props.modelValue);
                const result = insertTextAtCursor(state, buildImageHtml(file.name, url));
                updateValue(result.newValue);
                applyCursor(textarea, result);
            } catch (error) {
                console.error('Image upload failed:', error);
                const state = getTextareaState(textarea, props.modelValue);
                const result = insertTextAtCursor(
                    state,
                    buildImageHtml(file.name, 'upload-failed')
                );
                updateValue(result.newValue);
                applyCursor(textarea, result);
            } finally {
                isUploading.value = false;
            }
        }

        function handleFileSelect(e: Event) {
            const input = e.target as HTMLInputElement;
            const file = input.files?.[0];
            if (file) handleImageUpload(file);
            input.value = '';
        }

        function closeSuggestions() {
            wikiCtx.value = null;
            wikiResults.value = [];
            wikiIndex.value = 0;
        }

        async function maybeOpenWikilinkSuggestions(
            rawState?: { selectionStart: number; selectionEnd: number; value: string }
        ) {
            const textarea = textareaRef.value;
            if (!textarea || !props.onWikilinkSearch) return;

            const state = rawState ?? getTextareaState(textarea, props.modelValue);
            const ctx = detectWikilinkContext(state);

            if (!ctx) {
                closeSuggestions();
                return;
            }

            wikiCtx.value = ctx;

            const reqId = ++wikiReqId;
            try {
                const results = await props.onWikilinkSearch(ctx.query);
                if (reqId !== wikiReqId) return;
                wikiResults.value = results;
                wikiIndex.value = 0;
            } catch {
                if (reqId !== wikiReqId) return;
                wikiResults.value = [];
            }
        }

        function selectWikilink(suggestion: WikilinkSuggestion) {
            const textarea = textareaRef.value;
            if (!textarea || !wikiCtx.value) return;
            const state = getTextareaState(textarea, props.modelValue);
            const result = applyWikilinkSelection(state, wikiCtx.value, suggestion.id);
            updateValue(result.newValue);
            applyCursor(textarea, result);
            closeSuggestions();
        }

        function applyFormat(item: string) {
            const textarea = textareaRef.value;
            if (!textarea) return;

            const action = toolbarActions[item];
            if (!action) return;

            const state = getTextareaState(textarea, props.modelValue);
            const result = applyFormatAction(state, action);

            if ('handler' in result && result.handler === 'image') {
                if (props.onImageUpload) {
                    fileInputRef.value?.click();
                } else {
                    const insertResult = insertTextAtCursor(
                        state,
                        '<img src="image-url" alt="" />',
                        10
                    );
                    updateValue(insertResult.newValue);
                    applyCursor(textarea, insertResult);
                }
                return;
            }

            const formatResult = 'handler' in result ? result.result : result;
            updateValue(formatResult.newValue);
            applyCursor(textarea, formatResult);
        }

        function handleKeyDown(e: KeyboardEvent) {
            const textarea = textareaRef.value;
            if (!textarea) return;

            if (wikiCtx.value && wikiResults.value.length > 0) {
                if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    wikiIndex.value = Math.min(
                        wikiIndex.value + 1,
                        wikiResults.value.length - 1
                    );
                    return;
                }
                if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    wikiIndex.value = Math.max(wikiIndex.value - 1, 0);
                    return;
                }
                if (e.key === 'Enter' || e.key === 'Tab') {
                    e.preventDefault();
                    selectWikilink(wikiResults.value[wikiIndex.value]);
                    return;
                }
                if (e.key === 'Escape') {
                    e.preventDefault();
                    closeSuggestions();
                    return;
                }
            }

            if (e.metaKey || e.ctrlKey) {
                const state = getTextareaState(textarea, props.modelValue);
                const result = handleShortcut(state, e.key.toLowerCase());
                if (result) {
                    e.preventDefault();
                    if ('handler' in result && result.handler === 'image') return;
                    const formatResult = 'handler' in result ? result.result : result;
                    updateValue(formatResult.newValue);
                    applyCursor(textarea, formatResult);
                }
            }

            if (e.key === 'Tab' && !wikiCtx.value) {
                e.preventDefault();
                const state = getTextareaState(textarea, props.modelValue);
                const result = handleTab(state, e.shiftKey);
                if (result) {
                    updateValue(result.newValue);
                    applyCursor(textarea, result);
                }
            }
        }

        function handlePaste(e: ClipboardEvent) {
            const items = e.clipboardData?.items;
            if (!items || !props.onImageUpload) return;
            for (const item of items) {
                if (item.type.startsWith('image/')) {
                    e.preventDefault();
                    const file = item.getAsFile();
                    if (file) handleImageUpload(file);
                    return;
                }
            }
        }

        function handleDrop(e: DragEvent) {
            if (!props.onImageUpload) return;
            const files = e.dataTransfer?.files;
            if (!files || files.length === 0) return;
            const file = files[0];
            if (file.type.startsWith('image/')) {
                e.preventDefault();
                handleImageUpload(file);
            }
        }

        function handleInput(e: Event) {
            const newValue = (e.target as HTMLTextAreaElement).value;
            updateValue(newValue);
            if (props.onWikilinkSearch) {
                nextTick(() => {
                    const t = textareaRef.value;
                    if (!t) return;
                    void maybeOpenWikilinkSuggestions({
                        value: newValue,
                        selectionStart: t.selectionStart,
                        selectionEnd: t.selectionEnd,
                    });
                });
            }
        }

        function handleBlur() {
            blurTimer = window.setTimeout(closeSuggestions, 150);
        }

        function togglePreview() {
            if (showPreview.value && isSplit.value) {
                isSplit.value = false;
            } else if (showPreview.value) {
                showPreview.value = false;
            } else {
                showPreview.value = true;
                isSplit.value = true;
            }
        }

        onUnmounted(() => {
            if (blurTimer !== null) {
                window.clearTimeout(blurTimer);
            }
        });

        return () => {
            const s = styles.value;

            const fileInput = h('input', {
                ref: fileInputRef,
                type: 'file',
                accept: 'image/*',
                onChange: handleFileSelect,
                class: 'hidden',
            });

            const toolbarButtons = props.toolbar.map((item: ToolbarItem) => {
                if (item === 'preview') {
                    const PreviewIcon = showPreview.value ? EyeOff : Eye;
                    return h(
                        'button',
                        {
                            key: item,
                            type: 'button',
                            class: cn(
                                s.button,
                                props.buttonClassName,
                                showPreview.value &&
                                    (props.buttonActiveClassName || s.buttonActive)
                            ),
                            onClick: togglePreview,
                            disabled: props.disabled,
                            title: showPreview.value ? 'Hide Preview' : 'Show Preview',
                        },
                        [h(PreviewIcon, { class: 'h-4 w-4' })]
                    );
                }

                const Icon = iconMap[item];
                if (!Icon) return null;
                const action = toolbarActions[item];
                const uploading = item === 'image' && isUploading.value;

                return h(
                    'button',
                    {
                        key: item,
                        type: 'button',
                        class: cn(s.button, props.buttonClassName),
                        onClick: () => applyFormat(item),
                        disabled: props.disabled || uploading,
                        title: action?.label,
                    },
                    [h(Icon, { class: cn('h-4 w-4', uploading && 'animate-pulse') })]
                );
            });

            const toolbarEl = h(
                'div',
                { class: cn(s.toolbar, props.toolbarClassName) },
                toolbarButtons
            );

            const suggestionEl =
                wikiCtx.value &&
                h(
                    'div',
                    {
                        class: s.suggestion,
                        style: { top: '2.25rem', left: '0.75rem' },
                    },
                    wikiResults.value.length === 0
                        ? [
                              h(
                                  'div',
                                  { class: s.suggestionEmpty },
                                  wikiCtx.value.query ? 'No matches' : 'Type to search notes…'
                              ),
                          ]
                        : wikiResults.value.map((sugg, i) =>
                              h(
                                  'div',
                                  {
                                      key: sugg.id,
                                      class: cn(
                                          s.suggestionItem,
                                          i === wikiIndex.value && s.suggestionItemActive
                                      ),
                                      onMousedown: (e: MouseEvent) => {
                                          e.preventDefault();
                                          selectWikilink(sugg);
                                      },
                                      onMouseenter: () => (wikiIndex.value = i),
                                  },
                                  [
                                      h('span', { class: s.suggestionLabel }, sugg.label),
                                      sugg.hint
                                          ? h(
                                                'span',
                                                { class: s.suggestionHint },
                                                sugg.hint
                                            )
                                          : null,
                                  ]
                              )
                          )
                );

            const sourceEl =
                (!showPreview.value || isSplit.value) &&
                h(
                    'div',
                    {
                        class: cn(s.sourceWrapper, isSplit.value && 'w-1/2'),
                        style: { minHeight: props.minHeight },
                    },
                    [
                        h('pre', {
                            ref: highlightRef,
                            'aria-hidden': 'true',
                            class: s.sourceHighlight,
                            style: {
                                background: 'transparent',
                                minHeight: props.minHeight,
                            },
                            innerHTML: highlightedSource.value,
                        }),
                        h('textarea', {
                            ref: textareaRef,
                            value: props.modelValue,
                            onInput: handleInput,
                            onKeydown: handleKeyDown,
                            onPaste: handlePaste,
                            onDrop: handleDrop,
                            onDragover: (e: Event) => e.preventDefault(),
                            onScroll: syncScroll,
                            onClick: () =>
                                props.onWikilinkSearch && maybeOpenWikilinkSuggestions(),
                            onBlur: handleBlur,
                            placeholder: props.placeholder,
                            disabled: props.disabled,
                            spellcheck: false,
                            class: cn(
                                s.textarea,
                                'absolute inset-0 text-transparent',
                                props.textareaClassName
                            ),
                            style: { minHeight: props.minHeight },
                        }),
                        suggestionEl,
                    ]
                );

            const previewEl =
                showPreview.value &&
                h(
                    'div',
                    {
                        class: cn(
                            s.preview,
                            isSplit.value && 'w-1/2',
                            props.previewClassName
                        ),
                        style: { minHeight: props.minHeight },
                    },
                    props.modelValue
                        ? [
                              h('iframe', {
                                  title: 'HTML preview',
                                  sandbox: props.sandboxAttrs,
                                  srcdoc: previewSrcDoc.value,
                                  class: s.previewIframe,
                                  style: { minHeight: props.minHeight },
                              }),
                          ]
                        : [h('p', { class: s.previewEmpty }, 'Preview will appear here…')]
                );

            const editorArea = h(
                'div',
                {
                    class: cn(
                        'flex items-stretch relative',
                        isSplit.value && showPreview.value && s.divider
                    ),
                },
                [sourceEl, previewEl]
            );

            return h(
                'div',
                { class: cn(s.container, props.className) },
                [fileInput, toolbarEl, editorArea]
            );
        };
    },
});

export default HtmlEditor;
