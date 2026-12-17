const React = require('react');
const { View } = require('react-native');
module.exports = {
  MotiView: (p) => React.createElement(View, { style: p.style }, p.children),
  AnimatePresence: (p) => p.children,
};
