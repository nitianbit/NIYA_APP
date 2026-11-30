import { render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import HospitalsScreen from './HospitalsScreen';
import { api } from '../lib/api';
vi.mock('../lib/api', async importOriginal => ({ ...await importOriginal<typeof import('../lib/api')>(), api: vi.fn() }));
test('temporary hospital search embeds the provider and does not call the backend', () => {
  render(<HospitalsScreen />);
  const url = 'https://mediassisttpa.in/network-hospital-search/';
  expect(screen.getByTitle('Medi Assist network hospital search')).toHaveAttribute('src', url);
  expect(screen.getByRole('link', { name: /Back/ })).toHaveAttribute('href', '#/home');
  expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  expect(screen.getAllByRole('link')).toHaveLength(1);
  expect(api).not.toHaveBeenCalled();
});
