const navToggle = document.querySelector('.nav-toggle');
const siteNavigation = document.getElementById('site-navigation');
const compactNavigation = window.matchMedia('(max-width: 72rem)');
const navigationHeader = navToggle.closest('header');

function setNavigationOpen(open) {
  navToggle.setAttribute('aria-expanded', String(open));
  navToggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  siteNavigation.hidden = compactNavigation.matches && !open;
}

function syncNavigationLayout() {
  const focused = document.activeElement;
  navToggle.hidden = !compactNavigation.matches;
  setNavigationOpen(false);

  if (compactNavigation.matches && siteNavigation.contains(focused)) {
    navToggle.focus();
  } else if (!compactNavigation.matches && focused === navToggle) {
    siteNavigation.querySelector('[aria-current="page"]').focus();
  }
}

navToggle.addEventListener('click', () => {
  setNavigationOpen(siteNavigation.hidden);
});

document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && navToggle.getAttribute('aria-expanded') === 'true') {
    setNavigationOpen(false);
    navToggle.focus();
  }
});

document.addEventListener('click', event => {
  if (!navigationHeader.contains(event.target) && navToggle.getAttribute('aria-expanded') === 'true') {
    setNavigationOpen(false);
  }
});

navigationHeader.addEventListener('focusout', event => {
  if (event.relatedTarget && !navigationHeader.contains(event.relatedTarget) &&
      navToggle.getAttribute('aria-expanded') === 'true') {
    setNavigationOpen(false);
  }
});

siteNavigation.addEventListener('click', event => {
  if (compactNavigation.matches && event.target.closest('a') &&
      !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
    setNavigationOpen(false);
  }
});

compactNavigation.addEventListener('change', syncNavigationLayout);
syncNavigationLayout();
