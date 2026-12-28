// ESLint's core no-unused-vars does not count JSX tags as references.
// Explicitly mark only component identifiers and JSX member-expression roots.
// Lowercase intrinsic elements (e.g. <div>) are not variable references.
export const jsxReferences = {
  meta: { type: 'problem', schema: [] },
  create(context) {
    return {
      JSXOpeningElement(node) {
        let name = node.name;
        const member = name.type === 'JSXMemberExpression';
        while (name.type === 'JSXMemberExpression') name = name.object;
        if (name.type === 'JSXIdentifier' && (member || /^[A-Z_$]/u.test(name.name))) {
          context.sourceCode.markVariableAsUsed(name.name, node);
        }
      },
    };
  },
};
