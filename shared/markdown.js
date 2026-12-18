// The small set of Markdown used for text written in the admin panel. It becomes a tree that
// React (components/Rich.jsx) and the server (server/page.js) both draw. HTML is never passed through.
import { isSafeLink } from './content.js';
import { isVideo } from './types.js';

const INLINE = /`([^`]+)`|\[([^\]]+)\]\(([^)\s]+)\)|\*\*(.+?)\*\*|\*([^*\s](?:[^*]*[^*\s])?)\*/;

function inline(text) {
  const nodes = [];
  let rest = text;
  for (let match = INLINE.exec(rest); match; match = INLINE.exec(rest)) {
    const [all, code, label, href, strong, em] = match;
    if (match.index > 0) nodes.push(rest.slice(0, match.index));
    if (code !== undefined) nodes.push({ type: 'code', text: code });
    else if (label !== undefined) {
      if (isSafeLink(href)) nodes.push({ type: 'link', href, children: inline(label) });
      else nodes.push(...inline(label));
    } else if (strong !== undefined) nodes.push({ type: 'strong', children: inline(strong) });
    else nodes.push({ type: 'em', children: inline(em) });
    rest = rest.slice(match.index + all.length);
  }
  if (rest) nodes.push(rest);
  return nodes;
}

export const plain = (nodes) => nodes.map((node) => (typeof node === 'string' ? node : node.text ?? plain(node.children))).join('');

const anchor = (text) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
const cells = (line) => line.trim().replace(/^\||\|$/g, '').split('|').map((cell) => inline(cell.trim()));

const STARTS = /^(#{1,4} |- |\* |\d+\. |> |```|\||---+$|!\[[^\]]*\]\([^)\s]+\)$)/;

/** Text to blocks: heading, list, quote, code, image, video, rule, table and paragraph. */
export function parse(text) {
  const lines = (text ?? '').replaceAll('\r\n', '\n').split('\n');
  const blocks = [];
  let i = 0;
  const take = (test) => {
    const taken = [];
    while (i < lines.length && test(lines[i])) taken.push(lines[i++]);
    return taken;
  };

  while (i < lines.length) {
    const line = lines[i];
    const heading = /^(#{1,4}) (.+)$/.exec(line);
    const image = /^!\[([^\]]*)\]\(([^)\s]+)\)$/.exec(line.trim());
    if (!line.trim()) i++;
    else if (heading) {
      const children = inline(heading[2]);
      // The page title is the only first-level heading.
      blocks.push({ type: 'heading', level: Math.max(2, heading[1].length), id: anchor(plain(children)), children });
      i++;
    } else if (image) {
      if (isSafeLink(image[2])) blocks.push({ type: isVideo(image[2]) ? 'video' : 'image', alt: image[1], src: image[2] });
      i++;
    } else if (/^---+$/.test(line)) {
      blocks.push({ type: 'rule' });
      i++;
    } else if (line.startsWith('```')) {
      i++;
      blocks.push({ type: 'code', text: take((l) => !l.startsWith('```')).join('\n') });
      i++;
    } else if (/^[-*] /.test(line)) {
      blocks.push({ type: 'list', items: take((l) => /^[-*] /.test(l)).map((l) => inline(l.slice(2))) });
    } else if (/^\d+\. /.test(line)) {
      blocks.push({ type: 'list', ordered: true, items: take((l) => /^\d+\. /.test(l)).map((l) => inline(l.replace(/^\d+\. /, ''))) });
    } else if (line.startsWith('> ')) {
      blocks.push({ type: 'quote', lines: take((l) => l.startsWith('> ')).map((l) => inline(l.slice(2))) });
    } else if (line.startsWith('|')) {
      const rows = take((l) => l.startsWith('|'));
      const hasHead = /^\|[\s:|-]+$/.test(rows[1] ?? '');
      blocks.push({ type: 'table', head: hasHead ? cells(rows[0]) : null, rows: rows.slice(hasHead ? 2 : 0).map(cells) });
    } else {
      const first = lines[i++];
      blocks.push({ type: 'paragraph', lines: [first, ...take((l) => l.trim() && !STARTS.test(l))].map(inline) });
    }
  }
  return blocks;
}

/** Text without formatting, cut at a word, for descriptions in search results. */
export function excerpt(text, max = 160) {
  const flat = parse(text)
    .flatMap((block) => block.lines ?? block.items ?? (block.type === 'heading' ? [block.children] : []))
    .map(plain).join(' ').replace(/\s+/g, ' ').trim();
  return flat.length <= max ? flat : `${flat.slice(0, max - 1).replace(/\s+\S*$/, '')}…`;
}
