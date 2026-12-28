import ts from 'typescript';
import { onSpecifiers } from './specifiers.js';

const OPTIONS = { module: ts.ModuleKind.NodeNext, moduleResolution: ts.ModuleResolutionKind.NodeNext };
const JAVASCRIPT = /\.[cm]?jsx?$/;
const TYPESCRIPT = /(?<!\.d)\.[cm]?tsx?$/;

function typeScriptExtension(specifier, filename) {
  const { resolvedModule } = ts.resolveModuleName(specifier, filename, OPTIONS, ts.sys);
  return resolvedModule && TYPESCRIPT.exec(resolvedModule.resolvedFileName)?.[0];
}

export default {
  meta: {
    type: 'problem',
    fixable: 'code',
    schema: [],
    messages: { extension: '"{{specifier}}" is a TypeScript file. Import it as "{{expected}}".' },
  },
  create(context) {
    function check(node) {
      const specifier = node?.value;
      if (typeof specifier !== 'string' || !JAVASCRIPT.test(specifier)) return;
      const extension = typeScriptExtension(specifier, context.physicalFilename);
      if (!extension) return;
      const expected = specifier.replace(JAVASCRIPT, extension);
      context.report({
        node,
        messageId: 'extension',
        data: { specifier, expected },
        fix: (fixer) => fixer.replaceTextRange([node.range[0] + 1, node.range[1] - 1], expected),
      });
    }

    return onSpecifiers(check);
  },
};
