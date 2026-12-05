const RULE_ID = 'fluxion/no-comments';
const DIRECTIVE = /^\s*eslint-disable-next-line\s+(?<rules>[^\s-].*?)\s+--\s+\S/s;

function isAllowed(comment) {
  const rules = DIRECTIVE.exec(comment.value)?.groups.rules.split(',');
  return rules !== undefined && !rules.some((rule) => rule.trim() === RULE_ID);
}

function beforeAnyDisableDirective({ start }) {
  return { start: { line: start.line, column: -1 }, end: { line: start.line, column: 0 } };
}

export default {
  meta: {
    type: 'suggestion',
    schema: [],
    messages: {
      comment:
        'Comments are banned. Make the code say it, or record a decision in docs/adr/. Only "eslint-disable-next-line <rule> -- <reason>" is allowed.',
    },
  },
  create(context) {
    return {
      Program() {
        context.sourceCode
          .getAllComments()
          .filter((comment) => comment.type !== 'Shebang' && !isAllowed(comment))
          .forEach((comment) => context.report({ loc: beforeAnyDisableDirective(comment.loc), messageId: 'comment' }));
      },
    };
  },
};
