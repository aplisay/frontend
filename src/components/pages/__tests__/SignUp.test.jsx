import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import SignUp from '../SignUp';
import { signUp } from '../../../api/auth-actions';

vi.mock('../../../api/auth-actions', () => ({ signUp: vi.fn(() => Promise.resolve()) }));

beforeEach(() => vi.clearAllMocks());

function fill() {
  fireEvent.change(screen.getByLabelText(/^Email/), { target: { value: 'ann@example.test' } });
  fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: 'pw' } });
}

test('makes an account and says an admin must activate it', async () => {
  render(<MemoryRouter><SignUp setError={vi.fn()} /></MemoryRouter>);
  expect(screen.getByText(/until an admin of this server activates it/)).toBeInTheDocument();
  fill();
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Create account' })); });
  expect(signUp).toHaveBeenCalledWith({ email: 'ann@example.test', password: 'pw' });
});

test('a refused sign-up shows why', async () => {
  signUp.mockRejectedValueOnce(new Error('That email address already has an account'));
  const setError = vi.fn();
  render(<MemoryRouter><SignUp setError={setError} /></MemoryRouter>);
  fill();
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Create account' })); });
  expect(setError).toHaveBeenCalledWith('Sign up failed: That email address already has an account');
});
