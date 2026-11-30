import { render, screen } from '@testing-library/react';
import SignupClosed from './components/pages/SignupClosed';

test('the sign-up closed page explains and links back to sign-in', () => {
  render(<SignupClosed />);

  expect(screen.getByRole('heading', { name: /New accounts are closed/i })).toBeInTheDocument();
  expect(screen.getByText(/Ask the person who runs/i)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /^Sign in$/i })).toHaveAttribute('href', '/login');
  // No access link unless a build sets REACT_APP_SIGNUP_CLOSED_URL.
  expect(screen.queryByRole('button', { name: /How to get access/i })).toBeNull();
});
