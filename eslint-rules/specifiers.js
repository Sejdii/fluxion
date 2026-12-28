const MOCKS = 'mock|doMock|unmock|doUnmock|importActual|importMock';

export function onSpecifiers(check) {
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
}
