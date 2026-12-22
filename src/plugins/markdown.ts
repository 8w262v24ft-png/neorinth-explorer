import MdEditor from 'md-editor-v3';

// md-editor loads highlight.js from a CDN unless an instance is given. Code is shown without colours instead.
const plain = (code: string) => ({ value: code.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') });
MdEditor.config({
  editorExtensions: { highlight: { instance: { getLanguage: () => undefined, highlight: plain, highlightAuto: plain } } },
});
