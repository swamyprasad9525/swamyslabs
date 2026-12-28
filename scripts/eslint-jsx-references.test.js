import { describe, expect, it } from 'vitest';
import { Linter } from 'eslint';
import { jsxReferences } from './eslint-jsx-references.js';

function lint(code) {
  const linter = new Linter();
  return linter.verify(code, [{
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module', parserOptions: { ecmaFeatures: { jsx: true } } },
    plugins: { local: { rules: { references: jsxReferences } } },
    rules: { 'local/references': 'error', 'no-unused-vars': 'error' },
  }]);
}

describe('JSX lint reference tracking', () => {
  it('recognizes member-expression components and dynamic component arguments', () => {
    expect(lint("import { motion } from 'framer-motion'; export function View({ Icon }) { return <motion.div><Icon /></motion.div>; }")).toEqual([]);
  });
  it('still flags unused variables and does not treat intrinsic HTML as a variable reference', () => {
    const messages = lint('const div = 1; const unused = 2; export function View() { return <div />; }');
    expect(messages.map(message => message.ruleId)).toEqual(['no-unused-vars', 'no-unused-vars']);
  });
  it('does not mark unused component imports merely because a different component is rendered', () => {
    const messages = lint("import { Icon, Other } from 'icons'; export function View() { return <Icon />; }");
    expect(messages).toHaveLength(1);
    expect(messages[0].message).toContain('Other');
  });
});
