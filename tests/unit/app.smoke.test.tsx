import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { App } from '../../src/app/App';

describe('App smoke', () => {
  beforeEach(() => {
    const store: Record<string, string> = { 'receiptsplit:lang': 'ru' };
    Object.defineProperty(window, 'localStorage', {
      value: {
        getItem: (k: string) => store[k] ?? null,
        setItem: (k: string, v: string) => {
          store[k] = v;
        },
        removeItem: (k: string) => {
          delete store[k];
        },
        clear: () => {
          for (const k of Object.keys(store)) delete store[k];
        },
      },
      writable: true,
      configurable: true,
    });
  });

  it('renders main sections', () => {
    render(<App />);
    expect(screen.getByText(/Разделить чек/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Участники' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Импорт чека' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Позиции' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Итог' })).toBeInTheDocument();
  });
});
