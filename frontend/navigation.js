/* Sidebar navigation: show one page at a time and highlight its icon */
(function () {
  'use strict';

  const links = document.querySelectorAll('.nav-item[data-page]');
  const pages = document.querySelectorAll('.app-main-area');

  function showPage(name) {
    pages.forEach(page => { page.hidden = page.id !== 'page-' + name; });
    links.forEach(link => link.classList.toggle('active', link.dataset.page === name));
    window.scrollTo(0, 0);
  }

  links.forEach(link => {
    link.addEventListener('click', event => {
      event.preventDefault();
      showPage(link.dataset.page);
    });
  });
})();
