import { render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import HospitalsScreen from './HospitalsScreen';
import { api } from '../lib/api';
vi.mock('../lib/api', async importOriginal => ({ ...await importOriginal<typeof import('../lib/api')>(), api: vi.fn() }));
test('old hospital route offers an external search without an iframe or backend call', () => {
  render(<HospitalsScreen />);
  const url = 'https://mediassisttpa.in/network-hospital-search/';
  const search = screen.getByRole('link', { name: /Open hospital search/ });
  expect(search).toHaveAttribute('href', url);
  expect(search).toHaveAttribute('target', '_blank');
  expect(search).toHaveAttribute('rel', 'noopener noreferrer');
  expect(document.querySelector('iframe')).toBeNull();
  expect(screen.getByRole('link', { name: /Back/ })).toHaveAttribute('href', '#/home');
  expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  expect(screen.getAllByRole('link')).toHaveLength(2);
  expect(api).not.toHaveBeenCalled();
});
