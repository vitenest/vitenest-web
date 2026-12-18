import { Fragment } from 'react';
import { parse } from '../../../shared/markdown';
import SmartLink from './SmartLink';
import styles from './Rich.module.css';

const inline = (nodes) => nodes.map((node, key) => {
  if (typeof node === 'string') return node;
  if (node.type === 'code') return <code key={key}>{node.text}</code>;
  if (node.type === 'link') return <SmartLink key={key} to={node.href}>{inline(node.children)}</SmartLink>;
  const Tag = node.type; // strong or em
  return <Tag key={key}>{inline(node.children)}</Tag>;
});

const lines = (list) => list.map((line, key) => <Fragment key={key}>{key > 0 && <br />}{inline(line)}</Fragment>);

const BLOCKS = {
  heading: ({ level, id, children }) => {
    const Tag = `h${level}`;
    return <Tag id={id}>{inline(children)}</Tag>;
  },
  paragraph: (block) => <p>{lines(block.lines)}</p>,
  list: ({ ordered, items }) => {
    const Tag = ordered ? 'ol' : 'ul';
    return <Tag>{items.map((item, key) => <li key={key}>{inline(item)}</li>)}</Tag>;
  },
  quote: (block) => <blockquote><p>{lines(block.lines)}</p></blockquote>,
  code: ({ text }) => <pre><code>{text}</code></pre>,
  image: ({ src, alt }) => <img src={src} alt={alt} loading="lazy" />,
  video: ({ src, alt }) => <video src={src} aria-label={alt} controls playsInline preload="metadata" />,
  rule: () => <hr />,
  table: ({ head, rows }) => (
    <div className={styles.table}>
      <table>
        {head && <thead><tr>{head.map((cell, key) => <th key={key}>{inline(cell)}</th>)}</tr></thead>}
        <tbody>{rows.map((row, key) => <tr key={key}>{row.map((cell, n) => <td key={n}>{inline(cell)}</td>)}</tr>)}</tbody>
      </table>
    </div>
  ),
};

/** Text typed by an admin, in the Markdown of shared/markdown.js. Never HTML. */
export default function Rich({ text }) {
  return parse(text).map((block, key) => <Fragment key={key}>{BLOCKS[block.type](block)}</Fragment>);
}
