import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import RichTextEditor, { EditorToolbar } from './RichTextEditor';

/** Records every chained command, like editor.chain().focus().toggleBold().run(). */
function createFakeEditor({ selectionEmpty = false, linkActive = false, href } = {}) {
  const calls = [];
  const chain = new Proxy(
    {},
    {
      get: (_target, command) =>
        command === 'run'
          ? () => true
          : (...args) => {
              calls.push(args.length ? [command, ...args] : [command]);
              return chain;
            },
    }
  );
  return {
    calls,
    chain: () => chain,
    getAttributes: () => (href ? { href } : {}),
    isActive: (name) => name === 'link' && linkActive,
    state: { selection: { empty: selectionEmpty } },
  };
}

const INACTIVE = {
  bold: false,
  italic: false,
  underline: false,
  strike: false,
  h1: false,
  h2: false,
  h3: false,
  bulletList: false,
  orderedList: false,
  blockquote: false,
  codeBlock: false,
  link: false,
  canUndo: true,
  canRedo: true,
};

function renderToolbar(options = {}, state = {}, props = {}) {
  const editor = createFakeEditor(options);
  render(<EditorToolbar editor={editor} state={{ ...INACTIVE, ...state }} {...props} />);
  return editor;
}

describe('EditorToolbar', () => {
  it('has an accessible toolbar with every allowed formatting button', () => {
    renderToolbar();

    expect(screen.getByRole('toolbar', { name: 'Formatting' })).toBeInTheDocument();
    for (const name of [
      'Bold',
      'Italic',
      'Underline',
      'Strikethrough',
      'Heading 1',
      'Heading 2',
      'Heading 3',
      'Bullet list',
      'Numbered list',
      'Quote',
      'Code block',
      'Link',
      'Undo',
      'Redo',
    ]) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument();
    }
  });

  it.each([
    ['Bold', ['toggleBold']],
    ['Italic', ['toggleItalic']],
    ['Underline', ['toggleUnderline']],
    ['Strikethrough', ['toggleStrike']],
    ['Heading 2', ['toggleHeading', { level: 2 }]],
    ['Bullet list', ['toggleBulletList']],
    ['Numbered list', ['toggleOrderedList']],
    ['Quote', ['toggleBlockquote']],
    ['Code block', ['toggleCodeBlock']],
    ['Undo', ['undo']],
    ['Redo', ['redo']],
  ])('"%s" runs the right editor command', async (name, command) => {
    const editor = renderToolbar();

    await userEvent.click(screen.getByRole('button', { name }));

    expect(editor.calls).toEqual([['focus'], command]);
  });

  it('shows active formats with aria-pressed', () => {
    renderToolbar({}, { bold: true, h1: true });

    expect(screen.getByRole('button', { name: 'Bold' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Heading 1' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Italic' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('disables undo/redo when there is nothing to undo or redo', () => {
    renderToolbar({}, { canUndo: false, canRedo: false });

    expect(screen.getByRole('button', { name: 'Undo' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Redo' })).toBeDisabled();
  });

  it('disables every button when the editor is disabled', () => {
    renderToolbar({}, {}, { disabled: true });

    for (const button of screen.getAllByRole('button')) {
      expect(button).toBeDisabled();
    }
  });

  describe('Link', () => {
    it('sets a link on the selected text (adds https:// when missing)', async () => {
      jest.spyOn(window, 'prompt').mockReturnValue('example.com');
      const editor = renderToolbar();

      await userEvent.click(screen.getByRole('button', { name: 'Link' }));

      expect(editor.calls).toEqual([['focus'], ['extendMarkRange', 'link'], ['setLink', { href: 'https://example.com/' }]]);
    });

    it('inserts the address as a link when nothing is selected', async () => {
      jest.spyOn(window, 'prompt').mockReturnValue('mailto:ann@example.com');
      const editor = renderToolbar({ selectionEmpty: true });

      await userEvent.click(screen.getByRole('button', { name: 'Link' }));

      expect(editor.calls[1]).toEqual([
        'insertContent',
        {
          type: 'text',
          text: 'mailto:ann@example.com',
          marks: [{ type: 'link', attrs: { href: 'mailto:ann@example.com' } }],
        },
      ]);
    });

    it('rejects javascript: and other protocols with a message', async () => {
      jest.spyOn(window, 'prompt').mockReturnValue('javascript:alert(1)');
      const editor = renderToolbar();

      await userEvent.click(screen.getByRole('button', { name: 'Link' }));

      expect(screen.getByRole('alert')).toHaveTextContent('Only http, https and mailto links are allowed.');
      expect(editor.calls).toEqual([]);
    });

    it('removes the link when the address is cleared, and does nothing on cancel', async () => {
      const prompt = jest.spyOn(window, 'prompt').mockReturnValueOnce('').mockReturnValueOnce(null);
      const editor = renderToolbar({ linkActive: true, href: 'https://old.example' });

      await userEvent.click(screen.getByRole('button', { name: 'Link' }));
      expect(prompt).toHaveBeenCalledWith(expect.any(String), 'https://old.example');
      expect(editor.calls).toEqual([['focus'], ['extendMarkRange', 'link'], ['unsetLink']]);

      await userEvent.click(screen.getByRole('button', { name: 'Link' }));
      expect(editor.calls).toHaveLength(3); // cancel added nothing
    });
  });

  it('renders nothing until the editor exists', () => {
    const { container } = render(<EditorToolbar editor={null} state={null} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('RichTextEditor (real TipTap)', () => {
  it('renders the initial HTML in a labelled textbox with the toolbar', async () => {
    render(
      <>
        <span id="content-label">Content</span>
        <RichTextEditor initialContent="<p>Hello <strong>world</strong></p>" labelId="content-label" />
      </>
    );

    const textbox = await screen.findByRole('textbox', { name: 'Content' });
    expect(textbox).toHaveTextContent('Hello world');
    expect(textbox.querySelector('strong')).toHaveTextContent('world');
    expect(textbox).toHaveAttribute('contenteditable', 'true');
    expect(screen.getByRole('toolbar', { name: 'Formatting' })).toBeInTheDocument();
  });

  it('is read-only when disabled', async () => {
    render(<RichTextEditor initialContent="<p>Locked</p>" disabled />);

    const textbox = await screen.findByRole('textbox', { name: 'Note content' });
    expect(textbox).toHaveAttribute('contenteditable', 'false');
    expect(screen.getByRole('button', { name: 'Bold' })).toBeDisabled();
  });
});
