import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { useEffect, useRef, useState } from 'react';

import { isAllowedLinkUrl, normalizeLinkUrl } from '../utils/links';

// Only features whose HTML the backend sanitizer keeps (see CLAUDE.md):
// p, br, strong, em, u, s, h1–h3, ul, ol, li, blockquote, code, pre, a (http/https/mailto).
// StarterKit v3 already contains Link and Underline.
const EXTENSIONS = [
  StarterKit.configure({
    heading: { levels: [1, 2, 3] },
    horizontalRule: false,
    link: {
      openOnClick: false,
      autolink: true,
      defaultProtocol: 'https',
      protocols: ['http', 'https', 'mailto'],
      isAllowedUri: (url) => isAllowedLinkUrl(url),
      HTMLAttributes: { target: '_blank', rel: 'noopener noreferrer' },
    },
  }),
];

/** Which marks/blocks are active at the cursor, and whether undo/redo are possible. */
function selectToolbarState({ editor }) {
  if (!editor) {
    return null;
  }
  return {
    bold: editor.isActive('bold'),
    italic: editor.isActive('italic'),
    underline: editor.isActive('underline'),
    strike: editor.isActive('strike'),
    h1: editor.isActive('heading', { level: 1 }),
    h2: editor.isActive('heading', { level: 2 }),
    h3: editor.isActive('heading', { level: 3 }),
    bulletList: editor.isActive('bulletList'),
    orderedList: editor.isActive('orderedList'),
    blockquote: editor.isActive('blockquote'),
    codeBlock: editor.isActive('codeBlock'),
    link: editor.isActive('link'),
    canUndo: editor.can().undo(),
    canRedo: editor.can().redo(),
  };
}

// [key, visible text, accessible name, command]
const FORMAT_BUTTONS = [
  ['bold', 'B', 'Bold', (chain) => chain.toggleBold()],
  ['italic', 'I', 'Italic', (chain) => chain.toggleItalic()],
  ['underline', 'U', 'Underline', (chain) => chain.toggleUnderline()],
  ['strike', 'S', 'Strikethrough', (chain) => chain.toggleStrike()],
];
const BLOCK_BUTTONS = [
  ['h1', 'H1', 'Heading 1', (chain) => chain.toggleHeading({ level: 1 })],
  ['h2', 'H2', 'Heading 2', (chain) => chain.toggleHeading({ level: 2 })],
  ['h3', 'H3', 'Heading 3', (chain) => chain.toggleHeading({ level: 3 })],
  ['bulletList', '• List', 'Bullet list', (chain) => chain.toggleBulletList()],
  ['orderedList', '1. List', 'Numbered list', (chain) => chain.toggleOrderedList()],
  ['blockquote', '❝', 'Quote', (chain) => chain.toggleBlockquote()],
  ['codeBlock', '</>', 'Code block', (chain) => chain.toggleCodeBlock()],
];

/**
 * Formatting buttons. Receives the TipTap editor and the state from
 * selectToolbarState, so it can be tested with a fake editor.
 */
export function EditorToolbar({ editor, state, disabled = false }) {
  const [linkError, setLinkError] = useState('');

  if (!editor || !state) {
    return null;
  }

  const run = (command) => () => {
    setLinkError('');
    command(editor.chain().focus()).run();
  };

  function handleLink() {
    setLinkError('');
    const current = editor.getAttributes('link').href ?? '';
    const input = window.prompt('Link address (http, https or mailto). Leave empty to remove the link.', current);
    if (input === null) {
      return; // cancelled
    }

    if (input.trim() === '') {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      return;
    }

    const href = normalizeLinkUrl(input);
    if (!href) {
      setLinkError('Only http, https and mailto links are allowed.');
      return;
    }

    if (editor.state.selection.empty && !editor.isActive('link')) {
      // Nothing selected: insert the address itself as a link.
      editor
        .chain()
        .focus()
        .insertContent({ type: 'text', text: input.trim(), marks: [{ type: 'link', attrs: { href } }] })
        .run();
    } else {
      editor.chain().focus().extendMarkRange('link').setLink({ href }).run();
    }
  }

  const renderToggle = ([key, text, label, command]) => (
    <button
      key={key}
      type="button"
      className="editor-toolbar__button"
      aria-label={label}
      title={label}
      aria-pressed={state[key]}
      disabled={disabled}
      onClick={run(command)}
    >
      {text}
    </button>
  );

  return (
    <div className="editor-toolbar-wrapper">
      <div className="editor-toolbar" role="toolbar" aria-label="Formatting">
        <div className="editor-toolbar__group">{FORMAT_BUTTONS.map(renderToggle)}</div>
        <div className="editor-toolbar__group">{BLOCK_BUTTONS.map(renderToggle)}</div>
        <div className="editor-toolbar__group">
          <button
            type="button"
            className="editor-toolbar__button"
            aria-label="Link"
            title="Link"
            aria-pressed={state.link}
            disabled={disabled}
            onClick={handleLink}
          >
            Link
          </button>
          <button
            type="button"
            className="editor-toolbar__button"
            aria-label="Undo"
            title="Undo"
            disabled={disabled || !state.canUndo}
            onClick={run((chain) => chain.undo())}
          >
            ↶
          </button>
          <button
            type="button"
            className="editor-toolbar__button"
            aria-label="Redo"
            title="Redo"
            disabled={disabled || !state.canRedo}
            onClick={run((chain) => chain.redo())}
          >
            ↷
          </button>
        </div>
      </div>
      {linkError && (
        <p className="form-field__error" role="alert">
          {linkError}
        </p>
      )}
    </div>
  );
}

/**
 * TipTap rich text editor with toolbar.
 * - initialContent is read once; give the component a new `key` to load other content.
 * - onChange(html) is called on every edit ('' when the editor is empty).
 */
export default function RichTextEditor({ initialContent = '', onChange, disabled = false, labelId }) {
  // useEditor keeps its first options, so read the latest onChange through a ref.
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const editor = useEditor({
    extensions: EXTENSIONS,
    content: initialContent,
    editable: !disabled,
    editorProps: {
      attributes: {
        class: 'editor__content',
        role: 'textbox',
        'aria-multiline': 'true',
        ...(labelId ? { 'aria-labelledby': labelId } : { 'aria-label': 'Note content' }),
      },
    },
    onUpdate: ({ editor: current }) => {
      onChangeRef.current?.(current.isEmpty ? '' : current.getHTML());
    },
  });

  // Follow the disabled prop (false = don't emit an update, so it isn't seen as an edit).
  useEffect(() => {
    if (editor && editor.isEditable === disabled) {
      editor.setEditable(!disabled, false);
    }
  }, [editor, disabled]);

  const state = useEditorState({ editor, selector: selectToolbarState });

  return (
    <div className={disabled ? 'editor editor--disabled' : 'editor'}>
      <EditorToolbar editor={editor} state={state} disabled={disabled} />
      <EditorContent editor={editor} />
    </div>
  );
}
