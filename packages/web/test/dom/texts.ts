export const textsIn = (element: Element, selector: string) =>
  [...element.querySelectorAll(selector)].map((found) => found.textContent);
