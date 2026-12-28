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
    [`CallExpression[callee.object.name=/^(vi|vitest)$/][callee.property.name=/^(${MOCKS})$/]`]: (node) =>
      check(node.arguments[0]),
    "CallExpression[callee.object.type='MetaProperty'][callee.property.name='resolve']": (node) =>
      check(node.arguments[0]),
  };
}
