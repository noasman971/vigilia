/** Menu d'en-tête sur téléphone : un bouton l'ouvre et le ferme, Échap le ferme. */
import { getElement } from './page.ts';

const button = getElement<HTMLButtonElement>('menu-button');
const header = getElement('header');

const setOpen = (isOpen: boolean): void => button.setAttribute('aria-expanded', String(isOpen));

button.addEventListener('click', () => setOpen(button.getAttribute('aria-expanded') !== 'true'));
header.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || button.getAttribute('aria-expanded') !== 'true') return;
  setOpen(false);
  button.focus();
});
