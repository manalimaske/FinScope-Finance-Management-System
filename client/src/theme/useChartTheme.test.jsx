import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useChartTheme } from './useChartTheme.js';

const root = document.documentElement;

function setTokens(tokens) {
  for (const [name, value] of Object.entries(tokens)) {
    root.style.setProperty(`--color-${name}`, value);
  }
}

describe('useChartTheme', () => {
  it('reads token colours and updates when the theme class changes', async () => {
    setTokens({ income: '34 113 88', expense: '184 50 50', text: '23 43 54' });
    const { result } = renderHook(() => useChartTheme());
    expect(result.current).toMatchObject({
      theme: 'light',
      income: 'rgb(34 113 88)',
      expense: 'rgb(184 50 50)',
      text: 'rgb(23 43 54)',
    });

    act(() => {
      setTokens({ income: '76 201 160', expense: '255 163 163', text: '241 246 244' });
      root.classList.add('dark');
    });

    await waitFor(() => expect(result.current.theme).toBe('dark'));
    expect(result.current).toMatchObject({
      income: 'rgb(76 201 160)',
      expense: 'rgb(255 163 163)',
      text: 'rgb(241 246 244)',
    });
  });

  it('falls back to currentColor when a token is missing', () => {
    const { result } = renderHook(() => useChartTheme());
    expect(result.current.warning).toBe('currentColor');
  });
});
