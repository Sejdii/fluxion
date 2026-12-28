import { onSpecifiers } from './specifiers.js';

function leadingText(node) {
  switch (node?.type) {
    case 'TemplateLiteral':
      return node.quasis[0].value.cooked;
    case 'BinaryExpression':
      return leadingText(node.left);
    case 'TSAsExpression':
    case 'TSSatisfiesExpression':
    case 'TSNonNullExpression':
      return leadingText(node.expression);
    default:
      return node?.value;
  }
}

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
      const specifier = leadingText(node);
      if (typeof specifier !== 'string' || !specifier.startsWith('.')) return;
      context.report({ node, messageId: 'relative', data: { specifier } });
    });
  },
};
