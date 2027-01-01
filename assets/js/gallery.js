// The cards are already in the HTML. This only adds the "Published only" filter.

const filter = document.querySelector('.filter');
const checkbox = document.querySelector('#published-only');
const empty = document.querySelector('.empty');
const cards = [...document.querySelectorAll('.card')];

function apply() {
  let visible = 0;
  for (const card of cards) {
    card.hidden = checkbox.checked && card.dataset.status !== 'published';
    if (!card.hidden) visible += 1;
  }
  empty.hidden = visible > 0;
}

filter.hidden = false;
checkbox.addEventListener('change', apply);
apply(); // Browsers can restore a ticked box when you come back to the page.
