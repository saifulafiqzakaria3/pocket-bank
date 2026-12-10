import { render, screen } from '@testing-library/react-native';

import WelcomeScreen from './WelcomeScreen';

describe('Welcome screen', () => {
  it('shows the app name as a header', async () => {
    await render(<WelcomeScreen />);

    expect(screen.getByRole('header', { name: 'Pocket Bank' })).toBeOnTheScreen();
  });

  it('shows the tagline', async () => {
    await render(<WelcomeScreen />);

    expect(screen.getByText('Banking that fits in your pocket.')).toBeOnTheScreen();
  });
});
