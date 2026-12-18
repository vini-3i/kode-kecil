import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { View } from 'react-native';
import { fakeGL } from './fakeGL';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light' },
  NotificationFeedbackType: { Error: 'error' },
}));
jest.mock('expo-gl', () => {
  const React = require('react');
  const { fakeGL } = require('./fakeGL');
  return {
    GLView: ({ onContextCreate }: any) => {
      React.useEffect(() => {
        const gl = fakeGL();
        gl.endFrameEXP = () => {};
        onContextCreate(gl);
      }, []);
      return React.createElement('View');
    },
  };
});

import { GameScreen } from '../src/screens/GameScreen';

it('a tela do jogo abre, roda o loop e não mostra erro', async () => {
  jest.useFakeTimers();
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(<GameScreen colorIdx={0} bikeIdx={2} best={0} onExit={() => {}} onFinish={() => {}} />);
  });
  for (let i = 0; i < 20; i++) {
    await act(async () => {
      jest.advanceTimersByTime(34);
    });
  }
  const text = JSON.stringify(tree.toJSON());
  expect(text).not.toContain('Algo deu errado');
  expect(text).toContain('ESPORTIVA 600');
  tree.unmount();
  jest.useRealTimers();
});
void View;
void fakeGL;
