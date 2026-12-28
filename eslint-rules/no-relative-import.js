import { onSpecifiers } from './specifiers.js';

const text = (node) => (node?.type === 'TemplateLiteral' ? node.quasis[0].value.cooked : node?.value);

export default {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      relative: '"{{specifier}}" is relative. Import a package by its name, and your own files through a # alias.',
    },
  },
  create(context) {
    return onSpecifiers((node) => {
      const specifier = text(node);
      if (typeof specifier !== 'string' || !specifier.startsWith('.')) return;
      context.report({ node, messageId: 'relative', data: { specifier } });
    });
  },
};
