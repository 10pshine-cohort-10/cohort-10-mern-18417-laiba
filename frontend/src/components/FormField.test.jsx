import { render, screen } from '@testing-library/react';

import FormField from './FormField';

describe('FormField', () => {
  it('links the label to the input and passes input props through', () => {
    render(<FormField id="email" label="Email" type="email" autoComplete="email" defaultValue="a@b.co" />);

    const input = screen.getByLabelText('Email');
    expect(input).toHaveAttribute('type', 'email');
    expect(input).toHaveAttribute('autocomplete', 'email');
    expect(input).toHaveAttribute('name', 'email');
    expect(input).toHaveValue('a@b.co');
    expect(input).not.toHaveAttribute('aria-invalid');
    expect(input).not.toHaveAttribute('aria-describedby');
  });

  it('marks the input invalid and describes it with hint and error', () => {
    render(<FormField id="password" label="Password" hint="At least 8 characters." error="Password is required" />);

    const input = screen.getByLabelText('Password');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAttribute('aria-describedby', 'password-hint password-error');
    expect(input).toHaveAccessibleDescription('At least 8 characters. Password is required');
  });
});
