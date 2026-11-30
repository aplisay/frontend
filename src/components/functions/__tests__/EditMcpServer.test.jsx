import { render, screen, fireEvent, within } from '@testing-library/react';
import { EditMcpServer } from '../FunctionCalls';

const apiKeys = [
  { name: 'weather_key', in: 'bearer' },
  { name: 'dir_key', in: 'header', header: 'X-Api-Key' },
];

function renderServer(value = { name: 's', url: 'https://mcp.example.com/mcp', headers: {} }) {
  const onChange = vi.fn();
  render(
    <EditMcpServer
      value={value}
      index={0}
      onChange={onChange}
      onHeaderChange={() => {}}
      apiKeys={apiKeys}
    />
  );
  return onChange;
}

test('renders the API Key authentication control', () => {
  renderServer();
  expect(screen.getByText('Authentication — API Key')).toBeInTheDocument();
});

test('lists each saved API key as an option', () => {
  renderServer();
  // Open the MUI Joy select (its trigger is a combobox).
  fireEvent.click(screen.getByRole('combobox', { name: /Authentication/i }));
  const listbox = screen.getByRole('listbox');
  expect(within(listbox).getByText('weather_key')).toBeInTheDocument();
  expect(within(listbox).getByText('dir_key')).toBeInTheDocument();
  expect(within(listbox).getByText('None')).toBeInTheDocument();
});

test('selecting a key reports it via onChange(index, "key", name)', () => {
  const onChange = renderServer();
  fireEvent.click(screen.getByRole('combobox', { name: /Authentication/i }));
  fireEvent.click(screen.getByRole('option', { name: 'weather_key' }));
  expect(onChange).toHaveBeenCalledWith(0, 'key', 'weather_key');
});

test('selecting None clears the key (undefined)', () => {
  const onChange = renderServer({
    name: 's',
    url: 'https://mcp.example.com/mcp',
    key: 'weather_key',
    headers: {},
  });
  fireEvent.click(screen.getByRole('combobox', { name: /Authentication/i }));
  fireEvent.click(screen.getByRole('option', { name: 'None' }));
  expect(onChange).toHaveBeenCalledWith(0, 'key', undefined);
});
