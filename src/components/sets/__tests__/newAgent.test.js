import { labelFromName, uniqueLabel, memberForUpdate } from '../newAgent';

const LABEL_RULE = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/;

test('labelFromName makes a label the server accepts', () => {
  expect(labelFromName('Front desk')).toBe('front-desk');
  expect(labelFromName('  Sales & Billing!  ')).toBe('sales-billing');
  expect(labelFromName('Café réception')).toBe('cafe-reception');
  expect(labelFromName('')).toBe('agent');
  expect(labelFromName('!!!')).toBe('agent');
  for (const name of ['Front desk', '-x-', 'a'.repeat(200), '日本語', '9 lives']) {
    expect(labelFromName(name)).toMatch(LABEL_RULE);
  }
});

test('uniqueLabel adds a number when the label is taken', () => {
  expect(uniqueLabel('sales', [])).toBe('sales');
  expect(uniqueLabel('sales', ['sales'])).toBe('sales-2');
  expect(uniqueLabel('sales', ['sales', 'sales-2'])).toBe('sales-3');
  expect(uniqueLabel('sales', undefined)).toBe('sales');
});

test('memberForUpdate keeps the editable fields and drops the rest', () => {
  const stored = {
    id: 'a1',
    userId: 'u1',
    agentSetId: 's1',
    createdAt: 'x',
    label: 'sales',
    name: 'Sales',
    description: null,
    modelName: 'text:stub/echo',
    prompt: 'Sell.',
    options: { temperature: 0.2 },
    functions: [{ name: 'f' }],
    type: 'text',
    keys: undefined,
  };
  expect(memberForUpdate(stored)).toEqual({
    label: 'sales',
    name: 'Sales',
    modelName: 'text:stub/echo',
    prompt: 'Sell.',
    options: { temperature: 0.2 },
    functions: [{ name: 'f' }],
    type: 'text',
  });
});
