// First tab stop: jumps past the nav to the page's <main>. Each page renders its own <main>, so no shared id.
export default function SkipLink() {
  return (
    <nav aria-label="Skip links">
      <a
        className="skip-link"
        href="#main"
        onClick={(e) => {
          const main = document.querySelector('main');
          if (!main) return;
          e.preventDefault();
          main.tabIndex = -1;
          main.focus();
        }}
      >
        Skip to content
      </a>
    </nav>
  );
}
