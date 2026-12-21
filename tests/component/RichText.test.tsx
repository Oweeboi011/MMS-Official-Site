import { render } from '@testing-library/react';
import RichText from '../../src/frontend/components/RichText';

describe('RichText', () => {
  it('renders **bold** and `code` as elements, never raw markers', () => {
    const { container } = render(<p><RichText text="Sign in on `/admin`, then **Save**." /></p>);
    expect(container.querySelector('code')).toHaveTextContent('/admin');
    expect(container.querySelector('strong')).toHaveTextContent('Save');
    expect(container.textContent).toBe('Sign in on /admin, then Save.');
  });
});
