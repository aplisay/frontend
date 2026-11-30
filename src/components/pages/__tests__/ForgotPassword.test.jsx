import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import ForgotPassword from '../ForgotPassword';
import { requestPasswordReset } from '../../../api/auth-actions';

vi.mock('../../../api/auth-actions', () => ({ requestPasswordReset: vi.fn(() => Promise.resolve()) }));

function renderPage(setError = vi.fn()) {
  render(
    <MemoryRouter initialEntries={['/password-reset']}>
      <Routes>
        <Route path="/password-reset" element={<ForgotPassword setError={setError} />} />
        <Route path="/login" element={<p>sign-in page</p>} />
      </Routes>
    </MemoryRouter>,
  );
  fireEvent.change(screen.getByLabelText(/^Email/), { target: { value: 'ann@example.test' } });
  return setError;
}

beforeEach(() => vi.clearAllMocks());

test('sends the reset email and goes back to sign-in', async () => {
  renderPage();
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Send password reset' })); });
  expect(requestPasswordReset).toHaveBeenCalledWith('ann@example.test');
  expect(screen.getByText('sign-in page')).toBeInTheDocument();
});

test('a failure stays on the page and says why', async () => {
  requestPasswordReset.mockRejectedValueOnce(new Error('Could not send reset email'));
  const setError = renderPage();
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Send password reset' })); });
  expect(setError).toHaveBeenCalledWith('Password reset failed: Could not send reset email');
  expect(screen.queryByText('sign-in page')).toBeNull();
});
