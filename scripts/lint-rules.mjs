// The repository's own lint rules, which oxlint loads as a JS plugin under
// the name `kanso` — see `jsPlugins` in .oxlintrc.json. A rule lives here when
// neither oxlint nor a hosted ESLint plugin has one that says it, as with the
// selector ESLint's `no-restricted-syntax` used to carry, which oxlint does not
// implement.

/**
 * @typedef {{ left: { name?: string, type: string } }} QualifiedName
 * @typedef {{ report: (descriptor: { messageId: string, node: QualifiedName }) => void }} Context
 */

export default {
  meta: { name: 'kanso' },
  rules: {
    // A type from React is imported by name rather than read off the `React`
    // namespace @types/react declares globally. The global type-checks with no
    // import at all, so a file could depend on React's types without saying
    // so anywhere a reader or a tool would look.
    'no-global-react-namespace': {
      /** @param {Context} context */
      create(context) {
        return {
          /** @param {QualifiedName} node */
          TSQualifiedName(node) {
            if (node.left.type === 'Identifier' && node.left.name === 'React') {
              context.report({ messageId: 'byName', node })
            }
          },
        }
      },
      meta: {
        docs: {
          description:
            'Disallow reading a type off the global React namespace.',
        },
        messages: {
          byName:
            "Import the type from 'react' by name rather than reading it off the global React namespace.",
        },
        schema: [],
        type: 'problem',
      },
    },
  },
}
