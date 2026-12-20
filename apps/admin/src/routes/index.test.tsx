// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { IndexPage } from './index';

describe('admin root route', () => {
  it('shows the Today board heading', () => {
    render(<IndexPage />);
    expect(screen.getByText('Today board')).toBeTruthy();
  });
});
