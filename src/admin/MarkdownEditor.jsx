import { useRef, useState } from 'react';
import { Bold, Code, Image, Italic, Link, List, ListOrdered, Minus, Quote, Table } from 'lucide-react';
import Rich from '../common/components/Rich';
import MediaLibrary from './MediaLibrary';
import UploadButton from './UploadButton';
import { MEDIA_TYPES } from './fields';
import { Field, FormModal } from './ui';
import styles from './Admin.module.css';

const HEADINGS = [['', 'Paragraph'], ['## ', 'Heading 2'], ['### ', 'Heading 3'], ['#### ', 'Heading 4']];
const BUTTONS = [
  ['Bold', Bold], ['Italic', Italic], ['Link', Link], ['Bullet list', List], ['Numbered list', ListOrdered],
  ['Quote', Quote], ['Image or video', Image], ['Table', Table], ['Code', Code], ['Line', Minus],
];
const TABLE = '| Column | Column |\n| --- | --- |\n| Text | Text |';

function MediaDialog({ onClose, onInsert }) {
  const [url, setUrl] = useState('');
  const [alt, setAlt] = useState('');
  const [isPicking, setIsPicking] = useState(false);
  return (
    <>
      <FormModal title="Add image or video" saveLabel="Add" onClose={onClose} onSave={() => onInsert(`![${alt.replace(/[[\]]/g, '')}](${url.trim()})`)}>
        <Field label="Link" hint="Videos need a link that ends with .mp4 or .webm. Uploads can be up to 50 MB."><input value={url} onChange={(e) => setUrl(e.target.value)} required pattern="(https?:/)?/[^\s\)]+" placeholder="https://" /></Field>
        <div className={styles.thumbs}>
          <UploadButton accept={MEDIA_TYPES} onUploaded={(file) => setUrl(file.url)}>Upload</UploadButton>
          <button type="button" className="btn-secondary" onClick={() => setIsPicking(true)}>Choose uploaded</button>
        </div>
        <Field label="Description" hint="Read aloud to people who cannot see it, and used by image search.">
          <input value={alt} onChange={(e) => setAlt(e.target.value)} required maxLength={300} />
        </Field>
      </FormModal>
      {isPicking && <MediaLibrary withVideos onClose={() => setIsPicking(false)} onSelect={([link]) => setUrl(link)} />}
    </>
  );
}

/** A text box with buttons for the formatting in shared/markdown.js, and a preview. */
export default function MarkdownEditor({ label, value, onChange, rows = 16 }) {
  const input = useRef(null);
  const [isPreview, setIsPreview] = useState(false);
  const [hasImageDialog, setHasImageDialog] = useState(false);

  /** Replaces the text from start to end, and keeps undo working. */
  function replace(start, end, text, select = [text.length, text.length]) {
    const node = input.current;
    node.focus();
    node.setSelectionRange(start, end);
    // The only way to change a text box that the browser's undo knows about.
    if (!document.execCommand('insertText', false, text)) {
      node.setRangeText(text, start, end);
      onChange(node.value);
    }
    node.setSelectionRange(start + select[0], start + select[1]);
  }

  function wrap(before, after, placeholder) {
    const { selectionStart: start, selectionEnd: end } = input.current;
    const text = value.slice(start, end) || placeholder;
    replace(start, end, before + text + after, [before.length, before.length + text.length]);
  }

  /** Changes every selected line. */
  function changeLines(change) {
    const { selectionStart, selectionEnd } = input.current;
    const start = value.lastIndexOf('\n', selectionStart - 1) + 1;
    const next = value.indexOf('\n', selectionEnd);
    const end = next === -1 ? value.length : next;
    replace(start, end, value.slice(start, end).split('\n').map((line, index) => change(line.replace(/^(#{1,4} |- |\d+\. |> )/, ''), index)).join('\n'));
  }

  /** Adds a block on its own lines at the cursor. */
  function addBlock(text) {
    const at = input.current.selectionEnd;
    const before = value.slice(0, at);
    const gap = !before ? '' : before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n';
    replace(at, at, `${gap}${text}\n\n`);
  }

  function run(name) {
    switch (name) {
      case 'Bold': return wrap('**', '**', 'bold text');
      case 'Italic': return wrap('*', '*', 'italic text');
      case 'Link': return wrap('[', '](https://)', 'link text');
      case 'Bullet list': return changeLines((line) => `- ${line}`);
      case 'Numbered list': return changeLines((line, index) => `${index + 1}. ${line}`);
      case 'Quote': return changeLines((line) => `> ${line}`);
      case 'Image or video': return setHasImageDialog(true);
      case 'Table': return addBlock(TABLE);
      case 'Code': return addBlock('```\ncode\n```');
      default: return addBlock('---');
    }
  }

  return (
    <div role="group" aria-label={label}>
      <p className="field-label" style={{ marginBottom: 6 }}>{label}</p>
      <div className={styles.editor}>
        <div className={styles.toolbar}>
          {!isPreview && (
            <>
              <select aria-label="Text style" value="none" onChange={(e) => changeLines((line) => e.target.value + line)}>
                <option value="none" hidden>Style</option>
                {HEADINGS.map(([mark, name]) => <option key={name} value={mark}>{name}</option>)}
              </select>
              {BUTTONS.map(([name, Icon]) => (
                <button key={name} type="button" className={styles.iconButton} onClick={() => run(name)} aria-label={name} title={name}><Icon size={18} /></button>
              ))}
            </>
          )}
          <button type="button" className="btn-secondary" onClick={() => setIsPreview(!isPreview)}>{isPreview ? 'Edit' : 'Preview'}</button>
        </div>
        {isPreview
          ? <div className={`prose ${styles.editorPreview}`} onClickCapture={(e) => e.preventDefault()}><Rich text={value} /></div>
          : <textarea ref={input} rows={rows} aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} />}
      </div>
      {hasImageDialog && <MediaDialog onClose={() => setHasImageDialog(false)} onInsert={addBlock} />}
    </div>
  );
}
