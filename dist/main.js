const portfolio = window.PORTFOLIO;
const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
const projectList = document.querySelector('#project-list');
const briefDialog = document.querySelector('#brief-dialog');
const briefForm = document.querySelector('#brief-form');

const directContact = document.querySelector('#contact-direct');
if (portfolio.contact.email) {
  directContact.href = 'mailto:' + portfolio.contact.email;
  directContact.hidden = false;
}

for (const project of portfolio.projects) {
  const card = document.querySelector('#project-template').content.cloneNode(true);
  card.querySelector('.project').id = 'case-' + project.slug;
  card.querySelector('.project-link').href = project.url;
  const cover = card.querySelector('img');
  cover.src = project.image;
  cover.alt = project.alt;
  cover.style.setProperty('--image-position', project.position || 'center');
  card.querySelector('h3').textContent = project.name;
  card.querySelector('.project-type').textContent = project.discipline;
  card.querySelector('.project-status').textContent = project.status;
  projectList.append(card);
}

const services = document.querySelector('#service-list');
for (const service of portfolio.services) {
  const details = document.createElement('details');
  details.className = 'service';
  details.setAttribute('data-reveal', '');
  details.name = 'service';
  const summary = document.createElement('summary');
  const title = document.createElement('span');
  title.className = 'service-title';
  title.textContent = service.name;
  const division = document.createElement('span');
  division.className = 'service-division';
  division.textContent = service.division;
  const indicator = document.createElement('span');
  indicator.className = 'service-indicator';
  indicator.setAttribute('aria-hidden', 'true');
  const description = document.createElement('p');
  description.textContent = service.description;
  summary.append(title, division, indicator);
  details.append(summary, description);
  services.append(details);
}

for (const button of document.querySelectorAll('[data-open]')) {
  button.addEventListener('click', () => {
    const dialog = document.getElementById(button.dataset.open);
    dialog.showModal();
  });
}

for (const dialog of document.querySelectorAll('dialog')) {
  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
}
document.querySelector('#footer-brief').addEventListener('submit', event => {
  event.preventDefault();
  briefForm.elements.email.value = document.querySelector('#footer-email').value;
  briefDialog.showModal();
});

briefForm.addEventListener('submit', event => {
  event.preventDefault();
  const brief = new FormData(event.currentTarget);
  const email = brief.get('email').trim();
  const summary = [
    'Project brief | Anthony',
    '',
    'Name or company - ' + brief.get('name').trim(),
    'Project type - ' + brief.get('service'),
    ...(email ? ['Email - ' + email] : []),
    '',
    brief.get('description').trim(),
  ].join('\n');
  const file = new Blob([summary], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(file);
  const download = document.createElement('a');
  download.href = url;
  download.download = 'anthony-project-brief.txt';
  document.body.append(download);
  download.click();
  download.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  document.querySelector('#brief-status').textContent = 'Your brief is ready to download.';
});

if ('IntersectionObserver' in window && !motion.matches) {
  const revealVisible = (entries, observer) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    }
  };
  const reveal = new IntersectionObserver(revealVisible, { rootMargin: '0px 0px -18px 0px' });
  reveal.observe(document.querySelector('.about-invitation [data-reveal]'));
  const wordmarkReveal = new IntersectionObserver(revealVisible, { rootMargin: '0px 0px -64px 0px' });
  wordmarkReveal.observe(document.querySelector('.footer-wordmark'));
  document.documentElement.classList.add('motion-ready');
}

