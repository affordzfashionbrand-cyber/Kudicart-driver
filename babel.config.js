module.exports = {
  presets: ['module:metro-react-native-babel-preset'],
  plugins: [
    ['@babel/plugin-transform-class-properties', { loose: true }],
    ['@babel/plugin-transform-private-methods', { loose: true }],
    ['@babel/plugin-transform-private-property-in-object', { loose: true }],
    function inlineApiBaseUrl({ types: t }) {
      return {
        visitor: {
          MemberExpression(path) {
            if (
              path.get('object').matchesPattern('process.env') &&
              (path.node.property.name === 'VITE_API_BASE_URL' ||
                path.node.property.name === 'API_BASE_URL')
            ) {
              const val = process.env[path.node.property.name];
              if (val !== undefined) {
                path.replaceWith(t.stringLiteral(val));
              }
            }
          },
        },
      };
    },
  ],
};
