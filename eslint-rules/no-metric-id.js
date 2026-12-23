import { URL } from 'node:url';
import { readdirSync, readFileSync } from 'node:fs';

const DECLARED_ID = /\b(?:id|dailyRateId):\s*'(\w+)'/g;
const COMPARISONS = new Set(['==', '===', '!=', '!==', 'in']);
const LOOKUP = /^(get|has|delete|includes|indexOf|some|every|filter|find\w*|isInWorkingTime)$/;
const TYPE_WRAPPERS = new Set(['TSAsExpression', 'TSSatisfiesExpression', 'TSNonNullExpression']);

export function metricIdsIn(folder) {
  const ids = readdirSync(folder).flatMap((file) =>
    [...readFileSync(new URL(file, folder), 'utf8').matchAll(DECLARED_ID)].map(([, id]) => id),
  );
  if (ids.length === 0) throw new Error(`No metric ids found in ${folder.pathname}`);
  return [...new Set(ids)];
}

function calledName({ callee }) {
  return callee.type === 'MemberExpression' ? callee.property.name : callee.name;
}

function isLookupArgument(node) {
  const { parent } = node;
  return parent.type === 'CallExpression' && parent.arguments.includes(node) && LOOKUP.test(calledName(parent) ?? '');
}

function isSearched(node) {
  const { parent } = node;
  return parent.type === 'MemberExpression' && parent.object === node && LOOKUP.test(parent.property.name ?? '');
}

function isSearchedList({ parent }) {
  if (parent.type !== 'ArrayExpression') return false;
  const list = parent.parent;
  return isSearched(list.type === 'NewExpression' && list.callee.name === 'Set' ? list : parent);
}

function isComparisonOrLookup(node) {
  const { parent } = node;
  if (TYPE_WRAPPERS.has(parent.type)) return isComparisonOrLookup(parent);
  if (parent.type === 'BinaryExpression') return COMPARISONS.has(parent.operator);
  if (parent.type === 'SwitchCase') return true;
  if (parent.type === 'MemberExpression') return parent.computed && parent.property === node;
  return isLookupArgument(node) || isSearchedList(node);
}

export default {
  meta: {
    type: 'problem',
    schema: [
      {
        type: 'object',
        properties: {
          ids: { type: 'array', items: { type: 'string' } },
          ordinaryWords: { type: 'array', items: { type: 'string' } },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      named:
        "Do not single out the metric '{{id}}' by id. Declare what differs on its metric definition and read that.",
    },
  },
  create(context) {
    const [{ ids, ordinaryWords }] = context.options;
    const metricIds = new Set(ids);
    const ordinary = new Set(ordinaryWords);
    const report = (node, id) => context.report({ node, messageId: 'named', data: { id } });
    const checkString = (node, value) => {
      if (metricIds.has(value) && (!ordinary.has(value) || isComparisonOrLookup(node))) report(node, value);
    };
    const checkName = (node, key, computed) => {
      if (!computed && key.type === 'Identifier' && metricIds.has(key.name) && !ordinary.has(key.name)) {
        report(node, key.name);
      }
    };
    return {
      Literal: (node) => checkString(node, node.value),
      TemplateLiteral: (node) => {
        if (node.expressions.length === 0) checkString(node, node.quasis[0].value.cooked);
      },
      'Property, PropertyDefinition, TSPropertySignature': (node) => checkName(node, node.key, node.computed),
      MemberExpression: (node) => checkName(node, node.property, node.computed),
    };
  },
};
