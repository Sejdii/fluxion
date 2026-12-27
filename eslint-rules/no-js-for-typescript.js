import ts from 'typescript';

const OPTIONS = { module: ts.ModuleKind.NodeNext, moduleResolution: ts.ModuleResolutionKind.NodeNext };
const JAVASCRIPT = /\.[cm]?jsx?$/;
const TYPESCRIPT = /(?<!\.d)\.[cm]?tsx?$/;
const MOCKS = 'mock|doMock|unmock|doUnmock|importActual|importMock';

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

    const checkSource = (node) => check(node.source);
    return {
      ImportDeclaration: checkSource,
      ExportNamedDeclaration: checkSource,
      ExportAllDeclaration: checkSource,
      ImportExpression: checkSource,
      TSImportType: checkSource,
      'TSModuleDeclaration > Literal': check,
      'TSExternalModuleReference > Literal': check,
      [`CallExpression[callee.object.name='vi'][callee.property.name=/^(${MOCKS})$/]`]: (node) =>
        check(node.arguments[0]),
    };
  },
};
